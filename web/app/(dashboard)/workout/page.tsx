'use client';

import { useState, useEffect, Suspense, useRef, useCallback } from 'react';
import { useSearchParams, useRouter } from 'next/navigation';
import { useAuth } from '@/lib/auth-context';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Progress } from '@/components/ui/progress';
import { Plus, X, Check, Trophy, Timer, Dumbbell, Clock, Copy, Loader2, Flame } from 'lucide-react';
import { RestTimer, RestTimerButton } from '@/components/workout/rest-timer';
import { cn } from '@/lib/utils';

// Import hooks
import { useActiveSplit, type SplitDay } from '@/hooks/splits/useSplits';
import { 
  useStartWorkout, 
  useLogSet, 
  useEndWorkout,
  useWorkout,
  fetchExerciseLastSession,
  type SetCreateData,
  type ExerciseLastSession
} from '@/hooks/workouts/useWorkouts';
import { useExercises } from '@/hooks/exercises/useExercises';

interface SetLog {
  id: string;
  setNumber: number;
  weight: number;
  reps: number;
  isWarmup?: boolean;
  isPR?: boolean;
}

interface WarmupSet {
  percentage: number;
  repsRange: string;
  weight: number;
}

// Heavy compound exercises that need more warmup sets
const HEAVY_COMPOUNDS = [
  'bench press', 'squat', 'deadlift', 'barbell row', 'overhead press',
  'incline bench', 'leg press', 'romanian deadlift', 'hip thrust',
  'military press', 'pendlay row', 'front squat', 'sumo deadlift'
];

// Calculate warmup progressions based on number of warmup sets needed
function getWarmupSuggestions(workingWeight: number, numWarmupSets: number): WarmupSet[] {
  if (numWarmupSets <= 0 || workingWeight <= 0) return [];
  
  const roundWeight = (w: number) => Math.round(w / 2.5) * 2.5;
  
  switch (numWarmupSets) {
    case 1:
      return [{ percentage: 60, repsRange: '6-10', weight: roundWeight(workingWeight * 0.60) }];
    case 2:
      return [
        { percentage: 50, repsRange: '6-10', weight: roundWeight(workingWeight * 0.50) },
        { percentage: 70, repsRange: '4-6', weight: roundWeight(workingWeight * 0.70) }
      ];
    case 3:
      return [
        { percentage: 45, repsRange: '6-10', weight: roundWeight(workingWeight * 0.45) },
        { percentage: 65, repsRange: '4-6', weight: roundWeight(workingWeight * 0.65) },
        { percentage: 85, repsRange: '3-4', weight: roundWeight(workingWeight * 0.85) }
      ];
    case 4:
    default:
      return [
        { percentage: 45, repsRange: '6-10', weight: roundWeight(workingWeight * 0.45) },
        { percentage: 60, repsRange: '4-6', weight: roundWeight(workingWeight * 0.60) },
        { percentage: 75, repsRange: '3-5', weight: roundWeight(workingWeight * 0.75) },
        { percentage: 85, repsRange: '2-4', weight: roundWeight(workingWeight * 0.85) }
      ];
  }
}

// Determine number of warmup sets based on exercise type and working weight
function getRecommendedWarmupCount(exerciseName: string, workingWeight: number): number {
  const isHeavyCompound = HEAVY_COMPOUNDS.some(c => 
    exerciseName.toLowerCase().includes(c.toLowerCase())
  );
  
  if (isHeavyCompound) {
    if (workingWeight >= 100) return 4;
    if (workingWeight >= 60) return 3;
    if (workingWeight >= 40) return 2;
    return 1;
  } else {
    // Lighter/isolation exercises
    if (workingWeight >= 50) return 2;
    if (workingWeight >= 20) return 1;
    return 0;
  }
}

// ExerciseHistory type is now imported as ExerciseLastSession from useWorkouts

function WorkoutContent() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const { user } = useAuth();
  
  // Get workout params from URL
  const urlWorkoutName = searchParams.get('name');
  const resumeWorkoutId = searchParams.get('resume');
  const repeatWorkoutId = searchParams.get('repeat');
  
  const [workoutName, setWorkoutName] = useState(urlWorkoutName || 'Workout');
  const [exerciseList, setExerciseList] = useState<string[]>([]);
  const [isInitializing, setIsInitializing] = useState(true);
  const [isResuming, setIsResuming] = useState(!!resumeWorkoutId);
  const [showSummary, setShowSummary] = useState(false);
  
  const [workoutId, setWorkoutId] = useState<string | null>(null);
  const [sets, setSets] = useState<Record<string, SetLog[]>>({});
  const [currentExerciseIndex, setCurrentExerciseIndex] = useState(0);
  const [inputWeight, setInputWeight] = useState<Record<string, string>>({});
  const [inputReps, setInputReps] = useState<Record<string, string>>({});
  const [newPR, setNewPR] = useState<string | null>(null);
  const [startTime, setStartTime] = useState<Date | null>(null);
  const [elapsedTime, setElapsedTime] = useState(0);
  const [exerciseHistory, setExerciseHistory] = useState<Record<string, ExerciseLastSession[]>>({});
  const [isWarmup, setIsWarmup] = useState(false);
  const [showRestTimer, setShowRestTimer] = useState(false);
  const [autoStartTimer, setAutoStartTimer] = useState(false);
  const [editingSet, setEditingSet] = useState<{ exercise: string; id: string } | null>(null);
  const [editWeight, setEditWeight] = useState('');
  const [editReps, setEditReps] = useState('');
  
  const weightInputRef = useRef<HTMLInputElement>(null);
  const repsInputRef = useRef<HTMLInputElement>(null);
  const initializingWorkoutRef = useRef(false); // Prevent double initialization
  
  // Fetch data using hooks
  const { data: activeSplit, isLoading: loadingSplit } = useActiveSplit();
  const { data: allExercises } = useExercises();
  const { data: resumeWorkout, isLoading: loadingResume } = useWorkout(resumeWorkoutId);
  const { data: repeatWorkout, isLoading: loadingRepeat } = useWorkout(repeatWorkoutId);
  
  // Mutations
  const startWorkoutMutation = useStartWorkout();
  const logSetMutation = useLogSet();
  const endWorkoutMutation = useEndWorkout();
  
  const currentExercise = exerciseList[currentExerciseIndex];
  const completedExercises = exerciseList.filter(ex => (sets[ex]?.length || 0) > 0).length;
  const totalSets = Object.values(sets).reduce((sum, s) => sum + s.filter(set => !set.isWarmup).length, 0);

  // Load workout - either resume existing, repeat previous, or start from split
  useEffect(() => {
    // If resuming, wait for workout data
    if (resumeWorkoutId) {
      if (loadingResume) return;
      
      if (resumeWorkout) {
        // Resume existing workout
        setWorkoutId(resumeWorkout.id || null);
        setWorkoutName(resumeWorkout.name || 'Workout');
        setStartTime(new Date(resumeWorkout.started_at));
        setIsResuming(true);
        
        // Get exercises from split for this workout
        if (!loadingSplit && activeSplit?.days) {
          const days = activeSplit.days as SplitDay[];
          const matchingDay = days.find(d => d.name === resumeWorkout.name);
          if (matchingDay?.exercises) {
            setExerciseList(matchingDay.exercises);
          }
        }
        
        // Load existing sets into state
        if (resumeWorkout.sets && resumeWorkout.sets.length > 0) {
          const setsMap: Record<string, SetLog[]> = {};
          resumeWorkout.sets.forEach(s => {
            const exName = s.exercise_name;
            if (!setsMap[exName]) setsMap[exName] = [];
            setsMap[exName].push({
              id: s.id || crypto.randomUUID(),
              setNumber: s.set_number,
              weight: s.weight_kg || 0,
              reps: s.reps || 0,
              isWarmup: s.is_warmup,
              isPR: s.is_pr,
            });
          });
          setSets(setsMap);
        }
        
        setIsInitializing(false);
        initializingWorkoutRef.current = true; // Mark as initialized to prevent re-creation
      }
      return;
    }

    // If repeating a previous workout
    if (repeatWorkoutId) {
      if (loadingRepeat) return;
      
      if (repeatWorkout) {
        // Get unique exercises from the workout to repeat
        const exercises = Array.from(new Set(repeatWorkout.sets.map(s => s.exercise_name)));
        setWorkoutName(`${repeatWorkout.name || 'Workout'} (Repeat)`);
        setExerciseList(exercises);
        
        // Pre-fill exercise history from the repeated workout
        const historyMap: Record<string, ExerciseLastSession[]> = {};
        exercises.forEach(ex => {
          const exSets = repeatWorkout.sets
            .filter(s => s.exercise_name === ex && !s.is_warmup)
            .sort((a, b) => a.set_number - b.set_number)
            .map(s => ({
              weight_kg: s.weight_kg || 0,
              reps: s.reps || 0,
              set_number: s.set_number,
            }));
          if (exSets.length > 0) {
            historyMap[ex] = exSets;
          }
        });
        setExerciseHistory(historyMap);
        
        setIsInitializing(false);
      }
      return;
    }
    
    // Starting new workout from split
    if (loadingSplit) return;
    
    if (!activeSplit?.days) {
      router.push('/program');
      return;
    }
    
    const days = activeSplit.days as SplitDay[];
    
    // Find today's workout
    // JS: 0=Sunday, DB: 0=Monday
    const jsDay = new Date().getDay();
    const splitDay = jsDay === 0 ? 6 : jsDay - 1;
    const todayDay = days.find(d => d.day === splitDay);
    
    if (todayDay && !todayDay.is_rest && todayDay.exercises && todayDay.exercises.length > 0) {
      setWorkoutName(todayDay.name);
      setExerciseList(todayDay.exercises);
    } else {
      // Rest day or no exercises - redirect back
      router.push('/dashboard');
      return;
    }
    
    setIsInitializing(false);
  }, [activeSplit, loadingSplit, router, resumeWorkoutId, resumeWorkout, loadingResume, repeatWorkoutId, repeatWorkout, loadingRepeat]);

  // Load exercise history from previous sessions
  const loadExerciseHistory = useCallback(async (exercises: string[]) => {
    const historyMap: Record<string, ExerciseLastSession[]> = {};
    
    // Fetch history for all exercises in parallel
    const historyPromises = exercises.map(async (exerciseName) => {
      const history = await fetchExerciseLastSession(exerciseName);
      return { exerciseName, history };
    });
    
    const results = await Promise.all(historyPromises);
    results.forEach(({ exerciseName, history }) => {
      historyMap[exerciseName] = history;
    });
    
    setExerciseHistory(historyMap);
  }, []);

  // Start the workout session via API
  const initWorkout = useCallback(async () => {
    // Prevent double initialization (race condition guard)
    if (!user || workoutId || exerciseList.length === 0 || initializingWorkoutRef.current) return;
    
    initializingWorkoutRef.current = true;
    
    try {
      const workout = await startWorkoutMutation.mutateAsync({
        name: workoutName,
      });
      
      if (workout.id) {
        setWorkoutId(workout.id);
        setStartTime(new Date(workout.started_at));
        
        // Initialize empty sets for each exercise
        const initialSets: Record<string, SetLog[]> = {};
        exerciseList.forEach(ex => {
          initialSets[ex] = [];
        });
        setSets(initialSets);
        
        // Load history from previous sessions for all exercises
        await loadExerciseHistory(exerciseList);
      }
    } catch (err) {
      console.error('Failed to start workout:', err);
      initializingWorkoutRef.current = false; // Reset on error so user can retry
    }
  }, [user, workoutId, exerciseList, workoutName, startWorkoutMutation, loadExerciseHistory]);

  // When exercise list is loaded, start workout (only if not resuming)
  useEffect(() => {
    if (exerciseList.length > 0 && !workoutId && user && !isInitializing && !isResuming) {
      initWorkout();
    }
    // If resuming and exercises are loaded, just load history
    if (exerciseList.length > 0 && workoutId && isResuming) {
      loadExerciseHistory(exerciseList);
    }
  }, [exerciseList, workoutId, user, isInitializing, initWorkout, isResuming, loadExerciseHistory]);

  // Timer effect
  useEffect(() => {
    if (startTime) {
      const interval = setInterval(() => {
        setElapsedTime(Math.floor((Date.now() - startTime.getTime()) / 1000));
      }, 1000);
      return () => clearInterval(interval);
    }
  }, [startTime]);

  const formatTime = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  };

  const getExerciseId = (exerciseName: string): string => {
    // Find exercise ID from loaded exercises
    const exercise = allExercises?.find(
      e => e.name.toLowerCase() === exerciseName.toLowerCase()
    );
    return exercise?.id || crypto.randomUUID();
  };

  const addSet = async (exercise: string) => {
    if (!workoutId || !user) return;
    
    const weight = parseFloat(inputWeight[exercise] || '0');
    const reps = parseInt(inputReps[exercise] || '0');
    
    if (weight <= 0 || reps <= 0) return;
    
    const workingSets = sets[exercise]?.filter(s => !s.isWarmup) || [];
    const setNumber = workingSets.length + 1;
    const localId = crypto.randomUUID();
    
    // Add locally first (optimistic)
    setSets(prev => ({
      ...prev,
      [exercise]: [...(prev[exercise] || []), { id: localId, setNumber, weight, reps, isWarmup }]
    }));
    
    // Clear reps, keep weight
    setInputReps(prev => ({ ...prev, [exercise]: '' }));
    setIsWarmup(false);
    
    // Auto-start rest timer for working sets
    if (!isWarmup) {
      setShowRestTimer(true);
      setAutoStartTimer(true);
      setTimeout(() => setAutoStartTimer(false), 100);
    }
    
    setTimeout(() => repsInputRef.current?.focus(), 50);
    
    // Save via API
    try {
      const exerciseId = getExerciseId(exercise);
      
      const setData: SetCreateData = {
        exercise_id: exerciseId,
        exercise_name: exercise,
        set_number: setNumber,
        weight_kg: weight,
        reps: reps,
        is_warmup: isWarmup
      };
      
      const result = await logSetMutation.mutateAsync({
        workoutId,
        setData
      });
      
      // Check if it was a PR
      if (result.is_pr && !isWarmup) {
        setNewPR(exercise);
        setTimeout(() => setNewPR(null), 3000);
      }
    } catch (err) {
      console.error('Failed to log set:', err);
      // Revert on error
      setSets(prev => ({
        ...prev,
        [exercise]: (prev[exercise] || []).filter(s => s.id !== localId)
      }));
    }
  };

  const copyLastSet = (exercise: string) => {
    const history = exerciseHistory[exercise];
    const currentSetNum = (sets[exercise]?.filter(s => !s.isWarmup).length || 0);
    
    if (history && history[currentSetNum]) {
      setInputWeight(prev => ({ ...prev, [exercise]: String(history[currentSetNum].weight_kg) }));
      setInputReps(prev => ({ ...prev, [exercise]: String(history[currentSetNum].reps) }));
    } else if (history && history.length > 0) {
      const lastSet = history[history.length - 1];
      setInputWeight(prev => ({ ...prev, [exercise]: String(lastSet.weight_kg) }));
      setInputReps(prev => ({ ...prev, [exercise]: String(lastSet.reps) }));
    }
  };

  const removeSet = (exercise: string, setId: string) => {
    setSets(prev => ({
      ...prev,
      [exercise]: (prev[exercise] || []).filter(s => s.id !== setId)
    }));
    // Note: We could add an API call to delete the set, but for simplicity we keep it local
  };

  const startEditingSet = (set: SetLog) => {
    setEditingSet({ exercise: currentExercise, id: set.id });
    setEditWeight(String(set.weight));
    setEditReps(String(set.reps));
  };

  const saveEditedSet = (exercise: string, setId: string) => {
    const newWeight = parseFloat(editWeight) || 0;
    const newReps = parseInt(editReps) || 0;
    
    setSets(prev => ({
      ...prev,
      [exercise]: (prev[exercise] || []).map(s => 
        s.id === setId ? { ...s, weight: newWeight, reps: newReps } : s
      )
    }));
    
    setEditingSet(null);
  };

  const adjustWeight = (delta: number) => {
    const current = parseFloat(inputWeight[currentExercise] || '0');
    const newWeight = Math.max(0, current + delta);
    setInputWeight(prev => ({ ...prev, [currentExercise]: String(newWeight) }));
  };

  const adjustReps = (delta: number) => {
    const current = parseInt(inputReps[currentExercise] || '0');
    const newReps = Math.max(0, current + delta);
    setInputReps(prev => ({ ...prev, [currentExercise]: String(newReps) }));
  };

  const finishWorkout = async () => {
    if (!workoutId) return;
    
    try {
      await endWorkoutMutation.mutateAsync(workoutId);
      router.push('/dashboard');
    } catch (err) {
      console.error('Failed to end workout:', err);
    }
  };

  // Loading state
  if (loadingSplit || isInitializing || exerciseList.length === 0) {
    return (
      <div className="flex items-center justify-center h-64">
        <Loader2 className="size-8 animate-spin mr-3 text-muted-foreground" />
        <div className="text-muted-foreground">Loading workout from your split...</div>
      </div>
    );
  }

  const lastSetHistory = exerciseHistory[currentExercise];
  const currentSetNum = sets[currentExercise]?.filter(s => !s.isWarmup).length || 0;
  const suggestedSet = lastSetHistory?.[currentSetNum];

  return (
    <div className="space-y-4 pb-32">
      {/* Header */}
      <div className="sticky top-0 z-10 bg-background/95 backdrop-blur -mx-6 px-6 py-3 border-b">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-xl font-semibold">{workoutName}</h1>
            <div className="flex items-center gap-4 text-sm text-muted-foreground">
              <span className="flex items-center gap-1">
                <Timer className="size-4" /> {formatTime(elapsedTime)}
              </span>
              <span className="flex items-center gap-1">
                <Dumbbell className="size-4" /> {totalSets} sets
              </span>
            </div>
          </div>
          <Button 
            onClick={finishWorkout} 
            variant="outline" 
            className="gap-2"
            disabled={endWorkoutMutation.isPending}
          >
            {endWorkoutMutation.isPending ? (
              <Loader2 className="size-4 animate-spin" />
            ) : (
              <Check className="size-4" />
            )}
            Finish
          </Button>
        </div>
        
        <div className="mt-3">
          <Progress value={(completedExercises / exerciseList.length) * 100} className="h-2" />
          <p className="text-xs text-muted-foreground mt-1">
            {completedExercises}/{exerciseList.length} exercises
          </p>
        </div>
      </div>

      {/* PR Toast */}
      {newPR && (
        <div className="fixed top-20 right-4 bg-yellow-500 text-white px-4 py-3 rounded-lg shadow-lg flex items-center gap-2 animate-slide-in-down z-50">
          <Trophy className="size-5 animate-celebrate" />
          <span className="font-medium animate-wiggle">New PR: {newPR}! 🎉</span>
        </div>
      )}

      {/* Exercise tabs - from split */}
      <div className="flex gap-2 overflow-x-auto pb-2 -mx-2 px-2">
        {exerciseList.map((ex, index) => (
          <button
            key={ex}
            onClick={() => setCurrentExerciseIndex(index)}
            className={cn(
              "flex-shrink-0 px-3 py-1.5 rounded-full text-sm transition-all duration-300",
              "hover:scale-105 press-effect",
              index === currentExerciseIndex 
                ? 'bg-primary text-primary-foreground shadow-md scale-105' 
                : sets[ex]?.length > 0 
                  ? 'bg-primary/20 text-primary hover:bg-primary/30 hover:shadow-sm'
                  : 'bg-muted text-muted-foreground hover:bg-muted/80'
            )}
          >
            {ex}
            {sets[ex]?.filter(s => !s.isWarmup).length > 0 && (
              <span className="ml-1.5 text-xs opacity-75">
                ({sets[ex].filter(s => !s.isWarmup).length})
              </span>
            )}
          </button>
        ))}
      </div>

      {/* Current Exercise */}
      <Card className="border-2 border-primary/50">
        <CardHeader className="pb-3">
          <div className="flex items-center justify-between">
            <div>
              <CardTitle className="text-xl">{currentExercise}</CardTitle>
              <p className="text-sm text-muted-foreground">
                {currentExerciseIndex + 1} / {exerciseList.length}
              </p>
            </div>
            {suggestedSet && (
              <Button
                variant="outline"
                size="sm"
                onClick={() => copyLastSet(currentExercise)}
                className="gap-1.5 text-xs"
              >
                <Copy className="size-3" />
                Last: {suggestedSet.weight_kg}×{suggestedSet.reps}
              </Button>
            )}
          </div>
        </CardHeader>
        <CardContent className="space-y-4">
          {/* Previous session reference */}
          {lastSetHistory && lastSetHistory.length > 0 && (
            <div className="flex items-center gap-2 text-xs text-muted-foreground bg-muted/30 px-3 py-2 rounded-lg overflow-x-auto">
              <Clock className="size-3 shrink-0" />
              <span className="shrink-0">Previous:</span>
              {lastSetHistory.map((h, i) => (
                <Badge key={i} variant="outline" className="text-[10px] shrink-0">
                  {h.weight_kg}×{h.reps}
                </Badge>
              ))}
            </div>
          )}

          {/* Logged sets */}
          {sets[currentExercise]?.map(set => (
            editingSet?.id === set.id ? (
              <div key={set.id} className="flex items-center gap-2 p-2 rounded-lg bg-primary/10 border border-primary/30">
                <span className="text-muted-foreground w-16 text-sm">
                  {set.isWarmup ? 'W' : `Set ${set.setNumber}`}
                </span>
                <Input
                  type="number"
                  step="0.5"
                  className="w-20 h-9 text-center"
                  value={editWeight}
                  onChange={(e) => setEditWeight(e.target.value)}
                  autoFocus
                />
                <span className="text-muted-foreground">×</span>
                <Input
                  type="number"
                  className="w-16 h-9 text-center"
                  value={editReps}
                  onChange={(e) => setEditReps(e.target.value)}
                />
                <Button size="sm" className="h-9" onClick={() => saveEditedSet(currentExercise, set.id)}>
                  <Check className="size-4" />
                </Button>
                <Button variant="ghost" size="sm" className="h-9" onClick={() => setEditingSet(null)}>
                  <X className="size-4" />
                </Button>
              </div>
            ) : (
              <div 
                key={set.id} 
                onClick={() => startEditingSet(set)}
                className={cn(
                  "flex items-center gap-4 text-sm p-2 rounded-lg cursor-pointer transition-colors hover:bg-muted/80",
                  set.isWarmup ? 'bg-muted/50' : 'bg-primary/5',
                  set.isPR && 'ring-2 ring-yellow-500/50'
                )}
              >
                <span className="text-muted-foreground w-16">
                  {set.isWarmup ? 'Warmup' : `Set ${set.setNumber}`}
                </span>
                <span className="font-semibold text-lg">{set.weight} kg</span>
                <span className="text-muted-foreground">×</span>
                <span className="text-lg">{set.reps}</span>
                {set.isPR && <Trophy className="size-4 text-yellow-500 ml-auto" />}
                <Button 
                  variant="ghost" 
                  size="sm" 
                  className={cn("h-8 w-8 p-0 opacity-50 hover:opacity-100", set.isPR && "ml-0")}
                  onClick={(e) => { e.stopPropagation(); removeSet(currentExercise, set.id); }}
                >
                  <X className="size-4" />
                </Button>
              </div>
            )
          ))}
          
          {/* Smart Warmup Suggestions */}
          {(() => {
            const currentWeight = parseFloat(inputWeight[currentExercise] || '0') || 
              (suggestedSet?.weight_kg || 0);
            const warmupSetsLogged = sets[currentExercise]?.filter(s => s.isWarmup).length || 0;
            const recommendedWarmups = getRecommendedWarmupCount(currentExercise, currentWeight);
            const warmupSuggestions = getWarmupSuggestions(currentWeight, recommendedWarmups);
            const remainingWarmups = warmupSuggestions.slice(warmupSetsLogged);
            
            if (currentWeight > 0 && remainingWarmups.length > 0 && warmupSetsLogged < recommendedWarmups) {
              return (
                <div className="bg-orange-50 border border-orange-200 rounded-lg p-3">
                  <div className="flex items-center gap-2 mb-2">
                    <Flame className="size-4 text-orange-500" />
                    <span className="text-sm font-medium text-orange-700">
                      Warmup Progression ({warmupSetsLogged}/{recommendedWarmups})
                    </span>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {warmupSuggestions.map((warmup, idx) => {
                      const isCompleted = idx < warmupSetsLogged;
                      const isNext = idx === warmupSetsLogged;
                      return (
                        <button
                          key={idx}
                          onClick={() => {
                            if (!isCompleted) {
                              setInputWeight(prev => ({ ...prev, [currentExercise]: String(warmup.weight) }));
                              setInputReps(prev => ({ ...prev, [currentExercise]: warmup.repsRange.split('-')[0] }));
                              setIsWarmup(true);
                            }
                          }}
                          disabled={isCompleted}
                          className={cn(
                            "flex flex-col items-center px-3 py-2 rounded-lg text-xs transition-all",
                            isCompleted 
                              ? "bg-green-100 text-green-700 opacity-60" 
                              : isNext 
                                ? "bg-orange-200 text-orange-800 ring-2 ring-orange-400 cursor-pointer hover:scale-105" 
                                : "bg-orange-100 text-orange-700 cursor-pointer hover:scale-105"
                          )}
                        >
                          <span className="font-semibold">{warmup.weight} kg</span>
                          <span className="opacity-75">{warmup.percentage}% × {warmup.repsRange}</span>
                          {isCompleted && <Check className="size-3 mt-0.5" />}
                        </button>
                      );
                    })}
                  </div>
                  <p className="text-[10px] text-orange-600/70 mt-2">
                    Click a warmup to auto-fill • Heavy compounds need more warmups
                  </p>
                </div>
              );
            }
            return null;
          })()}

          {/* Input row */}
          <div className="pt-4 border-t space-y-3">
            <div className="flex items-center gap-2">
              {/* Weight */}
              <div className="flex-1">
                <label className="text-xs text-muted-foreground mb-1 block">Weight (kg)</label>
                <div className="flex items-center gap-1">
                  <Button
                    variant="outline"
                    size="sm"
                    className="h-12 w-12 text-lg font-bold"
                    onClick={() => adjustWeight(-2.5)}
                  >
                    −
                  </Button>
                  <Input
                    ref={weightInputRef}
                    type="number"
                    step="0.5"
                    placeholder={suggestedSet ? String(suggestedSet.weight_kg) : "0"}
                    className="text-lg h-12 text-center flex-1"
                    value={inputWeight[currentExercise] || ''}
                    onChange={(e) => setInputWeight(prev => ({ ...prev, [currentExercise]: e.target.value }))}
                  />
                  <Button
                    variant="outline"
                    size="sm"
                    className="h-12 w-12 text-lg font-bold"
                    onClick={() => adjustWeight(2.5)}
                  >
                    +
                  </Button>
                </div>
              </div>
              
              <span className="text-2xl text-muted-foreground pt-5">×</span>
              
              {/* Reps */}
              <div className="flex-1">
                <label className="text-xs text-muted-foreground mb-1 block">Reps</label>
                <div className="flex items-center gap-1">
                  <Button
                    variant="outline"
                    size="sm"
                    className="h-12 w-10 text-lg font-bold"
                    onClick={() => adjustReps(-1)}
                  >
                    −
                  </Button>
                  <Input
                    ref={repsInputRef}
                    type="number"
                    placeholder={suggestedSet ? String(suggestedSet.reps) : "0"}
                    className="text-lg h-12 text-center flex-1"
                    value={inputReps[currentExercise] || ''}
                    onChange={(e) => setInputReps(prev => ({ ...prev, [currentExercise]: e.target.value }))}
                    onKeyDown={(e) => e.key === 'Enter' && addSet(currentExercise)}
                  />
                  <Button
                    variant="outline"
                    size="sm"
                    className="h-12 w-10 text-lg font-bold"
                    onClick={() => adjustReps(1)}
                  >
                    +
                  </Button>
                </div>
              </div>
            </div>
            
            <div className="flex items-center gap-2">
              <Button
                variant={isWarmup ? "secondary" : "outline"}
                size="sm"
                onClick={() => setIsWarmup(!isWarmup)}
              >
                {isWarmup ? '✓ Warmup' : 'Warmup'}
              </Button>
              
              {/* Quick reps */}
              <div className="flex gap-1 ml-auto">
                {[5, 8, 10, 12].map(reps => (
                  <Button
                    key={reps}
                    variant="outline"
                    size="sm"
                    className="w-9"
                    onClick={() => setInputReps(prev => ({ ...prev, [currentExercise]: String(reps) }))}
                  >
                    {reps}
                  </Button>
                ))}
              </div>
            </div>
            
            <Button 
              onClick={() => addSet(currentExercise)} 
              className="w-full h-12 text-lg transition-all duration-300 hover:shadow-lg hover:scale-[1.02] press-effect group"
              disabled={!inputWeight[currentExercise] || !inputReps[currentExercise] || logSetMutation.isPending}
            >
              {logSetMutation.isPending ? (
                <Loader2 className="size-5 mr-2 animate-spin" />
              ) : (
                <Plus className="size-5 mr-2 transition-transform duration-300 group-hover:rotate-90" />
              )}
              Log Set
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* Navigation */}
      <div className="flex gap-3">
        <Button
          variant="outline"
          className="flex-1"
          onClick={() => setCurrentExerciseIndex(prev => Math.max(0, prev - 1))}
          disabled={currentExerciseIndex === 0}
        >
          ← Previous
        </Button>
        <Button
          variant="outline"
          className="flex-1"
          onClick={() => setCurrentExerciseIndex(prev => Math.min(exerciseList.length - 1, prev + 1))}
          disabled={currentExerciseIndex === exerciseList.length - 1}
        >
          Next →
        </Button>
      </div>

      {/* All exercises overview */}
      <Card>
        <CardHeader>
          <CardTitle className="text-sm font-medium text-muted-foreground">Exercises from Split</CardTitle>
        </CardHeader>
        <CardContent className="space-y-2">
          {exerciseList.map((exercise, index) => {
            const exerciseSets = sets[exercise]?.filter(s => !s.isWarmup) || [];
            return (
              <button
                key={exercise}
                onClick={() => setCurrentExerciseIndex(index)}
                className={cn(
                  "w-full flex items-center justify-between p-3 rounded-lg text-left transition-colors",
                  index === currentExerciseIndex ? 'bg-primary/10 border border-primary/30' : 'hover:bg-muted'
                )}
              >
                <div className="flex items-center gap-3">
                  <span className={cn(
                    "w-6 h-6 rounded-full flex items-center justify-center text-xs",
                    exerciseSets.length > 0 ? 'bg-primary text-primary-foreground' : 'bg-muted text-muted-foreground'
                  )}>
                    {exerciseSets.length > 0 ? <Check className="size-4" /> : index + 1}
                  </span>
                  <span className={index === currentExerciseIndex ? 'font-medium' : ''}>{exercise}</span>
                </div>
                <span className="text-sm text-muted-foreground">
                  {exerciseSets.length > 0 ? `${exerciseSets.length} sets` : '-'}
                </span>
              </button>
            );
          })}
        </CardContent>
      </Card>

      {/* Rest Timer */}
      {showRestTimer ? (
        <RestTimer
          defaultDuration={90}
          autoStart={autoStartTimer}
          isVisible={showRestTimer}
          onClose={() => setShowRestTimer(false)}
          onComplete={() => {}}
        />
      ) : (
        <RestTimerButton
          onClick={() => setShowRestTimer(true)}
          isTimerRunning={false}
          timeRemaining={0}
        />
      )}
    </div>
  );
}

export default function WorkoutPage() {
  return (
    <Suspense fallback={
      <div className="flex items-center justify-center h-64">
        <Loader2 className="size-8 animate-spin mr-3 text-muted-foreground" />
        <div className="text-muted-foreground">Loading workout...</div>
      </div>
    }>
      <WorkoutContent />
    </Suspense>
  );
}
