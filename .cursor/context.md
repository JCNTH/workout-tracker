# FitTrack - Workout & Nutrition Tracker

## Project Overview
FitTrack is a comprehensive fitness tracking application with web (Next.js), mobile (SwiftUI), and backend (FastAPI) components. The app helps users track workouts, nutrition, body weight, and progress toward fitness goals.

---

## 📊 Database Schema (Supabase PostgreSQL)

### Core Tables

#### **profiles**
User profile information and preferences
- `id` (UUID, PK) - References auth.users
- `email` (string, nullable)
- `display_name` (string, nullable)
- `avatar_url` (string, nullable)
- `height_cm` (number, nullable)
- `birth_date` (date, nullable)
- `sex` (enum: 'male' | 'female' | 'other', nullable)
- `units` (enum: 'metric' | 'imperial', default: 'metric')
- `timezone` (string)
- `theme_preference` (enum: 'light' | 'dark' | 'system')
- `created_at`, `updated_at` (timestamps)

#### **weight_entries**
Daily body weight tracking
- `id` (UUID, PK)
- `user_id` (UUID, FK → profiles)
- `weight_kg` (number)
- `date` (date)
- `source` (enum: 'manual' | 'healthkit')
- `notes` (text, nullable)
- `created_at` (timestamp)

#### **weight_goals**
Target weight and weekly rate
- `id` (UUID, PK)
- `user_id` (UUID, FK → profiles)
- `target_weight_kg` (number)
- `weekly_rate_kg` (number) - e.g., -0.5 for weight loss
- `target_date` (date, nullable)
- `created_at`, `updated_at` (timestamps)

#### **body_measurements**
Circumference measurements and body composition
- `id` (UUID, PK)
- `user_id` (UUID, FK → profiles)
- `date` (date)
- `chest_cm`, `waist_cm`, `hips_cm` (numbers, nullable)
- `bicep_left_cm`, `bicep_right_cm` (numbers, nullable)
- `thigh_left_cm`, `thigh_right_cm` (numbers, nullable)
- `calf_left_cm`, `calf_right_cm` (numbers, nullable)
- `neck_cm`, `shoulders_cm` (numbers, nullable)
- `body_fat_percent` (number, nullable)
- `notes` (text, nullable)
- `created_at` (timestamp)

### Nutrition Tables

#### **foods**
Food database (custom, USDA, OpenFoodFacts)
- `id` (UUID, PK)
- `user_id` (UUID, FK → profiles, nullable for shared foods)
- `source` (enum: 'custom' | 'usda' | 'openfoodfacts')
- `external_id` (string, nullable) - ID from external API
- `name` (string)
- `brand` (string, nullable)
- `serving_size` (number)
- `serving_unit` (string) - e.g., "g", "cup", "tbsp"
- `calories` (number)
- `protein`, `carbs`, `fat` (numbers) - in grams
- `fiber` (number)
- `sugar`, `sodium` (numbers, nullable)
- `image_url` (string, nullable)
- `created_at`, `updated_at` (timestamps)

#### **food_entries**
Timeline-based food log
- `id` (UUID, PK)
- `user_id` (UUID, FK → profiles)
- `food_id` (UUID, FK → foods, nullable)
- `date` (date)
- `time` (time, nullable) - for timeline view
- `food_name` (string) - denormalized for performance
- `food_brand` (string, nullable)
- `serving_size`, `serving_unit` (number, string)
- `servings` (number, default: 1)
- `calories`, `protein`, `carbs`, `fat`, `fiber` (numbers)
- `source`, `external_id` (string, nullable)
- `created_at` (timestamp)

#### **nutrition_goals**
Daily macro targets
- `id` (UUID, PK)
- `user_id` (UUID, FK → profiles)
- `calories` (number)
- `protein`, `carbs`, `fat`, `fiber` (numbers) - in grams
- `created_at`, `updated_at` (timestamps)

### Workout Tables

#### **exercises**
Exercise library (preset + custom)
- `id` (UUID, PK)
- `user_id` (UUID, FK → profiles, nullable for presets)
- `name` (string)
- `muscle_group` (string) - e.g., "chest", "back", "legs"
- `equipment` (string, nullable) - e.g., "barbell", "dumbbell"
- `description` (text, nullable)
- `instructions` (text, nullable)
- `is_compound` (boolean) - multi-joint exercise
- `is_custom` (boolean) - user-created vs preset
- `created_at` (timestamp)

**Muscle Groups**: chest, back, shoulders, biceps, triceps, core, quads, hamstrings, glutes, calves, forearms, traps, cardio

#### **workouts**
Logged workout sessions
- `id` (UUID, PK)
- `user_id` (UUID, FK → profiles)
- `name` (string, nullable) - e.g., "Push Day", "Leg Day"
- `template_id` (UUID, FK → workout_templates, nullable)
- `started_at` (timestamp)
- `ended_at` (timestamp, nullable)
- `duration_minutes` (number, nullable) - calculated on finish
- `notes` (text, nullable)
- `created_at` (timestamp)

#### **workout_sets**
Individual sets within a workout
- `id` (UUID, PK)
- `workout_id` (UUID, FK → workouts)
- `exercise_id` (UUID, FK → exercises)
- `exercise_name` (string) - denormalized
- `set_number` (number) - 1, 2, 3, etc.
- `reps` (number, nullable)
- `weight_kg` (number, nullable)
- `duration_seconds` (number, nullable) - for cardio/timed exercises
- `rpe` (number, nullable) - Rate of Perceived Exertion (1-10)
- `is_warmup` (boolean, default: false)
- `is_pr` (boolean, default: false) - Personal Record
- `notes` (text, nullable)
- `created_at` (timestamp)

#### **personal_records**
Personal Records for each exercise
- `id` (UUID, PK)
- `user_id` (UUID, FK → profiles)
- `exercise_id` (UUID, FK → exercises)
- `weight_kg` (number)
- `reps` (number)
- `date` (date)
- `created_at`, `updated_at` (timestamps)

#### **ai_insights_cache**
Caches AI-generated weekly insights to reduce API calls and enable mobile access
- `id` (UUID, PK)
- `user_id` (UUID, FK → auth.users, UNIQUE) - One cached insight per user
- `insights_text` (text) - The generated AI insights
- `stats` (JSONB, nullable) - Stats snapshot when insights were generated
- `generated_at` (timestamp) - When insights were generated
- `expires_at` (timestamp) - When insights expire (default: +1 day)
- `created_at`, `updated_at` (timestamps)

**Note:** Mobile app fetches cached insights from this table directly via Supabase. Web app generates new insights via backend and caches them here. Insights auto-expire after 1 day.

#### **workout_templates**
Pre-defined workout templates
- `id` (UUID, PK)
- `user_id` (UUID, FK → profiles, nullable for presets)
- `name` (string) - e.g., "PPL Push Day"
- `description` (text, nullable)
- `exercises` (JSONB) - Array of exercise objects with targets
- `is_preset` (boolean) - system preset vs user-created
- `created_at`, `updated_at` (timestamps)

#### **gym_splits**
Weekly workout schedules with activation tracking
- `id` (UUID, PK)
- `user_id` (UUID, FK → profiles, nullable for presets)
- `name` (string) - e.g., "Push Pull Legs", "Upper Lower"
- `description` (text, nullable)
- `days` (JSONB) - Array of day objects:
```typescript
  {
    day: number,        // 0=Monday, 1=Tuesday, ..., 6=Sunday
    name: string,       // "Push", "Pull", "Legs", "Rest"
    exercises: string[],
    is_rest: boolean
  }[]
  ```
- `is_active` (boolean) - only one active split per user
- `is_preset` (boolean)
- `activated_at` (timestamp, nullable) - When this split was activated
- `deactivated_at` (timestamp, nullable) - When this split was deactivated
- `starting_weight_kg` (number, nullable) - User's weight when program started
- `ending_weight_kg` (number, nullable) - User's weight when program ended
- `created_at`, `updated_at` (timestamps)

**Popular Presets**: PPL (Push/Pull/Legs), Upper/Lower, Bro Split, Full Body, Arnold Split

#### **split_activation_history**
Tracks historical program activations for statistics
- `id` (UUID, PK)
- `split_id` (UUID, FK → gym_splits)
- `user_id` (UUID, FK → profiles)
- `activated_at` (timestamp) - When the split was activated
- `deactivated_at` (timestamp, nullable) - When the split was deactivated
- `starting_weight_kg` (number, nullable) - Body weight at activation
- `ending_weight_kg` (number, nullable) - Body weight at deactivation
- `created_at` (timestamp)

#### **workout_schedule_overrides**
Temporary day overrides (skip days, swap days)
- `id` (UUID, PK)
- `user_id` (UUID, FK → profiles)
- `split_id` (UUID, FK → gym_splits)
- `original_date` (date) - The date being modified
- `swapped_with_date` (date, nullable) - For swap operations
- `reason` (string) - 'skipped' | 'swapped'
- `created_at` (timestamp)

### Training Programs

#### **training_programs**
Goal-oriented training programs (e.g., 12-week bulk)
- `id` (UUID, PK)
- `user_id` (UUID, FK → profiles)
- `name` (string) - e.g., "Summer Cut 2024"
- `description` (text, nullable)
- `start_date` (date)
- `end_date` (date, nullable)
- `target_duration_weeks` (number)
- **Lift Goals:**
  - `goal_bench_kg`, `goal_squat_kg`, `goal_deadlift_kg`, `goal_ohp_kg` (numbers, nullable)
  - `custom_goals` (JSONB) - Array of custom exercise goals
- **Starting Stats:**
  - `starting_weight_kg`, `starting_body_fat` (numbers, nullable)
  - `starting_bench_kg`, `starting_squat_kg`, `starting_deadlift_kg`, `starting_ohp_kg` (numbers, nullable)
- `split_id` (UUID, FK → gym_splits, nullable)
- `calorie_target` (number, nullable)
- `step_target` (number, default: 8000)
- `status` (enum: 'active' | 'completed' | 'paused' | 'abandoned')
- `completed_at` (timestamp, nullable)
- `created_at`, `updated_at` (timestamps)

#### **progress_photos**
Visual progress tracking
- `id` (UUID, PK)
- `user_id` (UUID, FK → profiles)
- `program_id` (UUID, FK → training_programs, nullable)
- `photo_url` (string) - Supabase Storage URL
- `photo_type` (enum: 'front' | 'back' | 'side_left' | 'side_right' | 'flexing')
- `date` (date)
- `weight_kg` (number, nullable)
- `body_fat_percent` (number, nullable)
- `notes` (text, nullable)
- `created_at` (timestamp)

#### **program_weekly_summaries**
Automated weekly performance summaries
- `id` (UUID, PK)
- `program_id` (UUID, FK → training_programs)
- `user_id` (UUID, FK → profiles)
- `week_number` (number)
- `week_start_date`, `week_end_date` (dates)
- **Workout Metrics:**
  - `workouts_completed`, `workouts_planned` (numbers)
  - `total_volume_kg`, `total_sets`, `total_reps` (numbers)
  - `avg_workout_duration_min` (number, nullable)
  - `avg_rpe` (number, nullable)
  - `prs_hit` (number)
- **Nutrition Metrics:**
  - `avg_calories`, `avg_protein_g` (numbers, nullable)
  - `avg_steps` (number, nullable)
- **Body Metrics:**
  - `weight_at_week_start`, `weight_at_week_end` (numbers, nullable)
- `notes` (text, nullable)
- `created_at` (timestamp)

---

## 🚀 Current Features

### Web Application (Next.js 15 + React 19)

#### Authentication
- ✅ Email/Password sign-in with Supabase Auth
- ✅ Google OAuth integration
- ✅ "Remember me" functionality
- ✅ Protected routes with middleware
- ✅ Session management with auto-refresh

#### Dashboard
- ✅ **Today's Workout Card** - Prominent display of current day's workout from active split
  - Shows workout name, exercise count, and exercise badges
  - "Begin Workout" button for quick start
  - Rest day indicator
- ✅ **Week Overview Strip** - Visual 7-day calendar showing active split
  - Current day highlighted
  - Rest days marked
  - Quick navigation
- ✅ **Workout Streak** - Consecutive workout days with flame icon
- ✅ **Quick Actions** - Fast entry for weight and food logging
- ✅ **Weight & Macro Cards** - Current stats with trends

#### Workout Logging
- ✅ **Exercise-by-Exercise Flow** - Tab-based navigation
- ✅ **Auto-fill Previous Weights** - Pre-populates last session's weight
- ✅ **"Copy Last" Button** - One-click to copy previous set
- ✅ **+/- Adjusters** - Quick weight (±2.5kg) and reps (±1) buttons
- ✅ **Quick Reps Buttons** - Presets: 5, 8, 10, 12, 15
- ✅ **Warmup Toggle** - Mark sets as warmup
- ✅ **Rest Timer** - Auto-starts after working sets
- ✅ **Last Session Display** - Shows previous 5 sets for reference
- ✅ **Auto PR Detection** - Automatically saves personal records
- ✅ **Workout Timer** - Tracks total duration
- ✅ **Set History** - View and delete logged sets

#### Program Management
- ✅ **Active Program Display** - Shows current training program
- ✅ **Program Creation Wizard** - Set goals, duration, starting stats
- ✅ **Split Selection** - Choose workout split for program
- ✅ **Progress Tracking** - Weekly summaries, volume, PRs
- ✅ **Goal Progress** - Visual indicators for lift goals

#### Split Management
- ✅ **Active Split Indicator** - Shows current weekly schedule
- ✅ **Preset Templates** - PPL, Upper/Lower, Bro Split, Full Body
- ✅ **Custom Split Creator** - Day-by-day workout assignment
- ✅ **Exercise Assignment** - Assign exercises to each day
- ✅ **Rest Day Marking** - Toggle rest days
- ✅ **Split Activation** - Switch between saved splits

#### Progress Tracking
- ✅ **AI Insights Tab** - Weekly summary with AI coach recommendations
  - TDEE estimation
  - Weight change tracking (2-week)
  - Average calorie/protein intake
  - Workout frequency stats
  - Exercise summary with max weights
  - AI-powered coaching (when Anthropic API configured)
- ✅ **Weight Charts** - Trend visualization with moving average
- ✅ **Lift Progress Charts** - Exercise-specific strength gains
- ✅ **Personal Records List** - All-time bests for each exercise
- ✅ **Body Measurements** - Circumference tracking

#### Nutrition
- ✅ **Timeline Food Log** - Time-based entry display
- ✅ **Macro Tracking** - Calories, protein, carbs, fat, fiber
- ✅ **Food Database Search** - USDA + OpenFoodFacts integration
- ✅ **Quick Add** - Manual macro entry
- ✅ **Custom Foods** - User-created food entries
- ✅ **Serving Adjustments** - Flexible portion sizing
- ✅ **Daily Summary** - Progress toward macro goals

### Mobile Application (SwiftUI iOS)

#### Authentication
- ✅ **Google OAuth** - Primary sign-in option
- ✅ **Email/Password** - Fallback authentication
- ✅ **Session Persistence** - Stay logged in
- ✅ **Deep Link Handling** - OAuth callback via `fittrack://`

#### Today View
- ✅ **Week Overview Strip** - 7-day active split display
- ✅ **Current Day Highlighting** - Visual indicator
- ✅ **Workout Streak Badge** - Flame icon with count
- ✅ **Today's Workout Hero Card** - Prominent workout display
- ✅ **Quick Action Cards** - Weight and food logging shortcuts
- ✅ **Macro Progress** - Daily nutrition summary
- ✅ **Pull to Refresh** - Update data

#### Workout Logging
- ✅ **Swipeable Exercise Tabs** - Navigate between exercises
- ✅ **Copy Last Button** - One-tap previous set copy
- ✅ **+/- Weight Adjusters** - Increment ±2.5kg
- ✅ **+/- Reps Adjusters** - Increment ±1
- ✅ **Quick Reps Buttons** - 5, 8, 10, 12, 15 presets
- ✅ **Last Session Display** - Previous workout reference
- ✅ **Warmup Toggle** - Orange-highlighted warmup sets
- ✅ **Auto PR Detection** - Personal record checking
- ✅ **Workout Timer** - Live duration tracking
- ✅ **Progress Bar** - Visual completion indicator
- ✅ **Haptic Feedback** - Tactile confirmations

#### Progress Tab
- ✅ **AI Insights** - Weekly stats and recommendations
  - Current weight and change
  - Estimated TDEE
  - Average intake (calories, protein)
  - Workouts completed
  - Exercise summaries
  - AI coach insights (when API available)
- ✅ **Exercise Stats (Lifts)** - Detailed per-exercise analytics
  - Exercise selector with set counts
  - Time range picker (1M, 3M, 6M, 1Y, All)
  - Weight progress chart with trend line
  - Volume progress bar chart
  - Stats: Best weight, sessions, total sets, avg reps, progress %, e1RM
  - Personal records with estimated 1RM
  - Recent sessions with set details
  - Top exercises overview
- ✅ **Program Stats** - Program-specific analytics
  - Program selector (historical activations)
  - Program overview: start/end weight, change, workouts, volume, PRs
  - Body weight chart during program period
  - Exercise progression per program
  - Workout completion percentage
  - Weekly volume chart
- ✅ **Lift Progress Charts** - Per-exercise strength trends
- ✅ **Weight Charts** - Body weight visualization (30/90/365 days)
- ✅ **Personal Records** - Trophy-marked PRs with dates

#### History Tab
- ✅ **Workout History** - List of past workouts
- ✅ **Stats Summary** - Weekly/monthly workout counts, total volume, PRs
- ✅ **Workout Detail View** - Per-workout breakdown
  - Exercise-by-exercise set details
  - Weight × reps for each set
  - Total volume per exercise
  - Duration and date info

#### Split/Program Management
- ✅ **Active Split Display** - Current week schedule
- ✅ **Preset Templates** - Copy preset splits
- ✅ **Custom Split Creator** - Build weekly schedules
- ✅ **Day Assignment** - Exercise configuration per day
- ✅ **Split Activation** - Switch active programs
- ✅ **Edit Split** - Modify existing splits
- ✅ **Skip Day** - Skip today's workout (one-time override)
- ✅ **Swap Days** - Swap workout days in current week

---

## 🏗️ Architecture

### Frontend (Web)
- **Framework**: Next.js 15 (App Router)
- **UI Library**: React 19
- **Language**: TypeScript
- **Styling**: Tailwind CSS v4
- **Component Library**: shadcn/ui (Radix UI)
- **State Management**: 
  - React Context (Auth)
  - Zustand (UI state like sidebar collapse)
  - **TanStack Query (Server State)** - Caching, background refetching, optimistic updates
- **Data Fetching**: 
  - Custom hooks layer (`/hooks/*`) wrapping TanStack Query
  - API calls via `/lib/api-client.ts` to FastAPI backend
  - **No direct Supabase writes from frontend** - All mutations go through backend
- **Authentication**: Supabase Auth (client-side) - Login/logout only
- **Theme**: next-themes (light/dark mode)

### Custom Hooks Layer (`/web/hooks/`)
The frontend uses a comprehensive hooks layer for data management:
- `useSplits.ts` - Gym split CRUD, activation, preset copying
- `useWorkouts.ts` - Workout sessions, set logging, ending workouts
- `useWeight.ts` - Weight entries, trends, goals
- `useNutrition.ts` - Food diary, daily summaries, nutrition goals
- `useExercises.ts` - Exercise library management
- `useProgress.ts` - Analytics, PRs, weekly insights, volume tracking

Each hook provides:
- `useQuery` hooks for data fetching with caching
- `useMutation` hooks for data mutations with cache invalidation
- TypeScript types for all data structures
- Query keys for cache management

### Frontend (Mobile)
- **Framework**: SwiftUI (iOS 17+)
- **Language**: Swift
- **Architecture**: MVVM (Model-View-ViewModel)
- **Networking**: Supabase Swift SDK
- **State**: @StateObject, @Published, @ObservedObject
- **Navigation**: NavigationStack
- **Authentication**: Supabase Auth + OAuth
- **Deep Linking**: Custom URL scheme (`fittrack://`)

### Backend
- **Framework**: FastAPI (Python)
- **Database**: Supabase (PostgreSQL)
- **ORM**: Supabase Python SDK (direct queries)
- **Authentication**: JWT token validation
- **AI**: Anthropic Claude API (for insights)
- **External APIs**:
  - USDA FoodData Central
  - OpenFoodFacts
- **File Storage**: Supabase Storage (progress photos)

### Database
- **Platform**: Supabase (hosted PostgreSQL)
- **RLS**: Row Level Security enabled on all tables
- **Policies**: User-based data isolation
- **Migrations**: SQL migration files in `supabase/migrations/`
- **Indexes**: Optimized for common queries

---

## 🎨 Design System

### Color Palette
```css
/* Light Mode */
--background: 0 0% 98%;        /* #FAFAFA */
--foreground: 0 0% 3.9%;       /* #0A0A0A */
--primary: 217 91% 60%;        /* #3B82F6 - Blue 500 */
--primary-light: 217 91% 95%;  /* #EFF6FF - Blue 50 */

/* Dark Mode */
--background: 0 0% 7%;         /* Deep neutral */
--foreground: 0 0% 98%;        /* Soft white */
--primary: 217 91% 65%;        /* Blue-400 for better contrast */

/* Semantic Colors */
--success: 142 76% 36%;        /* Green */
--warning: 38 92% 50%;         /* Amber */
--destructive: 0 70% 50%;      /* Red */
--info: 200 75% 55%;           /* Blue */

/* Muscle Group Colors */
--chest: 0 84% 60%;            /* Red */
--back: 217 91% 55%;           /* Blue */
--shoulders: 38 92% 50%;       /* Amber */
--biceps: 330 81% 60%;         /* Pink */
--triceps: 262 83% 60%;        /* Purple */
--core: 199 89% 50%;           /* Cyan */
--quads: 142 71% 45%;          /* Green */
--hamstrings: 172 66% 50%;     /* Teal */
--glutes: 25 95% 53%;          /* Orange */
--calves: 280 65% 60%;         /* Magenta */
```

### Typography
- **Font**: Geist Sans (Next.js), SF Pro (iOS)
- **Base Size**: 14px (web), 17px (iOS)
- **Weights**: Regular (400), Medium (500), Semibold (600), Bold (700)
- **Hierarchy**:
  - H1: 2.25rem (36px), font-bold
  - H2: 1.875rem (30px), font-semibold
  - H3: 1.5rem (24px), font-semibold
  - Body: 0.875rem (14px), font-normal
  - Caption: 0.75rem (12px), text-muted-foreground

### Components
- **Cards**: `rounded-md border bg-white` (light), `bg-card` (dark)
- **Buttons**: `h-9 px-4`, subtle hover states, no heavy shadows
- **Inputs**: `h-9`, `border-input`
- **Icons**: `size-4` (16px), `stroke-[1.75]`
- **Radius**: `--radius: 0.625rem` (10px)
- **Transitions**: `transition-colors` (not `transition-all`)

---

## 🔌 API Endpoints

### Authentication
- `POST /api/auth/login` - Email/password sign-in
- `POST /api/auth/signup` - Create account
- `POST /api/auth/google` - Google OAuth callback
- `POST /api/auth/logout` - Sign out

### Workouts
- `GET /api/workouts` - List user's workouts
- `POST /api/workouts/create` - Start new workout
- `POST /api/workouts/{id}/finish` - Complete workout
- `POST /api/workouts/sets` - Log a set
- `DELETE /api/workouts/sets/{id}` - Remove a set
- `GET /api/workouts/{id}/history/{exercise}` - Exercise history

### Programs
- `GET /api/programs` - List training programs
- `POST /api/programs/create` - Create program
- `GET /api/programs/{id}` - Program details
- `PUT /api/programs/{id}` - Update program
- `GET /api/programs/{id}/summary` - Weekly summaries

### Splits
- `GET /api/splits` - List gym splits
- `POST /api/splits/create` - Create split
- `GET /api/splits/presets` - Preset templates
- `PUT /api/splits/{id}/activate` - Set active split
- `DELETE /api/splits/{id}` - Delete split

### Weight
- `GET /api/weight` - Weight history
- `POST /api/weight/log` - Log weight entry
- `GET /api/weight/goals` - Weight goals
- `POST /api/weight/goals` - Set weight goal

### Nutrition
- `GET /api/food/search` - Search food database
- `POST /api/food/log` - Log food entry
- `GET /api/food/diary` - Daily food log
- `DELETE /api/food/{id}` - Remove entry
- `GET /api/nutrition/goals` - Macro targets
- `POST /api/nutrition/goals` - Set targets

### Progress
- `GET /api/progress/prs` - Personal records
- `GET /api/progress/charts` - Chart data
- `POST /api/progress/photos` - Upload photo
- `GET /api/progress/measurements` - Body measurements

### Analytics
- `GET /api/analytics/weekly-insights` - AI-powered weekly summary
- `GET /api/analytics/volume` - Training volume stats
- `GET /api/analytics/trends` - Progress trends

### Coach (AI)
- `GET /api/coach/weekly-insights` - Claude-powered insights
  - Returns: stats, exercise summaries, AI recommendations
  - Requires: ANTHROPIC_API_KEY env variable

---

## 📝 Development Guidelines

### Code Patterns

#### Frontend Data Fetching (TanStack Query Hooks)
```typescript
// Use custom hooks for all data operations
import { useSplits, useActivateSplit } from '@/hooks/splits/useSplits';

function MyComponent() {
  // Query hook - automatically handles caching, loading, error states
  const { data: splits, isLoading, error } = useSplits();
  
  // Mutation hook - for data changes
  const activateMutation = useActivateSplit();
  
  const handleActivate = async (splitId: string) => {
    await activateMutation.mutateAsync(splitId);
    // Cache is automatically invalidated
  };
  
  return (/* ... */);
}
```

#### Frontend API Client
```typescript
// lib/api-client.ts - Low-level API calls (used by hooks)
import { api } from '@/lib/api-client';

// Automatically includes auth token
const splits = await api.get<Split[]>('/api/splits');
const newSplit = await api.post<Split>('/api/splits/create', data);
```

#### Backend Route Pattern
```python
@router.post("/endpoint")
async def handler(
    user_id: str = Depends(get_user_id_from_token),
    data: RequestModel
) -> ResponseModel:
    """Docstring."""
    # Implementation
```

#### Mobile API Pattern
```swift
func fetchData() async throws -> Model {
    let response: Model = try await supabase
        .from("table")
        .select()
        .eq("user_id", value: userId)
        .execute()
        .value
    return response
}
```

### Testing
- Backend: pytest with async support
- Frontend: Jest + React Testing Library
- Mobile: XCTest (planned)

### Environment Variables

**Backend** (`.env`):
```bash
SUPABASE_URL=https://your-project.supabase.co
SUPABASE_KEY=your-service-role-key
ANTHROPIC_API_KEY=your-api-key  # Optional, for AI features
API_HOST=0.0.0.0
API_PORT=8000
```

**Web** (`.env.local`):
```bash
NEXT_PUBLIC_SUPABASE_URL=https://your-project.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=your-anon-key
NEXT_PUBLIC_API_BASE_URL=http://localhost:8000
```

**Mobile** (`SupabaseClient.swift`):
```swift
let supabase = SupabaseClient(
    supabaseURL: URL(string: "https://your-project.supabase.co")!,
    supabaseKey: "your-anon-key"
)
```

---

## 🚦 Current Status

### Completed Features
- ✅ Authentication (email, Google OAuth)
- ✅ Dashboard with today's workout
- ✅ Workout logging with history
- ✅ Progressive overload tracking
- ✅ Personal records (PRs)
- ✅ Gym split management
- ✅ Training program creation
- ✅ Weight tracking
- ✅ Nutrition logging (food database, macros)
- ✅ Progress charts
- ✅ AI-powered insights (Claude)
- ✅ Mobile app with feature parity
- ✅ Dark mode
- ✅ Responsive design
- ✅ **TanStack Query integration** - Proper caching & state management
- ✅ **Custom hooks layer** - Clean separation of data fetching concerns
- ✅ **Backend-first architecture** - All mutations through FastAPI

### In Progress
- 🔄 Body measurements UI
- 🔄 Progress photos upload
- 🔄 Workout templates
- 🔄 Recipe builder

### Planned
- ⏳ Apple Health integration (iOS)
- ⏳ Export data (CSV, PDF reports)
- ⏳ Social features (share workouts)
- ⏳ Workout reminders/notifications
- ⏳ Progressive overload suggestions
- ⏳ Deload week recommendations

---

## 📚 Key Files to Check

### Database Schema
- `types/database.generated.ts` - TypeScript types from Supabase
- `supabase/migrations/` - Database migration files

### Backend
- `backend/main.py` - FastAPI app entry
- `backend/routers/` - API route handlers
- `backend/services/` - Business logic
- `backend/utils/auth.py` - JWT validation

### Web Frontend
- `web/app/(dashboard)/` - Protected dashboard routes
- `web/components/` - React components
- `web/lib/supabase/` - Supabase client setup (auth-only singleton)
- `web/lib/api-client.ts` - API client for backend calls
- `web/hooks/` - **TanStack Query hooks layer**
  - `splits/useSplits.ts` - Gym split operations
  - `workouts/useWorkouts.ts` - Workout operations
  - `weight/useWeight.ts` - Weight tracking
  - `nutrition/useNutrition.ts` - Food diary operations
  - `exercises/useExercises.ts` - Exercise library
  - `progress/useProgress.ts` - Analytics & insights
- `web/app/globals.css` - Design system styles

### Mobile
- `mobile/FitTrack/Views/` - SwiftUI views
  - `Stats/ExerciseStatsView.swift` - Detailed exercise analytics
  - `Stats/ProgramStatsView.swift` - Program-specific statistics
  - `History/HistoryView.swift` - Workout history tab
- `mobile/FitTrack/ViewModels/` - View models
- `mobile/FitTrack/Services/` - API services
- `mobile/FitTrack/Models/Models.swift` - Data models
- `mobile/FitTrack.xcodeproj/project.pbxproj` - **Xcode project configuration**

⚠️ **IMPORTANT**: When creating new Swift files, you MUST add them to `project.pbxproj`:
1. Add file reference in `PBXFileReference` section
2. Add build file in `PBXBuildFile` section
3. Add to appropriate group in `PBXGroup` section
4. Add to `PBXSourcesBuildPhase` section

Without this, Xcode will show "Cannot find X in scope" errors even if the file exists.

---

## 🔒 Security

- **RLS**: All tables have Row Level Security policies
- **JWT**: Backend validates Supabase JWT on every request
- **API Keys**: Never exposed in frontend code
- **CORS**: Configured for production origins
- **OAuth**: Secure Google OAuth flow with Supabase

---

## 📖 Additional Resources

- [Supabase Docs](https://supabase.com/docs)
- [Next.js 15 Docs](https://nextjs.org/docs)
- [FastAPI Docs](https://fastapi.tiangolo.com)
- [SwiftUI Docs](https://developer.apple.com/documentation/swiftui)
- [shadcn/ui](https://ui.shadcn.com)
- [Tailwind CSS](https://tailwindcss.com/docs)

---

**Last Updated**: January 4, 2025

### Recent Architecture Changes (Jan 2025)
1. **TanStack Query Integration**: Added React Query for server state management
2. **Custom Hooks Layer**: Created `/web/hooks/` with type-safe hooks for all API operations
3. **Singleton Supabase Client**: Fixed multiple client instances warning with browser-side singleton
4. **Backend-First Data Flow**: Refactored pages to use hooks → API client → FastAPI backend
5. **Cache Invalidation**: Automatic cache updates on mutations via query client
6. **RLS Security Fix**: Added WITH CHECK clause to gym_splits INSERT policy
7. **Program Activation Tracking**: gym_splits now tracks activated_at, starting_weight_kg, etc.
8. **Split Activation History**: New table to track historical program activations
9. **Exercise Stats View**: Detailed per-exercise analytics (web + mobile)
10. **Program Stats View**: Program-specific statistics with charts (web + mobile)
11. **History Tab**: Workout history with detailed breakdowns (mobile)
12. **Split Flexibility**: Skip days, swap days, edit splits functionality
13. **Xcode Project Management**: Swift files must be added to project.pbxproj
