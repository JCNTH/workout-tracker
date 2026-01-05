'use client';

import { useState, useEffect, useMemo, useCallback } from 'react';
import { useRouter } from 'next/navigation';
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
  Plus, 
  X, 
  Search, 
  Dumbbell,
  Check,
  Sparkles
} from 'lucide-react';
import Link from 'next/link';
import { cn } from '@/lib/utils';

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
  exercises: Exercise[];
  isRest: boolean;
}

const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
const DAY_ABBREV = ['Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa', 'Su'];

const MUSCLE_GROUPS = [
  'All', 'Chest', 'Back', 'Shoulders', 'Biceps', 'Triceps', 
  'Core', 'Quads', 'Hamstrings', 'Glutes', 'Calves'
];

export default function NewProgramPage() {
  const { user } = useAuth();
  const router = useRouter();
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
  
  // Exercise selection state
  const [exercises, setExercises] = useState<Exercise[]>([]);
  const [filteredExercises, setFilteredExercises] = useState<Exercise[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedMuscleGroup, setSelectedMuscleGroup] = useState('All');
  const [activeDay, setActiveDay] = useState(0);
  const [isLoading, setIsLoading] = useState(false);
  const [isSaving, setIsSaving] = useState(false);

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
          // Deduplicate exercises by name (keep first occurrence)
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
  }, []);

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

  const toggleExercise = (exercise: Exercise) => {
    setDays(prev => {
      const updated = [...prev];
      const currentExercises = updated[activeDay].exercises;
      const exists = currentExercises.find(e => e.id === exercise.id);
      
      if (exists) {
        updated[activeDay].exercises = currentExercises.filter(e => e.id !== exercise.id);
      } else {
        updated[activeDay].exercises = [...currentExercises, exercise];
      }
      
      return updated;
    });
  };

  const removeExercise = (dayIndex: number, exerciseId: string) => {
    setDays(prev => {
      const updated = [...prev];
      updated[dayIndex].exercises = updated[dayIndex].exercises.filter(e => e.id !== exerciseId);
      return updated;
    });
  };

  const createProgram = async () => {
    if (!user || !programName || !supabase) return;
    setIsSaving(true);
    
    // DB expects numeric day: 0=Monday, 6=Sunday
    const formattedDays = days.map((d, index) => ({
      day: index,
      name: d.isRest ? 'Rest' : d.name,
      exercises: d.isRest ? [] : d.exercises.map(e => e.name),
      is_rest: d.isRest
    }));
    
    // Deactivate all existing
    await supabase
      .from('gym_splits')
      .update({ is_active: false })
      .eq('user_id', user.id);
    
    const { error } = await supabase.from('gym_splits').insert({
      user_id: user.id,
      name: programName,
      description: programDescription || null,
      days: formattedDays,
      is_active: true,
      is_preset: false
    });
    
    setIsSaving(false);
    
    if (!error) {
      router.push('/program');
    }
  };

  const workoutDayCount = days.filter(d => !d.isRest).length;

  return (
    <div className="min-h-screen bg-background">
      {/* Header with Breadcrumb */}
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
                  { name: 'Create New Program', href: '/program/new' }
                ]} 
              />
            </div>
            <Button 
              onClick={createProgram} 
              disabled={!programName || isSaving}
              className="gap-2"
            >
              <Sparkles className="size-4" />
              {isSaving ? 'Creating...' : 'Create Program'}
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
                {/* Day tabs */}
                <div className="flex gap-1 mb-6 p-1 bg-muted rounded-lg">
                  {days.map((day, index) => (
                    <button
                      key={day.day}
                      onClick={() => setActiveDay(index)}
                      className={cn(
                        "flex-1 py-2 px-1 rounded-md text-xs font-medium transition-all",
                        activeDay === index
                          ? "bg-background shadow-sm text-foreground"
                          : "text-muted-foreground hover:text-foreground",
                        day.isRest && "opacity-60"
                      )}
                    >
                      <div>{DAY_ABBREV[index]}</div>
                      {day.isRest ? (
                        <div className="text-[10px] text-amber-600">Rest</div>
                      ) : day.exercises.length > 0 ? (
                        <div className="text-[10px] text-primary">{day.exercises.length} ex</div>
                      ) : null}
                    </button>
                  ))}
                </div>

                {/* Active day editor */}
                <div className="space-y-4">
                  <div className="flex items-center justify-between p-4 bg-muted/50 rounded-xl">
                    <div className="flex items-center gap-3">
                      <div className={cn(
                        "flex items-center justify-center size-10 rounded-lg font-semibold",
                        days[activeDay].isRest 
                          ? "bg-muted text-muted-foreground" 
                          : "bg-primary/10 text-primary"
                      )}>
                        {DAY_ABBREV[activeDay]}
                      </div>
                      <div>
                        <div className="font-medium">{days[activeDay].day}</div>
                        {!days[activeDay].isRest && (
                          <div className="text-sm text-muted-foreground">
                            {days[activeDay].exercises.length} exercises selected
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

                      {/* Selected exercises */}
                      {days[activeDay].exercises.length > 0 && (
                        <div className="space-y-2">
                          <Label>Selected Exercises</Label>
                          <div className="flex flex-wrap gap-2">
                            {days[activeDay].exercises.map((exercise) => (
                              <Badge 
                                key={exercise.id} 
                                variant="secondary"
                                className="pl-3 pr-1 py-1.5 gap-2"
                              >
                                {exercise.name}
                                <button
                                  onClick={() => removeExercise(activeDay, exercise.id)}
                                  className="hover:bg-muted rounded p-0.5"
                                >
                                  <X className="size-3" />
                                </button>
                              </Badge>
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
                <CardTitle className="text-base">Select Exercises</CardTitle>
                <p className="text-sm text-muted-foreground">
                  Click to add exercises to {days[activeDay].day}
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
                      const isSelected = days[activeDay].exercises.some(e => e.id === exercise.id);
                      const isRestDay = days[activeDay].isRest;
                      
                      return (
                        <button
                          key={exercise.id}
                          onClick={() => !isRestDay && toggleExercise(exercise)}
                          disabled={isRestDay}
                          className={cn(
                            "w-full text-left p-3 rounded-lg border transition-all",
                            isRestDay && "opacity-50 cursor-not-allowed",
                            isSelected 
                              ? "bg-primary/10 border-primary/30" 
                              : "hover:bg-muted border-transparent"
                          )}
                        >
                          <div className="flex items-center justify-between">
                            <div>
                              <div className="font-medium text-sm">{exercise.name}</div>
                              <div className="text-xs text-muted-foreground">
                                {exercise.muscle_group}
                                {exercise.equipment && ` • ${exercise.equipment}`}
                              </div>
                            </div>
                            {isSelected && (
                              <div className="size-5 rounded-full bg-primary flex items-center justify-center">
                                <Check className="size-3 text-primary-foreground" />
                              </div>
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

