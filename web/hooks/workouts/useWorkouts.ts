"use client";

import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { api } from "@/lib/api-client";
import { useAuth } from "@/lib/auth-context";

// ============== Types ==============

export interface WorkoutSet {
  id?: string;
  workout_id?: string;
  exercise_id: string;
  exercise_name: string;
  set_number: number;
  reps?: number;
  weight_kg?: number;
  duration_seconds?: number;
  rpe?: number;
  is_warmup: boolean;
  is_pr: boolean;
  notes?: string;
  created_at?: string;
}

export interface Workout {
  id?: string;
  user_id?: string;
  name?: string;
  template_id?: string;
  started_at: string;
  ended_at?: string;
  duration_minutes?: number;
  notes?: string;
  sets: WorkoutSet[];
  created_at?: string;
}

export interface WorkoutCreateData {
  name?: string;
  template_id?: string;
  notes?: string;
}

export interface SetCreateData {
  exercise_id: string;
  exercise_name: string;
  set_number: number;
  reps?: number;
  weight_kg?: number;
  duration_seconds?: number;
  rpe?: number;
  is_warmup?: boolean;
  notes?: string;
}

// ============== Query Keys ==============

export const workoutKeys = {
  all: ["workouts"] as const,
  lists: () => [...workoutKeys.all, "list"] as const,
  list: (limit: number, offset: number) => [...workoutKeys.lists(), { limit, offset }] as const,
  detail: (id: string) => [...workoutKeys.all, "detail", id] as const,
};

// ============== Queries ==============

/**
 * Get user's workout history
 */
export function useWorkouts(limit = 20, offset = 0) {
  const { user, isLoading } = useAuth();
  return useQuery({
    queryKey: workoutKeys.list(limit, offset),
    queryFn: () =>
      api.get<Workout[]>("/api/workouts", { limit, offset }),
    enabled: !isLoading && !!user,
  });
}

/**
 * Get a specific workout with all sets
 */
export function useWorkout(workoutId: string | null) {
  const { user, isLoading } = useAuth();
  return useQuery({
    queryKey: workoutKeys.detail(workoutId || ""),
    queryFn: () => api.get<Workout>(`/api/workouts/${workoutId}`),
    enabled: !isLoading && !!user && !!workoutId,
  });
}

/**
 * Get the user's current in-progress workout (started but not finished)
 */
export function useInProgressWorkout() {
  const { user, isLoading } = useAuth();
  return useQuery({
    queryKey: [...workoutKeys.all, "in-progress"] as const,
    queryFn: () => api.get<Workout | null>("/api/workouts/in-progress"),
    enabled: !isLoading && !!user,
    refetchInterval: 1000 * 60, // Refetch every minute
  });
}

// ============== Exercise History ==============

export interface ExerciseLastSession {
  weight_kg: number;
  reps: number;
  set_number: number;
}

/**
 * Get the sets from the last session where this exercise was performed.
 * Returns an empty array if no history found.
 */
export async function fetchExerciseLastSession(exerciseName: string): Promise<ExerciseLastSession[]> {
  try {
    return await api.get<ExerciseLastSession[]>(
      `/api/workouts/exercise/${encodeURIComponent(exerciseName)}/last-session`
    );
  } catch {
    return [];
  }
}

// ============== Mutations ==============

/**
 * Start a new workout session
 */
export function useStartWorkout() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (data?: WorkoutCreateData) =>
      api.post<Workout>("/api/workouts", data || {}),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: workoutKeys.lists() });
    },
  });
}

/**
 * Update workout details (name, notes, end time)
 */
export function useUpdateWorkout() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({
      workoutId,
      data,
    }: {
      workoutId: string;
      data: { name?: string; notes?: string; ended_at?: string };
    }) => api.put<Workout>(`/api/workouts/${workoutId}`, data),
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: workoutKeys.detail(variables.workoutId) });
      queryClient.invalidateQueries({ queryKey: workoutKeys.lists() });
    },
  });
}

/**
 * End a workout session
 */
export function useEndWorkout() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (workoutId: string) =>
      api.put<Workout>(`/api/workouts/${workoutId}`, {
        ended_at: new Date().toISOString(),
      }),
    onSuccess: (_, workoutId) => {
      queryClient.invalidateQueries({ queryKey: workoutKeys.detail(workoutId) });
      queryClient.invalidateQueries({ queryKey: workoutKeys.lists() });
      // Invalidate the in-progress query so dashboard updates
      queryClient.invalidateQueries({ queryKey: [...workoutKeys.all, "in-progress"] });
    },
  });
}

/**
 * Add a set to a workout (with automatic PR detection)
 */
export function useLogSet() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ workoutId, setData }: { workoutId: string; setData: SetCreateData }) =>
      api.post<WorkoutSet>(`/api/workouts/${workoutId}/sets`, setData),
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: workoutKeys.detail(variables.workoutId) });
      // Also invalidate analytics since PRs might have changed
      queryClient.invalidateQueries({ queryKey: ["analytics", "prs"] });
    },
  });
}

/**
 * Delete a set from a workout
 */
export function useDeleteSet() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ workoutId, setId }: { workoutId: string; setId: string }) =>
      api.delete(`/api/workouts/${workoutId}/sets/${setId}`),
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: workoutKeys.detail(variables.workoutId) });
    },
  });
}

/**
 * Delete a workout and all its sets
 */
export function useDeleteWorkout() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (workoutId: string) => api.delete(`/api/workouts/${workoutId}`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: workoutKeys.all });
    },
  });
}

