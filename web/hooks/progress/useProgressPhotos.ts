"use client";

import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { createClient } from "@/lib/supabase/client";
import { useAuth } from "@/lib/auth-context";

export interface ProgressPhoto {
  id: string;
  user_id: string;
  photo_url: string;
  photo_type: 'front' | 'back' | 'side_left' | 'side_right' | 'flexing';
  date: string;
  weight_kg: number | null;
  body_fat_percent: number | null;
  notes: string | null;
  created_at: string;
}

export const progressPhotoKeys = {
  all: ["progress-photos"] as const,
  list: () => [...progressPhotoKeys.all, "list"] as const,
  latest: () => [...progressPhotoKeys.all, "latest"] as const,
};

/**
 * Get all progress photos
 */
export function useProgressPhotos() {
  const { user, isLoading } = useAuth();
  const supabase = createClient();
  
  return useQuery({
    queryKey: progressPhotoKeys.list(),
    queryFn: async () => {
      if (!user) return [];
      if (!supabase) throw new Error("Supabase not configured");
      
      const { data, error } = await supabase
        .from('progress_photos')
        .select('*')
        .eq('user_id', user.id)
        .order('date', { ascending: false });
      
      if (error) throw error;
      return data as ProgressPhoto[];
    },
    enabled: !isLoading && !!user,
  });
}

/**
 * Get the latest progress photo and check if monthly photo is due
 */
export function useLatestProgressPhoto() {
  const { user, isLoading } = useAuth();
  const supabase = createClient();
  
  return useQuery({
    queryKey: progressPhotoKeys.latest(),
    queryFn: async () => {
      if (!user) return null;
      if (!supabase) throw new Error("Supabase not configured");
      
      const { data, error } = await supabase
        .from('progress_photos')
        .select('*')
        .eq('user_id', user.id)
        .order('date', { ascending: false })
        .limit(1)
        .single();
      
      if (error && error.code !== 'PGRST116') throw error; // PGRST116 = no rows returned
      return data as ProgressPhoto | null;
    },
    enabled: !isLoading && !!user,
  });
}

/**
 * Check if a monthly progress photo is due
 */
export function isMonthlyPhotoDue(latestPhoto: ProgressPhoto | null | undefined): boolean {
  if (!latestPhoto) return true;
  
  const lastPhotoDate = new Date(latestPhoto.date);
  const now = new Date();
  
  // Check if it's been more than 28 days since last photo
  const daysSinceLastPhoto = Math.floor(
    (now.getTime() - lastPhotoDate.getTime()) / (1000 * 60 * 60 * 24)
  );
  
  return daysSinceLastPhoto >= 28;
}

/**
 * Get days until next monthly photo is due
 */
export function getDaysUntilPhotoDue(latestPhoto: ProgressPhoto | null | undefined): number {
  if (!latestPhoto) return 0;
  
  const lastPhotoDate = new Date(latestPhoto.date);
  const nextDueDate = new Date(lastPhotoDate);
  nextDueDate.setDate(nextDueDate.getDate() + 28);
  
  const now = new Date();
  const daysUntil = Math.ceil(
    (nextDueDate.getTime() - now.getTime()) / (1000 * 60 * 60 * 24)
  );
  
  return Math.max(0, daysUntil);
}

/**
 * Upload a progress photo
 */
export function useUploadProgressPhoto() {
  const queryClient = useQueryClient();
  const supabase = createClient();
  const { user } = useAuth();
  
  return useMutation({
    mutationFn: async ({ 
      file, 
      photoType,
      weightKg,
      bodyFatPercent,
      notes
    }: { 
      file: File; 
      photoType: 'front' | 'back' | 'side_left' | 'side_right' | 'flexing';
      weightKg?: number;
      bodyFatPercent?: number;
      notes?: string;
    }) => {
      if (!user) throw new Error('Not authenticated');
      if (!supabase) throw new Error("Supabase not configured");
      
      // Generate unique filename
      const fileExt = file.name.split('.').pop();
      const fileName = `${user.id}/${Date.now()}-${photoType}.${fileExt}`;
      
      // Upload to storage
      const { error: uploadError } = await supabase.storage
        .from('progress-photos')
        .upload(fileName, file);
      
      if (uploadError) throw uploadError;
      
      // Get public URL
      const { data: { publicUrl } } = supabase.storage
        .from('progress-photos')
        .getPublicUrl(fileName);
      
      // Create database record
      const { data, error } = await supabase
        .from('progress_photos')
        .insert({
          user_id: user.id,
          photo_url: publicUrl,
          photo_type: photoType,
          date: new Date().toISOString().split('T')[0],
          weight_kg: weightKg || null,
          body_fat_percent: bodyFatPercent || null,
          notes: notes || null,
        })
        .select()
        .single();
      
      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: progressPhotoKeys.all });
    },
  });
}

/**
 * Delete a progress photo
 */
export function useDeleteProgressPhoto() {
  const queryClient = useQueryClient();
  const supabase = createClient();
  
  return useMutation({
    mutationFn: async (photoId: string) => {
      if (!supabase) throw new Error("Supabase not configured");
      const { error } = await supabase
        .from('progress_photos')
        .delete()
        .eq('id', photoId);
      
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: progressPhotoKeys.all });
    },
  });
}

