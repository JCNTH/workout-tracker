-- FitTrack Database Schema
-- Initial migration creating all core tables

-- Enable UUID extension
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- ============================================
-- PROFILES
-- ============================================
CREATE TABLE IF NOT EXISTS profiles (
    id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
    email TEXT,
    display_name TEXT,
    avatar_url TEXT,
    height_cm DECIMAL(5,2),
    birth_date DATE,
    sex TEXT CHECK (sex IN ('male', 'female', 'other')),
    units TEXT DEFAULT 'metric' CHECK (units IN ('metric', 'imperial')),
    timezone TEXT DEFAULT 'UTC',
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Auto-create profile on user signup
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger AS $$
BEGIN
    INSERT INTO public.profiles (id, email)
    VALUES (new.id, new.email);
    RETURN new;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

CREATE OR REPLACE TRIGGER on_auth_user_created
    AFTER INSERT ON auth.users
    FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- ============================================
-- WEIGHT TRACKING
-- ============================================
CREATE TABLE IF NOT EXISTS weight_entries (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    weight_kg DECIMAL(5,2) NOT NULL,
    date DATE NOT NULL,
    source TEXT DEFAULT 'manual' CHECK (source IN ('manual', 'healthkit')),
    notes TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    UNIQUE(user_id, date)
);

CREATE INDEX idx_weight_entries_user_date ON weight_entries(user_id, date DESC);

CREATE TABLE IF NOT EXISTS weight_goals (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    target_weight_kg DECIMAL(5,2) NOT NULL,
    weekly_rate_kg DECIMAL(3,2) NOT NULL, -- Positive = gain, Negative = loss
    target_date DATE,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- ============================================
-- NUTRITION
-- ============================================
CREATE TABLE IF NOT EXISTS foods (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE, -- NULL for cached external foods
    source TEXT NOT NULL CHECK (source IN ('custom', 'usda', 'openfoodfacts')),
    external_id TEXT, -- FDC ID or barcode
    name TEXT NOT NULL,
    brand TEXT,
    serving_size DECIMAL(10,2) DEFAULT 100,
    serving_unit TEXT DEFAULT 'g',
    calories DECIMAL(10,2) DEFAULT 0,
    protein DECIMAL(10,2) DEFAULT 0,
    carbs DECIMAL(10,2) DEFAULT 0,
    fat DECIMAL(10,2) DEFAULT 0,
    fiber DECIMAL(10,2) DEFAULT 0,
    sugar DECIMAL(10,2),
    sodium DECIMAL(10,2),
    image_url TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_foods_user ON foods(user_id) WHERE user_id IS NOT NULL;
CREATE INDEX idx_foods_external ON foods(source, external_id) WHERE external_id IS NOT NULL;
CREATE INDEX idx_foods_name ON foods USING gin(to_tsvector('english', name));

CREATE TABLE IF NOT EXISTS food_entries (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    food_id UUID REFERENCES foods(id) ON DELETE SET NULL,
    date DATE NOT NULL,
    time TIME,
    food_name TEXT NOT NULL,
    food_brand TEXT,
    serving_size DECIMAL(10,2) NOT NULL,
    serving_unit TEXT NOT NULL,
    servings DECIMAL(5,2) DEFAULT 1,
    calories DECIMAL(10,2) NOT NULL,
    protein DECIMAL(10,2) NOT NULL,
    carbs DECIMAL(10,2) NOT NULL,
    fat DECIMAL(10,2) NOT NULL,
    fiber DECIMAL(10,2),
    source TEXT DEFAULT 'custom',
    external_id TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_food_entries_user_date ON food_entries(user_id, date);

CREATE TABLE IF NOT EXISTS nutrition_goals (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE UNIQUE,
    calories DECIMAL(10,2) DEFAULT 2000,
    protein DECIMAL(10,2) DEFAULT 150,
    carbs DECIMAL(10,2) DEFAULT 200,
    fat DECIMAL(10,2) DEFAULT 65,
    fiber DECIMAL(10,2) DEFAULT 30,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- ============================================
-- EXERCISES
-- ============================================
CREATE TABLE IF NOT EXISTS exercises (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE, -- NULL for default exercises
    name TEXT NOT NULL,
    muscle_group TEXT NOT NULL,
    equipment TEXT,
    description TEXT,
    instructions TEXT,
    is_compound BOOLEAN DEFAULT FALSE,
    is_custom BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_exercises_muscle_group ON exercises(muscle_group);
CREATE INDEX idx_exercises_user ON exercises(user_id) WHERE user_id IS NOT NULL;

-- ============================================
-- WORKOUTS
-- ============================================
CREATE TABLE IF NOT EXISTS workouts (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    name TEXT,
    template_id UUID,
    started_at TIMESTAMPTZ NOT NULL,
    ended_at TIMESTAMPTZ,
    duration_minutes INTEGER,
    notes TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_workouts_user_date ON workouts(user_id, started_at DESC);

CREATE TABLE IF NOT EXISTS workout_sets (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    workout_id UUID NOT NULL REFERENCES workouts(id) ON DELETE CASCADE,
    exercise_id UUID NOT NULL REFERENCES exercises(id),
    exercise_name TEXT NOT NULL,
    set_number INTEGER NOT NULL,
    reps INTEGER,
    weight_kg DECIMAL(6,2),
    duration_seconds INTEGER,
    rpe INTEGER CHECK (rpe >= 1 AND rpe <= 10),
    is_warmup BOOLEAN DEFAULT FALSE,
    is_pr BOOLEAN DEFAULT FALSE,
    notes TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_workout_sets_workout ON workout_sets(workout_id);
CREATE INDEX idx_workout_sets_exercise ON workout_sets(exercise_id);

-- ============================================
-- PERSONAL RECORDS
-- ============================================
CREATE TABLE IF NOT EXISTS personal_records (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    exercise_id UUID NOT NULL REFERENCES exercises(id) ON DELETE CASCADE,
    weight_kg DECIMAL(6,2) NOT NULL,
    reps INTEGER NOT NULL,
    date DATE NOT NULL,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    UNIQUE(user_id, exercise_id)
);

CREATE INDEX idx_personal_records_user ON personal_records(user_id);

-- ============================================
-- WORKOUT TEMPLATES
-- ============================================
CREATE TABLE IF NOT EXISTS workout_templates (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE, -- NULL for preset templates
    name TEXT NOT NULL,
    description TEXT,
    exercises JSONB DEFAULT '[]'::jsonb,
    is_preset BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_workout_templates_user ON workout_templates(user_id) WHERE user_id IS NOT NULL;

-- ============================================
-- GYM SPLITS
-- ============================================
CREATE TABLE IF NOT EXISTS gym_splits (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE, -- NULL for preset splits
    name TEXT NOT NULL,
    description TEXT,
    days JSONB DEFAULT '[]'::jsonb,
    is_active BOOLEAN DEFAULT FALSE,
    is_preset BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_gym_splits_user ON gym_splits(user_id) WHERE user_id IS NOT NULL;
CREATE INDEX idx_gym_splits_active ON gym_splits(user_id, is_active) WHERE is_active = TRUE;

-- ============================================
-- BODY MEASUREMENTS
-- ============================================
CREATE TABLE IF NOT EXISTS body_measurements (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    date DATE NOT NULL,
    chest_cm DECIMAL(5,2),
    waist_cm DECIMAL(5,2),
    hips_cm DECIMAL(5,2),
    bicep_left_cm DECIMAL(5,2),
    bicep_right_cm DECIMAL(5,2),
    thigh_left_cm DECIMAL(5,2),
    thigh_right_cm DECIMAL(5,2),
    calf_left_cm DECIMAL(5,2),
    calf_right_cm DECIMAL(5,2),
    neck_cm DECIMAL(5,2),
    shoulders_cm DECIMAL(5,2),
    body_fat_percent DECIMAL(4,1),
    notes TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    UNIQUE(user_id, date)
);

CREATE INDEX idx_body_measurements_user_date ON body_measurements(user_id, date DESC);

-- ============================================
-- ROW LEVEL SECURITY
-- ============================================

-- Enable RLS on all tables
ALTER TABLE profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE weight_entries ENABLE ROW LEVEL SECURITY;
ALTER TABLE weight_goals ENABLE ROW LEVEL SECURITY;
ALTER TABLE foods ENABLE ROW LEVEL SECURITY;
ALTER TABLE food_entries ENABLE ROW LEVEL SECURITY;
ALTER TABLE nutrition_goals ENABLE ROW LEVEL SECURITY;
ALTER TABLE exercises ENABLE ROW LEVEL SECURITY;
ALTER TABLE workouts ENABLE ROW LEVEL SECURITY;
ALTER TABLE workout_sets ENABLE ROW LEVEL SECURITY;
ALTER TABLE personal_records ENABLE ROW LEVEL SECURITY;
ALTER TABLE workout_templates ENABLE ROW LEVEL SECURITY;
ALTER TABLE gym_splits ENABLE ROW LEVEL SECURITY;
ALTER TABLE body_measurements ENABLE ROW LEVEL SECURITY;

-- Profiles: Users can only access their own profile
CREATE POLICY "Users can view own profile" ON profiles
    FOR SELECT USING (auth.uid() = id);
CREATE POLICY "Users can update own profile" ON profiles
    FOR UPDATE USING (auth.uid() = id);

-- Weight entries
CREATE POLICY "Users can manage own weight entries" ON weight_entries
    FOR ALL USING (auth.uid() = user_id);

-- Weight goals
CREATE POLICY "Users can manage own weight goals" ON weight_goals
    FOR ALL USING (auth.uid() = user_id);

-- Foods: Users can see their own + global cached foods
CREATE POLICY "Users can view accessible foods" ON foods
    FOR SELECT USING (user_id IS NULL OR auth.uid() = user_id);
CREATE POLICY "Users can manage own foods" ON foods
    FOR ALL USING (auth.uid() = user_id);

-- Food entries
CREATE POLICY "Users can manage own food entries" ON food_entries
    FOR ALL USING (auth.uid() = user_id);

-- Nutrition goals
CREATE POLICY "Users can manage own nutrition goals" ON nutrition_goals
    FOR ALL USING (auth.uid() = user_id);

-- Exercises: Users can see default + their own
CREATE POLICY "Users can view accessible exercises" ON exercises
    FOR SELECT USING (user_id IS NULL OR auth.uid() = user_id);
CREATE POLICY "Users can manage own exercises" ON exercises
    FOR ALL USING (auth.uid() = user_id);

-- Workouts
CREATE POLICY "Users can manage own workouts" ON workouts
    FOR ALL USING (auth.uid() = user_id);

-- Workout sets: Access through workout ownership
CREATE POLICY "Users can manage own workout sets" ON workout_sets
    FOR ALL USING (
        EXISTS (
            SELECT 1 FROM workouts
            WHERE workouts.id = workout_sets.workout_id
            AND workouts.user_id = auth.uid()
        )
    );

-- Personal records
CREATE POLICY "Users can manage own PRs" ON personal_records
    FOR ALL USING (auth.uid() = user_id);

-- Workout templates: Users can see presets + their own
CREATE POLICY "Users can view accessible templates" ON workout_templates
    FOR SELECT USING (is_preset = TRUE OR auth.uid() = user_id);
CREATE POLICY "Users can manage own templates" ON workout_templates
    FOR ALL USING (auth.uid() = user_id);

-- Gym splits: Users can see presets + their own
CREATE POLICY "Users can view accessible splits" ON gym_splits
    FOR SELECT USING (is_preset = TRUE OR auth.uid() = user_id);
CREATE POLICY "Users can manage own splits" ON gym_splits
    FOR ALL USING (auth.uid() = user_id);

-- Body measurements
CREATE POLICY "Users can manage own measurements" ON body_measurements
    FOR ALL USING (auth.uid() = user_id);

