"use client";

import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { api } from "@/lib/api-client";
import { useAuth } from "@/lib/auth-context";

// ============== Types ==============

export interface SplitDay {
  day: number; // 0 = Monday, 6 = Sunday
  name: string;
  template_id?: string | null;
  is_rest: boolean;
  exercises?: string[];
}

export interface GymSplit {
  id?: string;
  user_id?: string;
  name: string;
  description?: string | null;
  days: SplitDay[];
  is_active: boolean;
  is_preset: boolean;
  created_at?: string;
}

export interface TodayWorkout {
  day_name: string | null;
  is_rest: boolean;
  template_id: string | null;
  split_name?: string;
  message?: string;
}

// ============== Query Keys ==============

export const splitKeys = {
  all: ["splits"] as const,
  lists: () => [...splitKeys.all, "list"] as const,
  list: (includePresets: boolean) => [...splitKeys.lists(), { includePresets }] as const,
  active: () => [...splitKeys.all, "active"] as const,
  presets: () => [...splitKeys.all, "presets"] as const,
  today: () => [...splitKeys.all, "today"] as const,
};

// ============== Queries ==============

/**
 * Get user's gym splits and optionally preset splits
 */
export function useSplits(includePresets = true) {
  const { user, isLoading } = useAuth();
  return useQuery({
    queryKey: splitKeys.list(includePresets),
    queryFn: () =>
      api.get<GymSplit[]>("/api/splits", { include_presets: includePresets }),
    enabled: !isLoading && !!user,
  });
}

/**
 * Get the user's currently active split
 */
export function useActiveSplit() {
  const { user, isLoading } = useAuth();
  return useQuery({
    queryKey: splitKeys.active(),
    queryFn: () => api.get<GymSplit | null>("/api/splits/active"),
    enabled: !isLoading && !!user,
  });
}

/**
 * Get preset split templates (no auth required)
 */
export function usePresetSplits() {
  return useQuery({
    queryKey: splitKeys.presets(),
    queryFn: () => api.get<GymSplit[]>("/api/splits/presets"),
    staleTime: 1000 * 60 * 60, // Presets are static, cache for 1 hour
  });
}

/**
 * Get today's workout based on active split
 */
export function useTodayWorkout() {
  const { user, isLoading } = useAuth();
  return useQuery({
    queryKey: splitKeys.today(),
    queryFn: () => api.get<TodayWorkout>("/api/splits/today"),
    refetchInterval: 1000 * 60 * 5, // Refetch every 5 minutes
    enabled: !isLoading && !!user,
  });
}

// ============== Mutations ==============

interface CreateSplitData {
  name: string;
  description?: string;
  days: SplitDay[];
}

/**
 * Create a new gym split
 */
export function useCreateSplit() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (data: CreateSplitData) =>
      api.post<GymSplit>("/api/splits", data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: splitKeys.all });
    },
  });
}

/**
 * Update an existing gym split
 */
export function useUpdateSplit() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ splitId, data }: { splitId: string; data: Partial<CreateSplitData> }) =>
      api.put<GymSplit>(`/api/splits/${splitId}`, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: splitKeys.all });
    },
  });
}

/**
 * Activate a split (handles copying from preset if needed)
 */
export function useActivateSplit() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (splitId: string) =>
      api.post<GymSplit>(`/api/splits/${splitId}/activate`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: splitKeys.all });
    },
  });
}

/**
 * Delete a gym split
 */
export function useDeleteSplit() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (splitId: string) =>
      api.delete(`/api/splits/${splitId}`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: splitKeys.all });
    },
  });
}

/**
 * Seed preset splits (admin operation)
 */
export function useSeedPresets() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: () => api.post("/api/splits/seed-presets"),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: splitKeys.presets() });
    },
  });
}

