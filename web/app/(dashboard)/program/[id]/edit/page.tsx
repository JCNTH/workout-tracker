'use client';

import { useState, useEffect, useMemo } from 'react';
import { useRouter, useParams } from 'next/navigation';
import { useAuth } from '@/lib/auth-context';
import { createClient } from '@/lib/supabase/client';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { Textarea } from '@/components/ui/textarea';
import { Badge } from '@/components/ui/badge';
import { Breadcrumb } from '@/components/ui/breadcrumb';
import { 
  ChevronLeft, 
  ChevronRight,
  X, 
  Search, 
  Check,
  Save,
  Loader2,
  GripVertical,
  ChevronUp,
  ChevronDown,
  Plus,
  Minus
} from 'lucide-react';
import Link from 'next/link';
import { cn } from '@/lib/utils';

interface ExerciseTemplate {
  name: string;
  sets: number;
  reps: number;
  weight_kg?: number;
  order: number;
}

interface Exercise {
  id: string;
  name: string;
  muscle_group: string;
  equipment: string | null;
  is_compound: boolean;
}

interface DayInput {
  day: string;
  name: string;
  exercises: ExerciseTemplate[];
  isRest: boolean;
}

interface SplitDay {
  day: number;
  name: string;
  exercises: string[] | ExerciseTemplate[];
  is_rest: boolean;
}

const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
const DAY_ABBREV = ['Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa', 'Su'];

const MUSCLE_GROUPS = [
  'All', 'Chest', 'Back', 'Shoulders', 'Biceps', 'Triceps', 
  'Core', 'Quads', 'Hamstrings', 'Glutes', 'Calves'
];

// Parse exercises from split - handles both old (string[]) and new (ExerciseTemplate[]) format
function parseExercises(exercises: string[] | ExerciseTemplate[] | undefined): ExerciseTemplate[] {
  if (!exercises || exercises.length === 0) return [];
  
  // Check if first item is a string (old format)
  if (typeof exercises[0] === 'string') {
    return (exercises as string[]).map((name, index) => ({
      name,
      sets: 3,
      reps: 10,
      order: index
    }));
  }
  
  // New format - ensure order is set
  return (exercises as ExerciseTemplate[]).map((ex, index) => ({
    ...ex,
    order: ex.order ?? index
  }));
}

export default function EditProgramPage() {
  const { user } = useAuth();
  const router = useRouter();
  const params = useParams();
  const splitId = params.id as string;
  const supabase = useMemo(() => createClient(), []);
  
  const [programName, setProgramName] = useState('');
  const [programDescription, setProgramDescription] = useState('');
  const [days, setDays] = useState<DayInput[]>(
    DAYS.map(day => ({
      day,
      name: '',
      exercises: [],
      isRest: day === 'Sunday'
    }))
  );
  
  // Loading states
  const [isLoadingSplit, setIsLoadingSplit] = useState(true);
  const [exercises, setExercises] = useState<Exercise[]>([]);
  const [filteredExercises, setFilteredExercises] = useState<Exercise[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedMuscleGroup, setSelectedMuscleGroup] = useState('All');
  const [activeDay, setActiveDay] = useState(0);
  const [isLoading, setIsLoading] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  
  // Editing exercise state
  const [editingExercise, setEditingExercise] = useState<string | null>(null);

  // Load split data
  useEffect(() => {
    const loadSplit = async () => {
      if (!splitId || !supabase) return;
      
      try {
        const { data, error } = await supabase
          .from('gym_splits')
          .select('*')
          .eq('id', splitId)
          .single();
        
        if (error) {
          console.error('Error loading split:', error);
          router.push('/program');
          return;
        }
        
        if (data) {
          setProgramName(data.name || '');
          setProgramDescription(data.description || '');
          
          // Parse days from split
          const splitDays = data.days as SplitDay[];
          if (splitDays && Array.isArray(splitDays)) {
            setDays(DAYS.map((dayName, index) => {
              const splitDay = splitDays.find(d => d.day === index);
              return {
                day: dayName,
                name: splitDay?.name || '',
                exercises: parseExercises(splitDay?.exercises),
                isRest: splitDay?.is_rest || false
              };
            }));
          }
        }
      } catch (err) {
        console.error('Failed to load split:', err);
      } finally {
        setIsLoadingSplit(false);
      }
    };
    
    loadSplit();
  }, [splitId, supabase, router]);

  // Load exercises from database
  useEffect(() => {
    const loadExercises = async () => {
      if (!supabase) return;
      setIsLoading(true);
      
      try {
        const { data, error } = await supabase
          .from('exercises')
          .select('id, name, muscle_group, equipment, is_compound')
          .order('name');
        
        if (error) {
          console.error('Error loading exercises:', error);
          return;
        }
        
        if (data) {
          const uniqueExercises = data.reduce((acc: Exercise[], curr) => {
            const exists = acc.find(e => e.name.toLowerCase() === curr.name.toLowerCase());
            if (!exists) acc.push(curr);
            return acc;
          }, []);
          setExercises(uniqueExercises);
          setFilteredExercises(uniqueExercises);
        }
      } catch (err) {
        console.error('Failed to load exercises:', err);
      } finally {
        setIsLoading(false);
      }
    };
    
    loadExercises();
  }, [supabase]);

  // Filter exercises
  useEffect(() => {
    let filtered = exercises;
    
    if (selectedMuscleGroup !== 'All') {
      filtered = filtered.filter(e => 
        e.muscle_group?.toLowerCase() === selectedMuscleGroup.toLowerCase()
      );
    }
    
    if (searchQuery) {
      const query = searchQuery.toLowerCase();
      filtered = filtered.filter(e => 
        e.name.toLowerCase().includes(query) ||
        e.muscle_group?.toLowerCase().includes(query)
      );
    }
    
    setFilteredExercises(filtered);
  }, [exercises, selectedMuscleGroup, searchQuery]);

  const addExercise = (exercise: Exercise) => {
    setDays(prev => {
      const updated = [...prev];
      const currentExercises = updated[activeDay].exercises;
      const exists = currentExercises.find(e => e.name === exercise.name);
      
      if (!exists) {
        updated[activeDay].exercises = [
          ...currentExercises,
          {
            name: exercise.name,
            sets: 3,
            reps: 10,
            order: currentExercises.length
          }
        ];
      }
      
      return updated;
    });
  };

  const removeExercise = (dayIndex: number, exerciseName: string) => {
    setDays(prev => {
      const updated = [...prev];
      updated[dayIndex].exercises = updated[dayIndex].exercises
        .filter(e => e.name !== exerciseName)
        .map((e, i) => ({ ...e, order: i }));
      return updated;
    });
  };

  const updateExercise = (dayIndex: number, exerciseName: string, field: 'sets' | 'reps', value: number) => {
    setDays(prev => {
      const updated = [...prev];
      updated[dayIndex].exercises = updated[dayIndex].exercises.map(e => 
        e.name === exerciseName ? { ...e, [field]: Math.max(1, value) } : e
      );
      return updated;
    });
  };

  const moveExercise = (dayIndex: number, exerciseName: string, direction: 'up' | 'down') => {
    setDays(prev => {
      const updated = [...prev];
      const exercises = [...updated[dayIndex].exercises];
      const currentIndex = exercises.findIndex(e => e.name === exerciseName);
      
      if (direction === 'up' && currentIndex > 0) {
        [exercises[currentIndex - 1], exercises[currentIndex]] = 
        [exercises[currentIndex], exercises[currentIndex - 1]];
      } else if (direction === 'down' && currentIndex < exercises.length - 1) {
        [exercises[currentIndex], exercises[currentIndex + 1]] = 
        [exercises[currentIndex + 1], exercises[currentIndex]];
      }
      
      updated[dayIndex].exercises = exercises.map((e, i) => ({ ...e, order: i }));
      return updated;
    });
  };

  const swapDays = (fromIndex: number, toIndex: number) => {
    setDays(prev => {
      const updated = [...prev];
      const fromDay = { ...updated[fromIndex] };
      const toDay = { ...updated[toIndex] };
      
      // Swap content but keep day names
      updated[fromIndex] = { ...toDay, day: fromDay.day };
      updated[toIndex] = { ...fromDay, day: toDay.day };
      
      return updated;
    });
  };

  const saveProgram = async () => {
    if (!user || !programName || !supabase || !splitId) return;
    setIsSaving(true);
    
    const formattedDays = days.map((d, index) => ({
      day: index,
      name: d.isRest ? 'Rest' : d.name,
      exercises: d.isRest ? [] : d.exercises.map(e => ({
        name: e.name,
        sets: e.sets,
        reps: e.reps,
        order: e.order
      })),
      is_rest: d.isRest
    }));
    
    const { error } = await supabase
      .from('gym_splits')
      .update({
        name: programName,
        description: programDescription || null,
        days: formattedDays,
      })
      .eq('id', splitId);
    
    setIsSaving(false);
    
    if (!error) {
      router.push('/program');
    }
  };

  const workoutDayCount = days.filter(d => !d.isRest).length;

  if (isLoadingSplit) {
    return (
      <div className="flex items-center justify-center min-h-[50vh]">
        <Loader2 className="size-8 animate-spin text-muted-foreground" />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background">
      {/* Header */}
      <div className="border-b bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60 sticky top-0 z-10">
        <div className="px-6 py-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-4">
              <Link href="/program">
                <Button variant="ghost" size="icon" className="size-8">
                  <ChevronLeft className="size-4" />
                </Button>
              </Link>
              <Breadcrumb 
                items={[
                  { name: 'Programs', href: '/program' },
                  { name: 'Edit Program', href: '#' }
                ]} 
              />
            </div>
            <Button 
              onClick={saveProgram} 
              disabled={!programName || isSaving}
              className="gap-2"
            >
              <Save className="size-4" />
              {isSaving ? 'Saving...' : 'Save Changes'}
            </Button>
          </div>
        </div>
      </div>

      <div className="max-w-6xl mx-auto px-6 py-8">
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          {/* Left Column - Program Info & Schedule */}
          <div className="lg:col-span-2 space-y-6">
            {/* Program Details */}
            <Card>
              <CardHeader>
                <CardTitle>Program Details</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="space-y-2">
                  <Label>Program Name *</Label>
                  <Input
                    placeholder="e.g., Push Pull Legs, Upper Lower, My Custom Split..."
                    value={programName}
                    onChange={(e) => setProgramName(e.target.value)}
                    className="h-11"
                  />
                </div>
                <div className="space-y-2">
                  <Label>Description</Label>
                  <Textarea
                    placeholder="Add notes about this program (goals, duration, etc.)"
                    value={programDescription}
                    onChange={(e) => setProgramDescription(e.target.value)}
                    rows={2}
                  />
                </div>
              </CardContent>
            </Card>

            {/* Weekly Schedule */}
            <Card>
              <CardHeader>
                <div className="flex items-center justify-between">
                  <CardTitle>Weekly Schedule</CardTitle>
                  <Badge variant="secondary">{workoutDayCount} workout days</Badge>
                </div>
              </CardHeader>
              <CardContent>
                {/* Day tabs with swap buttons */}
                <div className="flex gap-1 mb-6 p-1 bg-muted rounded-lg">
                  {days.map((day, index) => (
                    <button
                      key={day.day}
                      onClick={() => setActiveDay(index)}
                      className={cn(
                        "flex-1 py-2 px-1 rounded-md text-xs font-medium transition-all relative group",
                        activeDay === index
                          ? "bg-background shadow-sm text-foreground"
                          : "text-muted-foreground hover:text-foreground",
                        day.isRest && "opacity-60"
                      )}
                    >
                      <div>{DAY_ABBREV[index]}</div>
                      {day.isRest ? (
                        <div className="text-[10px] text-muted-foreground">Rest</div>
                      ) : day.exercises.length > 0 ? (
                        <div className="text-[10px] text-foreground">{day.exercises.length}</div>
                      ) : null}
                    </button>
                  ))}
                </div>

                {/* Swap with adjacent day buttons */}
                <div className="flex justify-center gap-2 mb-4">
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={activeDay === 0}
                    onClick={() => swapDays(activeDay, activeDay - 1)}
                    className="gap-1 h-7 text-xs"
                  >
                    <ChevronLeft className="size-3" /> Swap with {activeDay > 0 ? DAY_ABBREV[activeDay - 1] : ''}
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={activeDay === 6}
                    onClick={() => swapDays(activeDay, activeDay + 1)}
                    className="gap-1 h-7 text-xs"
                  >
                    Swap with {activeDay < 6 ? DAY_ABBREV[activeDay + 1] : ''} <ChevronRight className="size-3" />
                  </Button>
                </div>

                {/* Active day editor */}
                <div className="space-y-4">
                  <div className="flex items-center justify-between p-4 bg-muted/50 rounded-xl">
                    <div className="flex items-center gap-3">
                      <div className={cn(
                        "flex items-center justify-center size-10 rounded-lg font-semibold",
                        days[activeDay].isRest 
                          ? "bg-muted text-muted-foreground" 
                          : "bg-primary text-white"
                      )}>
                        {DAY_ABBREV[activeDay]}
                      </div>
                      <div>
                        <div className="font-medium">{days[activeDay].day}</div>
                        {!days[activeDay].isRest && (
                          <div className="text-sm text-muted-foreground">
                            {days[activeDay].exercises.length} exercises
                          </div>
                        )}
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <Label className="text-sm text-muted-foreground">Rest Day</Label>
                      <Switch
                        checked={days[activeDay].isRest}
                        onCheckedChange={(checked) => {
                          setDays(prev => {
                            const updated = [...prev];
                            updated[activeDay].isRest = checked;
                            if (checked) {
                              updated[activeDay].name = '';
                              updated[activeDay].exercises = [];
                            }
                            return updated;
                          });
                        }}
                      />
                    </div>
                  </div>

                  {!days[activeDay].isRest && (
                    <>
                      <div className="space-y-2">
                        <Label>Workout Name</Label>
                        <Input
                          placeholder="e.g., Push, Pull, Legs, Upper, Chest/Back..."
                          value={days[activeDay].name}
                          onChange={(e) => {
                            setDays(prev => {
                              const updated = [...prev];
                              updated[activeDay].name = e.target.value;
                              return updated;
                            });
                          }}
                        />
                      </div>

                      {/* Exercise List with Sets/Reps */}
                      {days[activeDay].exercises.length > 0 && (
                        <div className="space-y-2">
                          <Label>Exercises (drag to reorder)</Label>
                          <div className="space-y-2">
                            {days[activeDay].exercises
                              .sort((a, b) => a.order - b.order)
                              .map((exercise, idx) => (
                              <div 
                                key={exercise.name}
                                className="flex items-center gap-2 p-3 border rounded-lg bg-white"
                              >
                                {/* Reorder buttons */}
                                <div className="flex flex-col gap-0.5">
                                  <button
                                    onClick={() => moveExercise(activeDay, exercise.name, 'up')}
                                    disabled={idx === 0}
                                    className="p-0.5 hover:bg-muted rounded disabled:opacity-30"
                                  >
                                    <ChevronUp className="size-3" />
                                  </button>
                                  <button
                                    onClick={() => moveExercise(activeDay, exercise.name, 'down')}
                                    disabled={idx === days[activeDay].exercises.length - 1}
                                    className="p-0.5 hover:bg-muted rounded disabled:opacity-30"
                                  >
                                    <ChevronDown className="size-3" />
                                  </button>
                                </div>
                                
                                {/* Exercise name */}
                                <div className="flex-1 min-w-0">
                                  <div className="font-medium text-sm truncate">{exercise.name}</div>
                                </div>
                                
                                {/* Sets/Reps controls */}
                                <div className="flex items-center gap-3">
                                  <div className="flex items-center gap-1">
                                    <button
                                      onClick={() => updateExercise(activeDay, exercise.name, 'sets', exercise.sets - 1)}
                                      className="p-1 hover:bg-muted rounded"
                                    >
                                      <Minus className="size-3" />
                                    </button>
                                    <span className="w-6 text-center text-sm font-medium">{exercise.sets}</span>
                                    <button
                                      onClick={() => updateExercise(activeDay, exercise.name, 'sets', exercise.sets + 1)}
                                      className="p-1 hover:bg-muted rounded"
                                    >
                                      <Plus className="size-3" />
                                    </button>
                                    <span className="text-xs text-muted-foreground ml-1">sets</span>
                                  </div>
                                  
                                  <div className="flex items-center gap-1">
                                    <button
                                      onClick={() => updateExercise(activeDay, exercise.name, 'reps', exercise.reps - 1)}
                                      className="p-1 hover:bg-muted rounded"
                                    >
                                      <Minus className="size-3" />
                                    </button>
                                    <span className="w-6 text-center text-sm font-medium">{exercise.reps}</span>
                                    <button
                                      onClick={() => updateExercise(activeDay, exercise.name, 'reps', exercise.reps + 1)}
                                      className="p-1 hover:bg-muted rounded"
                                    >
                                      <Plus className="size-3" />
                                    </button>
                                    <span className="text-xs text-muted-foreground ml-1">reps</span>
                                  </div>
                                </div>
                                
                                {/* Remove button */}
                                <button
                                  onClick={() => removeExercise(activeDay, exercise.name)}
                                  className="p-1 hover:bg-destructive/10 hover:text-destructive rounded"
                                >
                                  <X className="size-4" />
                                </button>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}
                    </>
                  )}
                </div>
              </CardContent>
            </Card>
          </div>

          {/* Right Column - Exercise Selection */}
          <div className="space-y-4">
            <Card className="sticky top-24">
              <CardHeader className="pb-3">
                <CardTitle className="text-base">Add Exercises</CardTitle>
                <p className="text-sm text-muted-foreground">
                  Click to add to {days[activeDay].day}
                </p>
              </CardHeader>
              <CardContent className="space-y-4">
                {/* Search */}
                <div className="relative">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 size-4 text-muted-foreground" />
                  <Input
                    placeholder="Search exercises..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    className="pl-10"
                  />
                </div>

                {/* Muscle group filter */}
                <div className="flex flex-wrap gap-1">
                  {MUSCLE_GROUPS.map(group => (
                    <Badge
                      key={group}
                      variant={selectedMuscleGroup === group ? "default" : "outline"}
                      className="cursor-pointer text-xs"
                      onClick={() => setSelectedMuscleGroup(group)}
                    >
                      {group}
                    </Badge>
                  ))}
                </div>

                {/* Exercise list */}
                <div className="max-h-[400px] overflow-y-auto space-y-1 pr-1">
                  {isLoading ? (
                    <div className="text-center py-8 text-muted-foreground">
                      Loading exercises...
                    </div>
                  ) : filteredExercises.length === 0 ? (
                    <div className="text-center py-8 text-muted-foreground">
                      No exercises found
                    </div>
                  ) : (
                    filteredExercises.map(exercise => {
                      const isSelected = days[activeDay].exercises.some(e => e.name === exercise.name);
                      const isRestDay = days[activeDay].isRest;
                      
                      return (
                        <button
                          key={exercise.id}
                          onClick={() => !isRestDay && !isSelected && addExercise(exercise)}
                          disabled={isRestDay || isSelected}
                          className={cn(
                            "w-full text-left p-3 rounded-lg border transition-all",
                            (isRestDay || isSelected) && "opacity-50 cursor-not-allowed",
                            isSelected 
                              ? "bg-muted border-muted" 
                              : "hover:bg-muted border-transparent"
                          )}
                        >
                          <div className="flex items-center justify-between">
                            <div>
                              <div className="font-medium text-sm">{exercise.name}</div>
                              <div className="text-xs text-muted-foreground">
                                {exercise.muscle_group}
                              </div>
                            </div>
                            {isSelected && (
                              <Check className="size-4 text-muted-foreground" />
                            )}
                          </div>
                        </button>
                      );
                    })
                  )}
                </div>
              </CardContent>
            </Card>
          </div>
        </div>
      </div>
    </div>
  );
}
