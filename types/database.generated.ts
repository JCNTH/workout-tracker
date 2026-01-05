// This file contains TypeScript types generated from the Supabase database schema
// Run: npx supabase gen types typescript --project-id <your-project-id> > types/database.generated.ts

export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export interface Database {
  public: {
    Tables: {
      profiles: {
        Row: {
          id: string
          email: string | null
          display_name: string | null
          avatar_url: string | null
          height_cm: number | null
          birth_date: string | null
          sex: 'male' | 'female' | 'other' | null
          units: 'metric' | 'imperial'
          timezone: string
          theme_preference: 'light' | 'dark' | 'system'
          created_at: string
          updated_at: string
        }
        Insert: {
          id: string
          email?: string | null
          display_name?: string | null
          avatar_url?: string | null
          height_cm?: number | null
          birth_date?: string | null
          sex?: 'male' | 'female' | 'other' | null
          units?: 'metric' | 'imperial'
          timezone?: string
          theme_preference?: 'light' | 'dark' | 'system'
          created_at?: string
          updated_at?: string
        }
        Update: {
          id?: string
          email?: string | null
          display_name?: string | null
          avatar_url?: string | null
          height_cm?: number | null
          birth_date?: string | null
          sex?: 'male' | 'female' | 'other' | null
          units?: 'metric' | 'imperial'
          timezone?: string
          theme_preference?: 'light' | 'dark' | 'system'
          created_at?: string
          updated_at?: string
        }
      }
      weight_entries: {
        Row: {
          id: string
          user_id: string
          weight_kg: number
          date: string
          source: 'manual' | 'healthkit'
          notes: string | null
          created_at: string
        }
        Insert: {
          id?: string
          user_id: string
          weight_kg: number
          date: string
          source?: 'manual' | 'healthkit'
          notes?: string | null
          created_at?: string
        }
        Update: {
          id?: string
          user_id?: string
          weight_kg?: number
          date?: string
          source?: 'manual' | 'healthkit'
          notes?: string | null
          created_at?: string
        }
      }
      weight_goals: {
        Row: {
          id: string
          user_id: string
          target_weight_kg: number
          weekly_rate_kg: number
          target_date: string | null
          created_at: string
          updated_at: string
        }
        Insert: {
          id?: string
          user_id: string
          target_weight_kg: number
          weekly_rate_kg: number
          target_date?: string | null
          created_at?: string
          updated_at?: string
        }
        Update: {
          id?: string
          user_id?: string
          target_weight_kg?: number
          weekly_rate_kg?: number
          target_date?: string | null
          created_at?: string
          updated_at?: string
        }
      }
      foods: {
        Row: {
          id: string
          user_id: string | null
          source: 'custom' | 'usda' | 'openfoodfacts'
          external_id: string | null
          name: string
          brand: string | null
          serving_size: number
          serving_unit: string
          calories: number
          protein: number
          carbs: number
          fat: number
          fiber: number
          sugar: number | null
          sodium: number | null
          image_url: string | null
          created_at: string
          updated_at: string
        }
        Insert: {
          id?: string
          user_id?: string | null
          source: 'custom' | 'usda' | 'openfoodfacts'
          external_id?: string | null
          name: string
          brand?: string | null
          serving_size?: number
          serving_unit?: string
          calories?: number
          protein?: number
          carbs?: number
          fat?: number
          fiber?: number
          sugar?: number | null
          sodium?: number | null
          image_url?: string | null
          created_at?: string
          updated_at?: string
        }
        Update: {
          id?: string
          user_id?: string | null
          source?: 'custom' | 'usda' | 'openfoodfacts'
          external_id?: string | null
          name?: string
          brand?: string | null
          serving_size?: number
          serving_unit?: string
          calories?: number
          protein?: number
          carbs?: number
          fat?: number
          fiber?: number
          sugar?: number | null
          sodium?: number | null
          image_url?: string | null
          created_at?: string
          updated_at?: string
        }
      }
      food_entries: {
        Row: {
          id: string
          user_id: string
          food_id: string | null
          date: string
          time: string | null
          food_name: string
          food_brand: string | null
          serving_size: number
          serving_unit: string
          servings: number
          calories: number
          protein: number
          carbs: number
          fat: number
          fiber: number | null
          source: string
          external_id: string | null
          created_at: string
        }
        Insert: {
          id?: string
          user_id: string
          food_id?: string | null
          date: string
          time?: string | null
          food_name: string
          food_brand?: string | null
          serving_size: number
          serving_unit: string
          servings?: number
          calories: number
          protein: number
          carbs: number
          fat: number
          fiber?: number | null
          source?: string
          external_id?: string | null
          created_at?: string
        }
        Update: {
          id?: string
          user_id?: string
          food_id?: string | null
          date?: string
          time?: string | null
          food_name?: string
          food_brand?: string | null
          serving_size?: number
          serving_unit?: string
          servings?: number
          calories?: number
          protein?: number
          carbs?: number
          fat?: number
          fiber?: number | null
          source?: string
          external_id?: string | null
          created_at?: string
        }
      }
      nutrition_goals: {
        Row: {
          id: string
          user_id: string
          calories: number
          protein: number
          carbs: number
          fat: number
          fiber: number
          created_at: string
          updated_at: string
        }
        Insert: {
          id?: string
          user_id: string
          calories?: number
          protein?: number
          carbs?: number
          fat?: number
          fiber?: number
          created_at?: string
          updated_at?: string
        }
        Update: {
          id?: string
          user_id?: string
          calories?: number
          protein?: number
          carbs?: number
          fat?: number
          fiber?: number
          created_at?: string
          updated_at?: string
        }
      }
      exercises: {
        Row: {
          id: string
          user_id: string | null
          name: string
          muscle_group: string
          equipment: string | null
          description: string | null
          instructions: string | null
          is_compound: boolean
          is_custom: boolean
          created_at: string
        }
        Insert: {
          id?: string
          user_id?: string | null
          name: string
          muscle_group: string
          equipment?: string | null
          description?: string | null
          instructions?: string | null
          is_compound?: boolean
          is_custom?: boolean
          created_at?: string
        }
        Update: {
          id?: string
          user_id?: string | null
          name?: string
          muscle_group?: string
          equipment?: string | null
          description?: string | null
          instructions?: string | null
          is_compound?: boolean
          is_custom?: boolean
          created_at?: string
        }
      }
      workouts: {
        Row: {
          id: string
          user_id: string
          name: string | null
          template_id: string | null
          started_at: string
          ended_at: string | null
          duration_minutes: number | null
          notes: string | null
          created_at: string
        }
        Insert: {
          id?: string
          user_id: string
          name?: string | null
          template_id?: string | null
          started_at: string
          ended_at?: string | null
          duration_minutes?: number | null
          notes?: string | null
          created_at?: string
        }
        Update: {
          id?: string
          user_id?: string
          name?: string | null
          template_id?: string | null
          started_at?: string
          ended_at?: string | null
          duration_minutes?: number | null
          notes?: string | null
          created_at?: string
        }
      }
      workout_sets: {
        Row: {
          id: string
          workout_id: string
          exercise_id: string
          exercise_name: string
          set_number: number
          reps: number | null
          weight_kg: number | null
          duration_seconds: number | null
          rpe: number | null
          is_warmup: boolean
          is_pr: boolean
          notes: string | null
          created_at: string
        }
        Insert: {
          id?: string
          workout_id: string
          exercise_id: string
          exercise_name: string
          set_number: number
          reps?: number | null
          weight_kg?: number | null
          duration_seconds?: number | null
          rpe?: number | null
          is_warmup?: boolean
          is_pr?: boolean
          notes?: string | null
          created_at?: string
        }
        Update: {
          id?: string
          workout_id?: string
          exercise_id?: string
          exercise_name?: string
          set_number?: number
          reps?: number | null
          weight_kg?: number | null
          duration_seconds?: number | null
          rpe?: number | null
          is_warmup?: boolean
          is_pr?: boolean
          notes?: string | null
          created_at?: string
        }
      }
      personal_records: {
        Row: {
          id: string
          user_id: string
          exercise_id: string
          weight_kg: number
          reps: number
          date: string
          created_at: string
          updated_at: string
        }
        Insert: {
          id?: string
          user_id: string
          exercise_id: string
          weight_kg: number
          reps: number
          date: string
          created_at?: string
          updated_at?: string
        }
        Update: {
          id?: string
          user_id?: string
          exercise_id?: string
          weight_kg?: number
          reps?: number
          date?: string
          created_at?: string
          updated_at?: string
        }
      }
      workout_templates: {
        Row: {
          id: string
          user_id: string | null
          name: string
          description: string | null
          exercises: Json
          is_preset: boolean
          created_at: string
          updated_at: string
        }
        Insert: {
          id?: string
          user_id?: string | null
          name: string
          description?: string | null
          exercises?: Json
          is_preset?: boolean
          created_at?: string
          updated_at?: string
        }
        Update: {
          id?: string
          user_id?: string | null
          name?: string
          description?: string | null
          exercises?: Json
          is_preset?: boolean
          created_at?: string
          updated_at?: string
        }
      }
      gym_splits: {
        Row: {
          id: string
          user_id: string | null
          name: string
          description: string | null
          days: Json
          is_active: boolean
          is_preset: boolean
          created_at: string
          updated_at: string
        }
        Insert: {
          id?: string
          user_id?: string | null
          name: string
          description?: string | null
          days?: Json
          is_active?: boolean
          is_preset?: boolean
          created_at?: string
          updated_at?: string
        }
        Update: {
          id?: string
          user_id?: string | null
          name?: string
          description?: string | null
          days?: Json
          is_active?: boolean
          is_preset?: boolean
          created_at?: string
          updated_at?: string
        }
      }
      body_measurements: {
        Row: {
          id: string
          user_id: string
          date: string
          chest_cm: number | null
          waist_cm: number | null
          hips_cm: number | null
          bicep_left_cm: number | null
          bicep_right_cm: number | null
          thigh_left_cm: number | null
          thigh_right_cm: number | null
          calf_left_cm: number | null
          calf_right_cm: number | null
          neck_cm: number | null
          shoulders_cm: number | null
          body_fat_percent: number | null
          notes: string | null
          created_at: string
        }
        Insert: {
          id?: string
          user_id: string
          date: string
          chest_cm?: number | null
          waist_cm?: number | null
          hips_cm?: number | null
          bicep_left_cm?: number | null
          bicep_right_cm?: number | null
          thigh_left_cm?: number | null
          thigh_right_cm?: number | null
          calf_left_cm?: number | null
          calf_right_cm?: number | null
          neck_cm?: number | null
          shoulders_cm?: number | null
          body_fat_percent?: number | null
          notes?: string | null
          created_at?: string
        }
        Update: {
          id?: string
          user_id?: string
          date?: string
          chest_cm?: number | null
          waist_cm?: number | null
          hips_cm?: number | null
          bicep_left_cm?: number | null
          bicep_right_cm?: number | null
          thigh_left_cm?: number | null
          thigh_right_cm?: number | null
          calf_left_cm?: number | null
          calf_right_cm?: number | null
          neck_cm?: number | null
          shoulders_cm?: number | null
          body_fat_percent?: number | null
          notes?: string | null
          created_at?: string
        }
      }
      training_programs: {
        Row: {
          id: string
          user_id: string
          name: string
          description: string | null
          start_date: string
          end_date: string | null
          target_duration_weeks: number
          goal_bench_kg: number | null
          goal_squat_kg: number | null
          goal_deadlift_kg: number | null
          goal_ohp_kg: number | null
          custom_goals: { name: string; target_value: number; unit: string }[]
          starting_weight_kg: number | null
          starting_body_fat: number | null
          starting_bench_kg: number | null
          starting_squat_kg: number | null
          starting_deadlift_kg: number | null
          starting_ohp_kg: number | null
          split_id: string | null
          calorie_target: number | null
          step_target: number
          status: 'active' | 'completed' | 'paused' | 'abandoned'
          completed_at: string | null
          created_at: string
          updated_at: string
        }
        Insert: {
          id?: string
          user_id: string
          name: string
          description?: string | null
          start_date: string
          end_date?: string | null
          target_duration_weeks?: number
          goal_bench_kg?: number | null
          goal_squat_kg?: number | null
          goal_deadlift_kg?: number | null
          goal_ohp_kg?: number | null
          custom_goals?: { name: string; target_value: number; unit: string }[]
          starting_weight_kg?: number | null
          starting_body_fat?: number | null
          starting_bench_kg?: number | null
          starting_squat_kg?: number | null
          starting_deadlift_kg?: number | null
          starting_ohp_kg?: number | null
          split_id?: string | null
          calorie_target?: number | null
          step_target?: number
          status?: 'active' | 'completed' | 'paused' | 'abandoned'
          completed_at?: string | null
          created_at?: string
          updated_at?: string
        }
        Update: {
          id?: string
          user_id?: string
          name?: string
          description?: string | null
          start_date?: string
          end_date?: string | null
          target_duration_weeks?: number
          goal_bench_kg?: number | null
          goal_squat_kg?: number | null
          goal_deadlift_kg?: number | null
          goal_ohp_kg?: number | null
          custom_goals?: { name: string; target_value: number; unit: string }[]
          starting_weight_kg?: number | null
          starting_body_fat?: number | null
          starting_bench_kg?: number | null
          starting_squat_kg?: number | null
          starting_deadlift_kg?: number | null
          starting_ohp_kg?: number | null
          split_id?: string | null
          calorie_target?: number | null
          step_target?: number
          status?: 'active' | 'completed' | 'paused' | 'abandoned'
          completed_at?: string | null
          created_at?: string
          updated_at?: string
        }
      }
      progress_photos: {
        Row: {
          id: string
          user_id: string
          program_id: string | null
          photo_url: string
          photo_type: 'front' | 'back' | 'side_left' | 'side_right' | 'flexing'
          date: string
          weight_kg: number | null
          body_fat_percent: number | null
          notes: string | null
          created_at: string
        }
        Insert: {
          id?: string
          user_id: string
          program_id?: string | null
          photo_url: string
          photo_type?: 'front' | 'back' | 'side_left' | 'side_right' | 'flexing'
          date: string
          weight_kg?: number | null
          body_fat_percent?: number | null
          notes?: string | null
          created_at?: string
        }
        Update: {
          id?: string
          user_id?: string
          program_id?: string | null
          photo_url?: string
          photo_type?: 'front' | 'back' | 'side_left' | 'side_right' | 'flexing'
          date?: string
          weight_kg?: number | null
          body_fat_percent?: number | null
          notes?: string | null
          created_at?: string
        }
      }
      program_weekly_summaries: {
        Row: {
          id: string
          program_id: string
          user_id: string
          week_number: number
          week_start_date: string
          week_end_date: string
          workouts_completed: number
          workouts_planned: number
          total_volume_kg: number
          total_sets: number
          total_reps: number
          avg_workout_duration_min: number | null
          avg_rpe: number | null
          prs_hit: number
          avg_calories: number | null
          avg_protein_g: number | null
          avg_steps: number | null
          weight_at_week_start: number | null
          weight_at_week_end: number | null
          notes: string | null
          created_at: string
        }
        Insert: {
          id?: string
          program_id: string
          user_id: string
          week_number: number
          week_start_date: string
          week_end_date: string
          workouts_completed?: number
          workouts_planned?: number
          total_volume_kg?: number
          total_sets?: number
          total_reps?: number
          avg_workout_duration_min?: number | null
          avg_rpe?: number | null
          prs_hit?: number
          avg_calories?: number | null
          avg_protein_g?: number | null
          avg_steps?: number | null
          weight_at_week_start?: number | null
          weight_at_week_end?: number | null
          notes?: string | null
          created_at?: string
        }
        Update: {
          id?: string
          program_id?: string
          user_id?: string
          week_number?: number
          week_start_date?: string
          week_end_date?: string
          workouts_completed?: number
          workouts_planned?: number
          total_volume_kg?: number
          total_sets?: number
          total_reps?: number
          avg_workout_duration_min?: number | null
          avg_rpe?: number | null
          prs_hit?: number
          avg_calories?: number | null
          avg_protein_g?: number | null
          avg_steps?: number | null
          weight_at_week_start?: number | null
          weight_at_week_end?: number | null
          notes?: string | null
          created_at?: string
        }
      }
    }
    Enums: {
      weight_source: 'manual' | 'healthkit'
      food_source: 'custom' | 'usda' | 'openfoodfacts'
      sex_type: 'male' | 'female' | 'other'
      units_type: 'metric' | 'imperial'
    }
  }
}

