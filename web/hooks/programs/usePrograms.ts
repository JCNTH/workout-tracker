"use client";

import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { api } from "@/lib/api-client";
import { useAuth } from "@/lib/auth-context";

// ============== Types ==============

export interface CustomGoal {
  name: string;
  target_value: number;
  unit: string;
}

export interface Program {
  id?: string;
  user_id?: string;
  name: string;
  description?: string | null;
  start_date: string;
  end_date?: string | null;
  target_duration_weeks: number;
  goal_bench_kg?: number | null;
  goal_squat_kg?: number | null;
  goal_deadlift_kg?: number | null;
  goal_ohp_kg?: number | null;
  custom_goals: CustomGoal[];
  starting_weight_kg?: number | null;
  starting_body_fat?: number | null;
  starting_bench_kg?: number | null;
  starting_squat_kg?: number | null;
  starting_deadlift_kg?: number | null;
  starting_ohp_kg?: number | null;
  calorie_target?: number | null;
  step_target: number;
  status: "active" | "completed" | "paused" | "abandoned";
  created_at?: string;
}

export interface ProgramStats {
  total_workouts: number;
  total_volume_kg: number;
  total_sets: number;
  total_prs: number;
  avg_workouts_per_week: number;
  current_week: number;
  weight_change_kg?: number | null;
  bench_progress_percent?: number | null;
  squat_progress_percent?: number | null;
  deadlift_progress_percent?: number | null;
  ohp_progress_percent?: number | null;
}

export interface ProgressPhoto {
  id?: string;
  user_id?: string;
  program_id?: string;
  photo_url: string;
  photo_type: "front" | "side" | "back";
  date: string;
  weight_kg?: number | null;
  notes?: string | null;
  created_at?: string;
}

export interface WeeklySummary {
  id?: string;
  program_id: string;
  week_number: number;
  week_start: string;
  week_end: string;
  workouts_completed: number;
  total_sets: number;
  total_volume_kg: number;
  avg_calories?: number | null;
  avg_protein_g?: number | null;
  weight_kg?: number | null;
  notes?: string | null;
  ai_summary?: string | null;
  created_at?: string;
}

// ============== Query Keys ==============

export const programKeys = {
  all: ["programs"] as const,
  lists: () => [...programKeys.all, "list"] as const,
  active: () => [...programKeys.all, "active"] as const,
  history: (limit: number) => [...programKeys.all, "history", limit] as const,
  detail: (id: string) => [...programKeys.all, "detail", id] as const,
  stats: (id: string) => [...programKeys.all, "stats", id] as const,
  photos: (programId?: string) => [...programKeys.all, "photos", programId] as const,
  weeks: (id: string) => [...programKeys.all, "weeks", id] as const,
};

// ============== Queries ==============

/**
 * Get all user programs
 */
export function usePrograms() {
  const { user, isLoading } = useAuth();
  return useQuery({
    queryKey: programKeys.lists(),
    queryFn: () => api.get<Program[]>("/api/programs"),
    enabled: !isLoading && !!user,
  });
}

/**
 * Get active program
 */
export function useActiveProgram() {
  const { user, isLoading } = useAuth();
  return useQuery({
    queryKey: programKeys.active(),
    queryFn: () => api.get<Program | null>("/api/programs/active"),
    enabled: !isLoading && !!user,
  });
}

/**
 * Get program history
 */
export function useProgramHistory(limit = 10) {
  const { user, isLoading } = useAuth();
  return useQuery({
    queryKey: programKeys.history(limit),
    queryFn: () => api.get<Program[]>("/api/programs/history", { limit }),
    enabled: !isLoading && !!user,
  });
}

/**
 * Get a specific program
 */
export function useProgram(programId: string | null) {
  const { user, isLoading } = useAuth();
  return useQuery({
    queryKey: programKeys.detail(programId || ""),
    queryFn: () => api.get<Program>(`/api/programs/${programId}`),
    enabled: !isLoading && !!user && !!programId,
  });
}

/**
 * Get program stats
 */
export function useProgramStats(programId: string | null) {
  const { user, isLoading } = useAuth();
  return useQuery({
    queryKey: programKeys.stats(programId || ""),
    queryFn: () => api.get<ProgramStats>(`/api/programs/${programId}/stats`),
    enabled: !isLoading && !!user && !!programId,
  });
}

/**
 * Get progress photos (all or for specific program)
 */
export function useProgressPhotos(programId?: string, limit = 20) {
  const { user, isLoading } = useAuth();
  return useQuery({
    queryKey: programKeys.photos(programId),
    queryFn: () =>
      programId
        ? api.get<ProgressPhoto[]>(`/api/programs/${programId}/photos`)
        : api.get<ProgressPhoto[]>("/api/programs/photos/all", { limit }),
    enabled: !isLoading && !!user,
  });
}

/**
 * Get weekly summaries for a program
 */
export function useProgramWeeks(programId: string | null) {
  const { user, isLoading } = useAuth();
  return useQuery({
    queryKey: programKeys.weeks(programId || ""),
    queryFn: () => api.get<WeeklySummary[]>(`/api/programs/${programId}/weeks`),
    enabled: !isLoading && !!user && !!programId,
  });
}

// ============== Mutations ==============

interface CreateProgramData {
  name: string;
  description?: string;
  start_date: string;
  target_duration_weeks: number;
  goal_bench_kg?: number;
  goal_squat_kg?: number;
  goal_deadlift_kg?: number;
  goal_ohp_kg?: number;
  custom_goals?: CustomGoal[];
  starting_weight_kg?: number;
  starting_body_fat?: number;
  starting_bench_kg?: number;
  starting_squat_kg?: number;
  starting_deadlift_kg?: number;
  starting_ohp_kg?: number;
  calorie_target?: number;
  step_target?: number;
}

/**
 * Create a new program
 */
export function useCreateProgram() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (data: CreateProgramData) =>
      api.post<Program>("/api/programs", data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: programKeys.all });
    },
  });
}

/**
 * Update a program
 */
export function useUpdateProgram() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({
      programId,
      data,
    }: {
      programId: string;
      data: Partial<Program>;
    }) => api.put<Program>(`/api/programs/${programId}`, data),
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({
        queryKey: programKeys.detail(variables.programId),
      });
      queryClient.invalidateQueries({ queryKey: programKeys.lists() });
      queryClient.invalidateQueries({ queryKey: programKeys.active() });
    },
  });
}

/**
 * Complete a program
 */
export function useCompleteProgram() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (programId: string) =>
      api.post<Program>(`/api/programs/${programId}/complete`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: programKeys.all });
    },
  });
}

/**
 * Delete a program
 */
export function useDeleteProgram() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (programId: string) =>
      api.delete(`/api/programs/${programId}`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: programKeys.all });
    },
  });
}

/**
 * Add a progress photo
 */
export function useAddProgressPhoto() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (data: {
      program_id?: string;
      photo_url: string;
      photo_type: "front" | "side" | "back";
      date: string;
      weight_kg?: number;
      notes?: string;
    }) => api.post<ProgressPhoto>("/api/programs/photos", data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: programKeys.photos() });
    },
  });
}

/**
 * Delete a progress photo
 */
export function useDeleteProgressPhoto() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (photoId: string) =>
      api.delete(`/api/programs/photos/${photoId}`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: programKeys.photos() });
    },
  });
}

/**
 * Generate weekly summary
 */
export function useGenerateWeeklySummary() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (programId: string) =>
      api.post<WeeklySummary>(`/api/programs/${programId}/generate-summary`),
    onSuccess: (_, programId) => {
      queryClient.invalidateQueries({ queryKey: programKeys.weeks(programId) });
    },
  });
}

