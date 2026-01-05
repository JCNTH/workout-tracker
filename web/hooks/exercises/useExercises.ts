"use client";

import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { api } from "@/lib/api-client";

// ============== Types ==============

export interface Exercise {
  id: string;
  user_id: string;
  name: string;
  muscle_group: string;
  equipment?: string;
  description?: string;
  instructions?: string;
  is_compound: boolean;
  is_custom: boolean;
  created_at?: string;
}

// ============== Query Keys ==============

export const exerciseKeys = {
  all: ["exercises"] as const,
  lists: () => [...exerciseKeys.all, "list"] as const,
  list: (filters: { muscle_group?: string; equipment?: string; search?: string }) =>
    [...exerciseKeys.lists(), filters] as const,
  muscleGroups: () => [...exerciseKeys.all, "muscleGroups"] as const,
  equipment: () => [...exerciseKeys.all, "equipment"] as const,
};

// ============== Queries ==============

interface ExerciseFilters {
  muscle_group?: string;
  equipment?: string;
  search?: string;
  [key: string]: string | undefined;
}

/**
 * Get all exercises with optional filters
 */
export function useExercises(filters: ExerciseFilters = {}) {
  return useQuery({
    queryKey: exerciseKeys.list(filters),
    queryFn: () =>
      api.get<Exercise[]>("/api/exercises", filters),
    staleTime: 1000 * 60 * 10, // Exercises are fairly static, cache for 10 minutes
  });
}

/**
 * Get list of muscle groups
 */
export function useMuscleGroups() {
  return useQuery({
    queryKey: exerciseKeys.muscleGroups(),
    queryFn: () => api.get<string[]>("/api/exercises/muscle-groups"),
    staleTime: Infinity, // Static data
  });
}

/**
 * Get list of equipment types
 */
export function useEquipment() {
  return useQuery({
    queryKey: exerciseKeys.equipment(),
    queryFn: () => api.get<string[]>("/api/exercises/equipment"),
    staleTime: Infinity, // Static data
  });
}

// ============== Mutations ==============

interface CreateExerciseData {
  name: string;
  muscle_group: string;
  equipment?: string;
  description?: string;
  instructions?: string;
  is_compound?: boolean;
}

/**
 * Create a custom exercise
 */
export function useCreateExercise() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (data: CreateExerciseData) =>
      api.post<Exercise>("/api/exercises", data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: exerciseKeys.all });
    },
  });
}

/**
 * Delete a custom exercise
 */
export function useDeleteExercise() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (exerciseId: string) =>
      api.delete(`/api/exercises/${exerciseId}`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: exerciseKeys.all });
    },
  });
}

