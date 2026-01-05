"use client";

import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { api } from "@/lib/api-client";
import { useAuth } from "@/lib/auth-context";

// ============== Types ==============

export interface PersonalRecord {
  id?: string;
  user_id?: string;
  exercise_id: string;
  exercise_name?: string;
  weight_kg: number;
  reps: number;
  date: string;
  created_at?: string;
}

export interface OverviewAnalytics {
  weight?: {
    current: number | null;
    change_7d: number | null;
    trend: "up" | "down" | "stable";
  } | null;
  workouts?: {
    count_this_week: number;
    total_duration: number;
  } | null;
  nutrition?: {
    calories: number;
    protein: number;
    carbs: number;
    fat: number;
  } | null;
  recent_prs: {
    exercise_name: string;
    weight_kg: number;
    reps: number;
    date: string;
  }[];
}

export interface WeightAnalytics {
  current_weight?: number;
  starting_weight?: number;
  lowest_weight?: number;
  highest_weight?: number;
  total_change?: number;
  weekly_average?: number;
  entries: { date: string; weight_kg: number }[];
}

export interface WorkoutAnalytics {
  total_workouts: number;
  total_duration_minutes: number;
  avg_duration_minutes: number;
  workouts_this_week: number;
  workouts_this_month: number;
  streak_days: number;
  heatmap: { date: string; count: number }[];
}

export interface MuscleVolumeData {
  muscle_group: string;
  sets_this_week: number;
  sets_last_week: number;
  weekly_change: number;
  min_recommended: number;
  max_recommended: number;
  optimal: number;
  status: "low" | "optimal" | "high";
  exercises_hit: string[];
}

export interface WeeklyVolumeAnalytics {
  week_start: string;
  week_end: string;
  total_sets: number;
  muscle_volumes: MuscleVolumeData[];
  frequency_by_muscle: Record<string, number>;
  science_note: string;
}

export interface ExerciseProgress {
  progress: {
    date: string;
    weight_kg: number;
    reps: number;
    estimated_1rm: number;
  }[];
  current_best: {
    date: string;
    weight_kg: number;
    reps: number;
    estimated_1rm: number;
  } | null;
  total_sets: number;
}

export interface ExerciseHistory {
  exercise: { name: string; muscle_group: string; is_compound: boolean };
  history: {
    date: string;
    sets: number;
    total_reps: number;
    total_volume: number;
    best_weight: number;
    best_e1rm: number;
    best_set: { weight: number; reps: number; e1rm: number } | null;
  }[];
  e1rm_trend: { date: string; e1rm: number }[];
  current_best_e1rm: number | null;
  pr_history: { date: string; e1rm: number }[];
  total_sessions: number;
  total_sets: number;
  formulas_note: string;
}

export interface FatigueScore {
  fatigue_score: number;
  status: "low" | "moderate" | "high";
  recommendation: string;
  metrics: {
    sets_this_week: number;
    avg_weekly_sets: number;
    avg_rpe_this_week: number | null;
    avg_rpe_baseline: number | null;
  };
  science_note: string;
}

// ============== Query Keys ==============

export const progressKeys = {
  all: ["analytics"] as const,
  overview: () => [...progressKeys.all, "overview"] as const,
  weight: (days: number) => [...progressKeys.all, "weight", days] as const,
  workouts: (days: number) => [...progressKeys.all, "workouts", days] as const,
  prs: (exerciseId?: string) => [...progressKeys.all, "prs", exerciseId] as const,
  exerciseProgress: (exerciseId: string, days: number) =>
    [...progressKeys.all, "exerciseProgress", exerciseId, days] as const,
  exerciseHistory: (exerciseId: string, days: number) =>
    [...progressKeys.all, "exerciseHistory", exerciseId, days] as const,
  weeklyVolume: () => [...progressKeys.all, "weeklyVolume"] as const,
  volumeHistory: (weeks: number, muscleGroup?: string) =>
    [...progressKeys.all, "volumeHistory", weeks, muscleGroup] as const,
  fatigue: () => [...progressKeys.all, "fatigue"] as const,
};

// ============== Queries ==============

/**
 * Get dashboard overview analytics
 */
export function useOverviewAnalytics() {
  const { user, isLoading } = useAuth();
  return useQuery({
    queryKey: progressKeys.overview(),
    queryFn: () => api.get<OverviewAnalytics>("/api/analytics/overview"),
    staleTime: 1000 * 60 * 5, // 5 minutes - analytics don't change frequently
    gcTime: 1000 * 60 * 30, // 30 minutes cache
    enabled: !isLoading && !!user,
  });
}

/**
 * Get weight analytics and trends
 */
export function useWeightAnalytics(days = 90) {
  const { user, isLoading } = useAuth();
  return useQuery({
    queryKey: progressKeys.weight(days),
    queryFn: () => api.get<WeightAnalytics>("/api/analytics/weight", { days }),
    staleTime: 1000 * 60 * 10, // 10 minutes - weight data changes infrequently
    gcTime: 1000 * 60 * 30, // 30 minutes cache
    enabled: !isLoading && !!user,
  });
}

/**
 * Get workout analytics and heatmap
 */
export function useWorkoutAnalytics(days = 90) {
  const { user, isLoading } = useAuth();
  return useQuery({
    queryKey: progressKeys.workouts(days),
    queryFn: () => api.get<WorkoutAnalytics>("/api/analytics/workouts", { days }),
    staleTime: 1000 * 60 * 10, // 10 minutes
    gcTime: 1000 * 60 * 30, // 30 minutes cache
    enabled: !isLoading && !!user,
  });
}

/**
 * Get personal records
 */
export function usePersonalRecords(exerciseId?: string, limit = 20) {
  const { user, isLoading } = useAuth();
  return useQuery({
    queryKey: progressKeys.prs(exerciseId),
    queryFn: () =>
      api.get<PersonalRecord[]>("/api/analytics/prs", {
        exercise_id: exerciseId,
        limit,
      }),
    staleTime: 1000 * 60 * 15, // 15 minutes - PRs don't change often
    gcTime: 1000 * 60 * 60, // 1 hour cache
    enabled: !isLoading && !!user,
  });
}

/**
 * Get exercise progress with e1RM calculations
 */
export function useExerciseProgress(exerciseId: string, days = 90) {
  const { user, isLoading } = useAuth();
  return useQuery({
    queryKey: progressKeys.exerciseProgress(exerciseId, days),
    queryFn: () =>
      api.get<ExerciseProgress>(`/api/analytics/exercise/${exerciseId}/progress`, { days }),
    staleTime: 1000 * 60 * 10, // 10 minutes
    gcTime: 1000 * 60 * 30, // 30 minutes cache
    enabled: !isLoading && !!user && !!exerciseId,
  });
}

/**
 * Get complete exercise history with e1RM trends
 */
export function useExerciseHistory(exerciseId: string, days = 180) {
  const { user, isLoading } = useAuth();
  return useQuery({
    queryKey: progressKeys.exerciseHistory(exerciseId, days),
    queryFn: () =>
      api.get<ExerciseHistory>(`/api/analytics/exercise/${exerciseId}/history`, { days }),
    staleTime: 1000 * 60 * 10, // 10 minutes
    gcTime: 1000 * 60 * 30, // 30 minutes cache
    enabled: !isLoading && !!user && !!exerciseId,
  });
}

/**
 * Get weekly training volume per muscle group
 */
export function useWeeklyVolume() {
  const { user, isLoading } = useAuth();
  return useQuery({
    queryKey: progressKeys.weeklyVolume(),
    queryFn: () => api.get<WeeklyVolumeAnalytics>("/api/analytics/volume/weekly"),
    staleTime: 1000 * 60 * 10, // 10 minutes
    gcTime: 1000 * 60 * 30, // 30 minutes cache
    enabled: !isLoading && !!user,
  });
}

/**
 * Get volume history for trend analysis
 */
export function useVolumeHistory(weeks = 8, muscleGroup?: string) {
  const { user, isLoading } = useAuth();
  return useQuery({
    queryKey: progressKeys.volumeHistory(weeks, muscleGroup),
    queryFn: () =>
      api.get<{
        weeks: number;
        muscle_group: string | null;
        history: Array<{
          week_start: string;
          week_number: number;
          total_sets: number;
          sets?: number;
          by_muscle?: Record<string, number>;
        }>;
        recommendations: typeof VOLUME_RECOMMENDATIONS | Record<string, { min: number; max: number; optimal: number }>;
      }>("/api/analytics/volume/history", { weeks, muscle_group: muscleGroup }),
    staleTime: 1000 * 60 * 10, // 10 minutes
    gcTime: 1000 * 60 * 30, // 30 minutes cache
    enabled: !isLoading && !!user,
  });
}

const VOLUME_RECOMMENDATIONS = {
  chest: { min: 10, max: 20, optimal: 12 },
  back: { min: 10, max: 20, optimal: 14 },
  shoulders: { min: 8, max: 16, optimal: 10 },
  biceps: { min: 6, max: 14, optimal: 8 },
  triceps: { min: 6, max: 14, optimal: 8 },
  quads: { min: 10, max: 20, optimal: 12 },
  hamstrings: { min: 8, max: 16, optimal: 10 },
  glutes: { min: 8, max: 16, optimal: 10 },
  calves: { min: 8, max: 16, optimal: 10 },
  abs: { min: 6, max: 12, optimal: 8 },
};

/**
 * Get fatigue/recovery score
 */
export function useFatigueScore() {
  const { user, isLoading } = useAuth();
  return useQuery({
    queryKey: progressKeys.fatigue(),
    queryFn: () => api.get<FatigueScore>("/api/analytics/fatigue-score"),
    staleTime: 1000 * 60 * 30, // 30 minutes
    enabled: !isLoading && !!user,
  });
}

// ============== AI Coach Hooks ==============

export interface WeeklyInsights {
  success: boolean;
  error?: string;
  stats?: {
    current_weight_kg: number | null;
    weight_change_kg: number | null;
    estimated_tdee: number | null;
    avg_daily_calories: number;
    avg_daily_protein_g: number;
    workouts_completed: number;
    active_split: string | null;
  };
  exercise_summary?: Record<
    string,
    {
      sets_logged: number;
      max_weight_kg: number;
      dates: string[];
    }
  >;
  ai_insights?: string;
  ai_available: boolean;
  insights_cached?: boolean;
}

/**
 * Get AI-generated weekly insights
 * This also triggers regeneration on the backend if cache is stale,
 * keeping the Supabase cache fresh for mobile app access.
 */
export function useWeeklyInsights() {
  const { user, isLoading } = useAuth();
  return useQuery({
    queryKey: [...progressKeys.all, "weeklyInsights"],
    queryFn: () => api.get<WeeklyInsights>("/api/coach/weekly-insights"),
    staleTime: 1000 * 60 * 30, // 30 mins - refetch periodically to keep cache fresh
    gcTime: 1000 * 60 * 60, // 1 hour gc time
    refetchOnWindowFocus: true, // Refetch when user returns to tab
    retry: 1,
    enabled: !isLoading && !!user,
  });
}

/**
 * Force refresh AI insights (bypasses cache)
 */
export function useRefreshInsights() {
  const queryClient = useQueryClient();
  
  return useMutation({
    mutationFn: () => api.get<WeeklyInsights>("/api/coach/weekly-insights?force_refresh=true"),
    onSuccess: (data) => {
      // Update the cached insights query
      queryClient.setQueryData([...progressKeys.all, "weeklyInsights"], data);
    },
  });
}

