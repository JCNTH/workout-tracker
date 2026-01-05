"use client";

import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { createClient } from "@/lib/supabase/client";
import { useAuth } from "@/lib/auth-context";

export interface ScheduleOverride {
  id: string;
  user_id: string;
  split_id: string;
  original_date: string;
  moved_to_date: string | null;
  swapped_with_date: string | null;
  reason: string | null;
  created_at: string;
}

export const overrideKeys = {
  all: ["schedule-overrides"] as const,
  list: (splitId: string, startDate: string, endDate: string) => 
    [...overrideKeys.all, splitId, startDate, endDate] as const,
};

/**
 * Get schedule overrides for a date range
 */
export function useScheduleOverrides(splitId: string | undefined, startDate: Date, endDate: Date) {
  const { user, isLoading } = useAuth();
  const supabase = createClient();
  
  return useQuery({
    queryKey: overrideKeys.list(
      splitId || '', 
      startDate.toISOString().split('T')[0], 
      endDate.toISOString().split('T')[0]
    ),
    queryFn: async () => {
      if (!splitId || !user) return [];
      if (!supabase) throw new Error("Supabase not configured");
      
      const { data, error } = await supabase
        .from('workout_schedule_overrides')
        .select('*')
        .eq('user_id', user.id)
        .eq('split_id', splitId)
        .gte('original_date', startDate.toISOString().split('T')[0])
        .lte('original_date', endDate.toISOString().split('T')[0]);
      
      if (error) throw error;
      return data as ScheduleOverride[];
    },
    enabled: !isLoading && !!user && !!splitId,
  });
}

/**
 * Skip a day (mark as not doing workout)
 */
export function useSkipDay() {
  const queryClient = useQueryClient();
  const supabase = createClient();
  const { user } = useAuth();
  
  return useMutation({
    mutationFn: async ({ splitId, date, reason }: { splitId: string; date: Date; reason?: string }) => {
      if (!user) throw new Error('Not authenticated');
      if (!supabase) throw new Error("Supabase not configured");
      
      const dateStr = date.toISOString().split('T')[0];
      
      // Upsert the override - moved_to_date = null means skip
      const { data, error } = await supabase
        .from('workout_schedule_overrides')
        .upsert({
          user_id: user.id,
          split_id: splitId,
          original_date: dateStr,
          moved_to_date: null,
          swapped_with_date: null,
          reason: reason || 'Skipped',
        }, {
          onConflict: 'user_id,split_id,original_date'
        })
        .select()
        .single();
      
      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: overrideKeys.all });
    },
  });
}

/**
 * Undo skip - remove the override
 */
export function useUndoSkip() {
  const queryClient = useQueryClient();
  const supabase = createClient();
  const { user } = useAuth();
  
  return useMutation({
    mutationFn: async ({ splitId, date }: { splitId: string; date: Date }) => {
      if (!user) throw new Error('Not authenticated');
      if (!supabase) throw new Error("Supabase not configured");
      
      const dateStr = date.toISOString().split('T')[0];
      
      const { error } = await supabase
        .from('workout_schedule_overrides')
        .delete()
        .eq('user_id', user.id)
        .eq('split_id', splitId)
        .eq('original_date', dateStr);
      
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: overrideKeys.all });
    },
  });
}

/**
 * Swap two days in the schedule
 */
export function useSwapDays() {
  const queryClient = useQueryClient();
  const supabase = createClient();
  const { user } = useAuth();
  
  return useMutation({
    mutationFn: async ({ splitId, date1, date2 }: { splitId: string; date1: Date; date2: Date }) => {
      if (!user) throw new Error('Not authenticated');
      if (!supabase) throw new Error("Supabase not configured");
      
      const date1Str = date1.toISOString().split('T')[0];
      const date2Str = date2.toISOString().split('T')[0];
      
      // Create two overrides that reference each other
      const { error: error1 } = await supabase
        .from('workout_schedule_overrides')
        .upsert({
          user_id: user.id,
          split_id: splitId,
          original_date: date1Str,
          moved_to_date: date2Str,
          swapped_with_date: date2Str,
          reason: 'Swapped',
        }, {
          onConflict: 'user_id,split_id,original_date'
        });
      
      if (error1) throw error1;
      
      const { error: error2 } = await supabase
        .from('workout_schedule_overrides')
        .upsert({
          user_id: user.id,
          split_id: splitId,
          original_date: date2Str,
          moved_to_date: date1Str,
          swapped_with_date: date1Str,
          reason: 'Swapped',
        }, {
          onConflict: 'user_id,split_id,original_date'
        });
      
      if (error2) throw error2;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: overrideKeys.all });
    },
  });
}

