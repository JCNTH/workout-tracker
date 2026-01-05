'use client';

import { useState } from 'react';
import { useAuth } from '@/lib/auth-context';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import { 
  Scale, 
  Dumbbell, 
  Moon, 
  Play, 
  Utensils, 
  TrendingUp, 
  ChevronRight,
  Loader2,
  Clock,
  ArrowUp,
  ArrowDown,
  Camera,
  CalendarCheck,
  Bell,
  Check
} from 'lucide-react';
import Link from 'next/link';
import { cn } from '@/lib/utils';

// Import hooks
import { useActiveSplit, type SplitDay } from '@/hooks/splits/useSplits';
import { useWeightTrend, useLogWeight } from '@/hooks/weight/useWeight';
import { useTodayNutrition, useNutritionGoals, useLogFood } from '@/hooks/nutrition/useNutrition';
import { useWorkoutAnalytics } from '@/hooks/progress/useProgress';
import { useInProgressWorkout } from '@/hooks/workouts/useWorkouts';
import { 
  useLatestProgressPhoto, 
  isMonthlyPhotoDue, 
  getDaysUntilPhotoDue 
} from '@/hooks/progress/useProgressPhotos';

export default function DashboardPage() {
  const { user } = useAuth();
  
  // Weight dialog state
  const [weightDialogOpen, setWeightDialogOpen] = useState(false);
  const [newWeight, setNewWeight] = useState('');
  
  // Macro dialog state
  const [macroDialogOpen, setMacroDialogOpen] = useState(false);
  const [quickCalories, setQuickCalories] = useState('');
  const [quickProtein, setQuickProtein] = useState('');
  const [quickCarbs, setQuickCarbs] = useState('');
  const [quickFat, setQuickFat] = useState('');
  
  // Fetch data using hooks
  const { data: activeSplit, isLoading: loadingSplit } = useActiveSplit();
  const { data: weightTrend, isLoading: loadingWeight } = useWeightTrend(7);
  const { data: todayNutrition, isLoading: loadingNutrition } = useTodayNutrition();
  const { data: nutritionGoals } = useNutritionGoals();
  const { data: workoutStats } = useWorkoutAnalytics(30);
  const { data: inProgressWorkout } = useInProgressWorkout();
  
  // Progress photos
  const { data: latestPhoto } = useLatestProgressPhoto();
  const photoDue = isMonthlyPhotoDue(latestPhoto);
  const daysUntilPhotoDue = getDaysUntilPhotoDue(latestPhoto);
  
  // Mutations
  const logWeightMutation = useLogWeight();
  const logFoodMutation = useLogFood();
  
  // Calculate today's workout from active split
  const getTodayInfo = () => {
    if (!activeSplit?.days) return { todayWorkout: null, todayDayIndex: 0 };
    
    const days = activeSplit.days as SplitDay[];
    const jsDay = new Date().getDay();
    const splitDay = jsDay === 0 ? 6 : jsDay - 1;
    const todayWorkout = days.find(d => d.day === splitDay) || null;
    
    return { todayWorkout, todayDayIndex: splitDay };
  };
  
  const { todayWorkout, todayDayIndex } = getTodayInfo();
  
  // Derived values
  const currentWeight = weightTrend?.current_weight || null;
  const weightChange = weightTrend?.weight_change_7d || null;
  const currentStreak = workoutStats?.streak_days || 0;
  
  // Check if weight was logged today
  const today = new Date().toISOString().split('T')[0];
  const weightLoggedToday = weightTrend?.entries?.some(e => e.date === today) || false;
  
  const todayCalories = todayNutrition?.total_calories || 0;
  const todayProtein = todayNutrition?.total_protein || 0;
  const todayCarbs = todayNutrition?.total_carbs || 0;
  const todayFat = todayNutrition?.total_fat || 0;
  
  const calorieGoal = nutritionGoals?.calories || 2650;
  const proteinGoal = nutritionGoals?.protein || 180;
  const caloriePercent = Math.min((todayCalories / calorieGoal) * 100, 100);
  const proteinPercent = Math.min((todayProtein / proteinGoal) * 100, 100);

  const handleLogWeight = async () => {
    if (!user || !newWeight) return;
    
    const today = new Date().toISOString().split('T')[0];
    
    await logWeightMutation.mutateAsync({
      weight_kg: parseFloat(newWeight),
      date: today,
      source: 'manual'
    });
    
    setNewWeight('');
    setWeightDialogOpen(false);
  };

  const handleLogMacros = async () => {
    if (!user) return;
    
    const today = new Date().toISOString().split('T')[0];
    const time = new Date().toTimeString().split(' ')[0];
    
    await logFoodMutation.mutateAsync({
      date: today,
      time: time,
      food_name: 'Quick Add',
      serving_size: 1,
      serving_unit: 'serving',
      servings: 1,
      calories: parseFloat(quickCalories) || 0,
      protein: parseFloat(quickProtein) || 0,
      carbs: parseFloat(quickCarbs) || 0,
      fat: parseFloat(quickFat) || 0,
      source: 'custom'
    });
    
    setQuickCalories('');
    setQuickProtein('');
    setQuickCarbs('');
    setQuickFat('');
    setMacroDialogOpen(false);
  };

  const DAY_NAMES = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];

  if (!user) {
    return (
      <div className="flex items-center justify-center h-[50vh]">
        <Loader2 className="size-8 animate-spin text-muted-foreground" />
      </div>
    );
  }

  return (
    <div className="space-y-6 pb-8">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-semibold">
            {new Date().toLocaleDateString('en-US', { weekday: 'long' })}
          </h1>
          <p className="text-sm text-muted-foreground">
            {new Date().toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' })}
          </p>
        </div>
        {currentStreak > 0 && (
          <div className="text-sm text-muted-foreground">
            {currentStreak} day streak
          </div>
        )}
      </div>

      {/* Today's Workout - Clean Card */}
      {loadingSplit ? (
        <Skeleton className="h-36 rounded-lg" />
      ) : todayWorkout?.is_rest ? (
        <Card className="border bg-white">
          <CardContent className="py-8 flex flex-col items-center text-center">
            <Moon className="size-6 text-muted-foreground mb-3" />
            <h2 className="font-medium mb-1">Rest Day</h2>
            <p className="text-sm text-muted-foreground mb-4">
              Recovery is part of the process
            </p>
            <Link href="/workout">
              <Button variant="outline" size="sm">
                Train anyway
              </Button>
            </Link>
          </CardContent>
        </Card>
      ) : todayWorkout ? (
        <div className="card-hero rounded-lg p-5">
          <div className="flex items-center justify-between">
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2 mb-1">
                <span className="text-white/60 text-xs uppercase tracking-wider">
                  Today
                </span>
                {inProgressWorkout && (
                  <span className="text-xs text-white/80">• In Progress</span>
                )}
              </div>
              <h2 className="text-xl font-semibold mb-2 truncate">
                {inProgressWorkout ? inProgressWorkout.name : todayWorkout.name}
              </h2>
              <div className="text-white/60 text-sm">
                {todayWorkout.exercises?.length || 0} exercises
                {inProgressWorkout && ` • ${inProgressWorkout.sets?.length || 0} sets done`}
              </div>
            </div>
            
            <Link href={inProgressWorkout ? `/workout?resume=${inProgressWorkout.id}` : "/workout"}>
              <Button 
                size="lg" 
                className="gap-2 h-11 px-5 font-medium bg-white text-neutral-900 hover:bg-neutral-100"
              >
                <Play className="size-4" />
                {inProgressWorkout ? "Resume" : "Start"}
              </Button>
            </Link>
          </div>
        </div>
      ) : (
        <Card className="border">
          <CardContent className="py-8 flex flex-col items-center text-center">
            <Dumbbell className="size-6 text-muted-foreground mb-3" />
            <h2 className="font-medium mb-1">No Workout Scheduled</h2>
            <p className="text-sm text-muted-foreground mb-4">
              Set up your program to get started
            </p>
            <Link href="/program">
              <Button size="sm">Set Up Program</Button>
            </Link>
          </CardContent>
        </Card>
      )}

      {/* Week Strip */}
      {activeSplit && (
        <div className="flex items-center gap-1">
          {[0, 1, 2, 3, 4, 5, 6].map(splitDayNum => {
            const dayData = (activeSplit.days as SplitDay[])?.find(d => d.day === splitDayNum);
            const isToday = splitDayNum === todayDayIndex;
            
            return (
              <div
                key={splitDayNum}
                className={cn(
                  "flex-1 text-center py-2 rounded transition-colors",
                  isToday ? "bg-primary text-white" : "hover:bg-muted/50"
                )}
              >
                <div className={cn(
                  "text-[10px] font-medium",
                  isToday ? "text-white" : "text-muted-foreground"
                )}>
                  {DAY_NAMES[splitDayNum]}
                </div>
              </div>
            );
          })}
          <Link href="/program" className="ml-1">
            <ChevronRight className="size-4 text-muted-foreground" />
          </Link>
        </div>
      )}

      {/* Quick Actions - Minimal */}
      <div className="grid grid-cols-4 gap-3">
        <button 
          onClick={() => setWeightDialogOpen(true)}
          className="flex flex-col items-center gap-1.5 p-3 rounded-lg border bg-white hover:bg-muted/50 transition-colors"
        >
          <Scale className="size-5 text-muted-foreground" />
          <span className="text-xs font-medium">Weight</span>
          <span className="text-[10px] text-muted-foreground">
            {loadingWeight ? '...' : currentWeight ? `${currentWeight.toFixed(1)}` : 'Log'}
          </span>
        </button>

        <button 
          onClick={() => setMacroDialogOpen(true)}
          className="flex flex-col items-center gap-1.5 p-3 rounded-lg border bg-white hover:bg-muted/50 transition-colors"
        >
          <Utensils className="size-5 text-muted-foreground" />
          <span className="text-xs font-medium">Food</span>
          <span className="text-[10px] text-muted-foreground">
            {loadingNutrition ? '...' : `${Math.round(todayCalories)}`}
          </span>
        </button>

        <Link href="/history" className="block">
          <button className="w-full flex flex-col items-center gap-1.5 p-3 rounded-lg border bg-white hover:bg-muted/50 transition-colors">
            <Clock className="size-5 text-muted-foreground" />
            <span className="text-xs font-medium">History</span>
            <span className="text-[10px] text-muted-foreground">View</span>
          </button>
        </Link>

        <Link href="/progress" className="block">
          <button className="w-full flex flex-col items-center gap-1.5 p-3 rounded-lg border bg-white hover:bg-muted/50 transition-colors">
            <TrendingUp className="size-5 text-muted-foreground" />
            <span className="text-xs font-medium">Progress</span>
            <span className="text-[10px] text-muted-foreground">Stats</span>
          </button>
        </Link>
      </div>

      {/* Stats Row - Minimal */}
      <div className="grid grid-cols-2 gap-3">
        {/* Calories Card */}
        <Card className="border">
          <CardContent className="p-4">
            <div className="text-xs text-muted-foreground mb-2">Calories</div>
            {loadingNutrition ? (
              <Skeleton className="h-6 w-16" />
            ) : (
              <>
                <div className="flex items-baseline gap-1 mb-2">
                  <span className="text-2xl font-semibold">{Math.round(todayCalories)}</span>
                  <span className="text-sm text-muted-foreground">/ {calorieGoal}</span>
                </div>
                <div className="h-1.5 bg-muted rounded-full overflow-hidden">
                  <div 
                    className="h-full bg-primary rounded-full"
                    style={{ width: `${caloriePercent}%` }}
                  />
                </div>
              </>
            )}
          </CardContent>
        </Card>

        {/* Protein Card */}
        <Card className="border">
          <CardContent className="p-4">
            <div className="text-xs text-muted-foreground mb-2">Protein</div>
            {loadingNutrition ? (
              <Skeleton className="h-6 w-16" />
            ) : (
              <>
                <div className="flex items-baseline gap-1 mb-2">
                  <span className="text-2xl font-semibold">{Math.round(todayProtein)}g</span>
                  <span className="text-sm text-muted-foreground">/ {proteinGoal}g</span>
                </div>
                <div className="h-1.5 bg-muted rounded-full overflow-hidden">
                  <div 
                    className="h-full bg-primary rounded-full"
                    style={{ width: `${proteinPercent}%` }}
                  />
                </div>
              </>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Weight + Macros Row */}
      <div className="grid grid-cols-4 gap-3">
        <Card className="border col-span-2">
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <div>
                <div className="text-xs text-muted-foreground mb-1">Weight</div>
                {loadingWeight ? (
                  <Skeleton className="h-6 w-16" />
                ) : (
                  <div className="flex items-baseline gap-1">
                    <span className="text-2xl font-semibold">
                      {currentWeight ? currentWeight.toFixed(1) : '--'}
                    </span>
                    <span className="text-sm text-muted-foreground">kg</span>
                  </div>
                )}
              </div>
              {weightChange !== null && weightChange !== 0 && (
                <div className="flex items-center gap-1 text-sm text-muted-foreground">
                  {weightChange < 0 ? (
                    <ArrowDown className="size-3" />
                  ) : (
                    <ArrowUp className="size-3" />
                  )}
                  <span>{Math.abs(weightChange).toFixed(1)}</span>
                </div>
              )}
            </div>
          </CardContent>
        </Card>

        <div className="p-3 rounded-lg border bg-white text-center">
          <span className="text-[10px] text-muted-foreground">Carbs</span>
          <p className="text-base font-medium">{loadingNutrition ? '-' : `${Math.round(todayCarbs)}g`}</p>
        </div>
        <div className="p-3 rounded-lg border bg-white text-center">
          <span className="text-[10px] text-muted-foreground">Fat</span>
          <p className="text-base font-medium">{loadingNutrition ? '-' : `${Math.round(todayFat)}g`}</p>
        </div>
      </div>

      {/* Daily Tracking Reminders */}
      <Card className="border">
        <CardHeader className="pb-2 pt-4 px-4">
          <div className="flex items-center gap-2">
            <Bell className="size-4 text-muted-foreground" />
            <CardTitle className="text-sm font-medium">Daily Tracking</CardTitle>
          </div>
        </CardHeader>
        <CardContent className="px-4 pb-4">
          <div className="space-y-2">
            {/* Weight tracking reminder */}
            <Dialog open={weightDialogOpen} onOpenChange={setWeightDialogOpen}>
              <DialogTrigger asChild>
                <button className={cn(
                  "w-full flex items-center gap-3 p-2.5 rounded-lg border transition-colors text-left",
                  !weightLoggedToday 
                    ? "bg-amber-50 border-amber-200 hover:bg-amber-100" 
                    : "bg-muted/30 hover:bg-muted/50"
                )}>
                  <div className={cn(
                    "size-8 rounded-full flex items-center justify-center",
                    !weightLoggedToday ? "bg-amber-100" : "bg-green-100"
                  )}>
                    {weightLoggedToday ? (
                      <Check className="size-4 text-green-600" />
                    ) : (
                      <Scale className="size-4 text-amber-600" />
                    )}
                  </div>
                  <div className="flex-1">
                    <p className="text-sm font-medium">
                      {weightLoggedToday ? "Weight logged" : "Log weight"}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      {weightLoggedToday 
                        ? `${currentWeight?.toFixed(1)} kg today`
                        : "Track daily for best results"
                      }
                    </p>
                  </div>
                  {!weightLoggedToday && (
                    <Badge variant="secondary" className="bg-amber-100 text-amber-700 border-0">
                      Due
                    </Badge>
                  )}
                </button>
              </DialogTrigger>
              <DialogContent>
                <DialogHeader>
                  <DialogTitle>Log Weight</DialogTitle>
                </DialogHeader>
                <div className="space-y-4 py-4">
                  <div className="space-y-2">
                    <Label>Weight (kg)</Label>
                    <Input
                      type="number"
                      step="0.1"
                      placeholder={currentWeight ? currentWeight.toFixed(1) : "75.0"}
                      value={newWeight}
                      onChange={(e) => setNewWeight(e.target.value)}
                      autoFocus
                    />
                  </div>
                  <Button 
                    onClick={handleLogWeight} 
                    className="w-full"
                    disabled={logWeightMutation.isPending}
                  >
                    {logWeightMutation.isPending && <Loader2 className="size-4 animate-spin mr-2" />}
                    Save
                  </Button>
                </div>
              </DialogContent>
            </Dialog>

            {/* Nutrition tracking reminder */}
            <Dialog open={macroDialogOpen} onOpenChange={setMacroDialogOpen}>
              <DialogTrigger asChild>
                <button className={cn(
                  "w-full flex items-center gap-3 p-2.5 rounded-lg border transition-colors text-left",
                  todayCalories === 0 
                    ? "bg-amber-50 border-amber-200 hover:bg-amber-100" 
                    : "bg-muted/30 hover:bg-muted/50"
                )}>
                  <div className={cn(
                    "size-8 rounded-full flex items-center justify-center",
                    todayCalories === 0 ? "bg-amber-100" : "bg-green-100"
                  )}>
                    {todayCalories > 0 ? (
                      <Check className="size-4 text-green-600" />
                    ) : (
                      <Utensils className="size-4 text-amber-600" />
                    )}
                  </div>
                  <div className="flex-1">
                    <p className="text-sm font-medium">
                      {todayCalories > 0 ? "Nutrition logged" : "Log food"}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      {todayCalories > 0 
                        ? `${Math.round(todayCalories)} cal • ${Math.round(todayProtein)}g protein`
                        : "Track your meals"
                      }
                    </p>
                  </div>
                  {todayCalories === 0 && (
                    <Badge variant="secondary" className="bg-amber-100 text-amber-700 border-0">
                      Due
                    </Badge>
                  )}
                </button>
              </DialogTrigger>
              <DialogContent>
                <DialogHeader>
                  <DialogTitle>Quick Add Food</DialogTitle>
                </DialogHeader>
                <div className="space-y-4 py-4">
                  <div className="space-y-2">
                    <Label>Calories</Label>
                    <Input
                      type="number"
                      placeholder="500"
                      value={quickCalories}
                      onChange={(e) => setQuickCalories(e.target.value)}
                      autoFocus
                    />
                  </div>
                  <div className="grid grid-cols-3 gap-3">
                    <div className="space-y-2">
                      <Label className="text-xs">Protein</Label>
                      <Input
                        type="number"
                        placeholder="30"
                        value={quickProtein}
                        onChange={(e) => setQuickProtein(e.target.value)}
                      />
                    </div>
                    <div className="space-y-2">
                      <Label className="text-xs">Carbs</Label>
                      <Input
                        type="number"
                        placeholder="50"
                        value={quickCarbs}
                        onChange={(e) => setQuickCarbs(e.target.value)}
                      />
                    </div>
                    <div className="space-y-2">
                      <Label className="text-xs">Fat</Label>
                      <Input
                        type="number"
                        placeholder="20"
                        value={quickFat}
                        onChange={(e) => setQuickFat(e.target.value)}
                      />
                    </div>
                  </div>
                  <Button 
                    onClick={handleLogMacros} 
                    className="w-full"
                    disabled={logFoodMutation.isPending}
                  >
                    {logFoodMutation.isPending && <Loader2 className="size-4 animate-spin mr-2" />}
                    Add
                  </Button>
                </div>
              </DialogContent>
            </Dialog>

            {/* Progress photo reminder */}
            <Link href="/progress/photos">
              <button className={cn(
                "w-full flex items-center gap-3 p-2.5 rounded-lg border transition-colors text-left",
                photoDue 
                  ? "bg-amber-50 border-amber-200 hover:bg-amber-100" 
                  : "bg-muted/30 hover:bg-muted/50"
              )}>
                <div className={cn(
                  "size-8 rounded-full flex items-center justify-center",
                  photoDue ? "bg-amber-100" : "bg-green-100"
                )}>
                  {!photoDue ? (
                    <Check className="size-4 text-green-600" />
                  ) : (
                    <Camera className="size-4 text-amber-600" />
                  )}
                </div>
                <div className="flex-1">
                  <p className="text-sm font-medium">
                    {photoDue ? "Monthly photo due" : "Progress photo"}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    {photoDue 
                      ? (latestPhoto 
                          ? `Last: ${new Date(latestPhoto.date).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}`
                          : "Start tracking your transformation"
                        )
                      : `Next in ${daysUntilPhotoDue} days`
                    }
                  </p>
                </div>
                {photoDue && (
                  <Badge variant="secondary" className="bg-amber-100 text-amber-700 border-0">
                    Due
                  </Badge>
                )}
              </button>
            </Link>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
