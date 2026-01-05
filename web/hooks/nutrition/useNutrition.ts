"use client";

import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { api } from "@/lib/api-client";
import { useAuth } from "@/lib/auth-context";

// ============== Types ==============

export interface FoodEntry {
  id?: string;
  user_id?: string;
  food_id?: string;
  date: string;
  time?: string;
  food_name: string;
  food_brand?: string;
  serving_size: number;
  serving_unit: string;
  servings: number;
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
  fiber?: number;
  source: "custom" | "usda" | "openfoodfacts";
  external_id?: string;
  created_at?: string;
}

export interface DailyNutrition {
  date: string;
  total_calories: number;
  total_protein: number;
  total_carbs: number;
  total_fat: number;
  total_fiber: number;
  entries: FoodEntry[];
}

export interface NutritionGoal {
  id?: string;
  user_id?: string;
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
  fiber: number;
  created_at?: string;
}

// ============== Query Keys ==============

export const nutritionKeys = {
  all: ["nutrition"] as const,
  entries: () => [...nutritionKeys.all, "entries"] as const,
  entriesByDate: (date: string) => [...nutritionKeys.entries(), date] as const,
  summary: (date: string) => [...nutritionKeys.all, "summary", date] as const,
  goals: () => [...nutritionKeys.all, "goals"] as const,
};

// ============== Queries ==============

/**
 * Get food entries for a specific date
 */
export function useFoodEntries(date: string) {
  const { user, isLoading } = useAuth();
  return useQuery({
    queryKey: nutritionKeys.entriesByDate(date),
    queryFn: () => api.get<FoodEntry[]>("/api/food-diary", { date }),
    enabled: !isLoading && !!user && !!date,
  });
}

/**
 * Get daily nutrition summary with totals
 */
export function useDailyNutrition(date: string) {
  const { user, isLoading } = useAuth();
  return useQuery({
    queryKey: nutritionKeys.summary(date),
    queryFn: () => api.get<DailyNutrition>("/api/food-diary/summary", { date }),
    enabled: !isLoading && !!user && !!date,
  });
}

/**
 * Get today's nutrition summary
 */
export function useTodayNutrition() {
  const today = new Date().toISOString().split("T")[0];
  return useDailyNutrition(today);
}

/**
 * Get user's nutrition goals
 */
export function useNutritionGoals() {
  const { user, isLoading } = useAuth();
  return useQuery({
    queryKey: nutritionKeys.goals(),
    queryFn: () => api.get<NutritionGoal>("/api/food-diary/goals"),
    enabled: !isLoading && !!user,
  });
}

// ============== Mutations ==============

interface LogFoodData {
  food_id?: string;
  date: string;
  time?: string;
  food_name: string;
  food_brand?: string;
  serving_size: number;
  serving_unit: string;
  servings?: number;
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
  fiber?: number;
  source?: "custom" | "usda" | "openfoodfacts";
  external_id?: string;
}

/**
 * Log a food entry
 */
export function useLogFood() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (data: LogFoodData) =>
      api.post<FoodEntry>("/api/food-diary", data),
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: nutritionKeys.entriesByDate(variables.date) });
      queryClient.invalidateQueries({ queryKey: nutritionKeys.summary(variables.date) });
      // Also invalidate analytics
      queryClient.invalidateQueries({ queryKey: ["analytics", "overview"] });
    },
  });
}

/**
 * Update a food entry (servings, time)
 */
export function useUpdateFoodEntry() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({
      entryId,
      data,
    }: {
      entryId: string;
      data: { servings?: number; time?: string };
    }) => api.put<FoodEntry>(`/api/food-diary/${entryId}`, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: nutritionKeys.all });
    },
  });
}

/**
 * Delete a food entry
 */
export function useDeleteFoodEntry() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (entryId: string) => api.delete(`/api/food-diary/${entryId}`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: nutritionKeys.all });
    },
  });
}

/**
 * Update nutrition goals
 */
export function useUpdateNutritionGoals() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (data: Partial<NutritionGoal>) =>
      api.put<NutritionGoal>("/api/food-diary/goals", data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: nutritionKeys.goals() });
    },
  });
}

/**
 * Copy food entries from one date to another
 */
export function useCopyFoodEntries() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ fromDate, toDate }: { fromDate: string; toDate: string }) =>
      api.post<{ copied: number; message: string }>(
        `/api/food-diary/copy?from_date=${fromDate}&to_date=${toDate}`
      ),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: nutritionKeys.all });
    },
  });
}

