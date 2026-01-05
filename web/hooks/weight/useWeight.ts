"use client";

import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { api } from "@/lib/api-client";
import { useAuth } from "@/lib/auth-context";

// ============== Types ==============

export interface WeightEntry {
  id?: string;
  user_id?: string;
  weight_kg: number;
  date: string;
  source: "manual" | "healthkit";
  notes?: string;
  created_at?: string;
}

export interface WeightGoal {
  id?: string;
  user_id?: string;
  target_weight_kg: number;
  weekly_rate_kg: number;
  target_date?: string;
  created_at?: string;
}

export interface WeightTrend {
  entries: { date: string; weight_kg: number }[];
  moving_average: { date: string; weight_kg: number }[];
  current_weight?: number;
  weight_change_7d?: number;
  weight_change_30d?: number;
}

// ============== Query Keys ==============

export const weightKeys = {
  all: ["weight"] as const,
  entries: () => [...weightKeys.all, "entries"] as const,
  entriesList: (startDate?: string, endDate?: string) =>
    [...weightKeys.entries(), { startDate, endDate }] as const,
  trend: (days: number) => [...weightKeys.all, "trend", days] as const,
  goal: () => [...weightKeys.all, "goal"] as const,
};

// ============== Queries ==============

/**
 * Get weight entries
 */
export function useWeightEntries(startDate?: string, endDate?: string, limit = 100) {
  const { user, isLoading } = useAuth();
  return useQuery({
    queryKey: weightKeys.entriesList(startDate, endDate),
    queryFn: () =>
      api.get<WeightEntry[]>("/api/weight", {
        start_date: startDate,
        end_date: endDate,
        limit,
      }),
    enabled: !isLoading && !!user,
  });
}

/**
 * Get weight trend data with moving average
 */
export function useWeightTrend(days = 30) {
  const { user, isLoading } = useAuth();
  return useQuery({
    queryKey: weightKeys.trend(days),
    queryFn: () => api.get<WeightTrend>("/api/weight/trend", { days }),
    enabled: !isLoading && !!user,
  });
}

/**
 * Get user's weight goal
 */
export function useWeightGoal() {
  const { user, isLoading } = useAuth();
  return useQuery({
    queryKey: weightKeys.goal(),
    queryFn: () => api.get<WeightGoal | null>("/api/weight/goal"),
    enabled: !isLoading && !!user,
  });
}

// ============== Mutations ==============

interface LogWeightData {
  weight_kg: number;
  date: string;
  source?: "manual" | "healthkit";
  notes?: string;
}

/**
 * Log a weight entry (creates or updates if entry exists for date)
 */
export function useLogWeight() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (data: LogWeightData) =>
      api.post<WeightEntry>("/api/weight", data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: weightKeys.all });
      // Also invalidate analytics overview
      queryClient.invalidateQueries({ queryKey: ["analytics", "overview"] });
    },
  });
}

/**
 * Delete a weight entry
 */
export function useDeleteWeightEntry() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (entryId: string) => api.delete(`/api/weight/${entryId}`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: weightKeys.all });
    },
  });
}

interface SetWeightGoalData {
  target_weight_kg: number;
  weekly_rate_kg: number;
  target_date?: string;
}

/**
 * Set or update weight goal
 */
export function useSetWeightGoal() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (data: SetWeightGoalData) =>
      api.post<WeightGoal>("/api/weight/goal", data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: weightKeys.goal() });
    },
  });
}

/**
 * Sync weight entries from HealthKit
 */
export function useSyncWeightFromHealthKit() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (entries: LogWeightData[]) =>
      api.post<{ synced: number; message: string }>("/api/weight/sync", entries),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: weightKeys.all });
    },
  });
}

