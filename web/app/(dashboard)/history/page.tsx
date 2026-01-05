'use client';

import { useState } from 'react';
import { useAuth } from '@/lib/auth-context';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { 
  Calendar,
  Dumbbell, 
  Clock, 
  ChevronRight, 
  Loader2,
  Trash2,
  Edit3,
  Plus,
  Check,
  X,
  Trophy,
  TrendingUp,
  Play,
  RotateCcw
} from 'lucide-react';
import Link from 'next/link';
import { cn } from '@/lib/utils';

// Import hooks
import { 
  useWorkouts, 
  useWorkout,
  useLogSet,
  useDeleteSet,
  useDeleteWorkout,
  type Workout,
  type WorkoutSet,
  type SetCreateData
} from '@/hooks/workouts/useWorkouts';

export default function HistoryPage() {
  const { user } = useAuth();
  const [selectedWorkoutId, setSelectedWorkoutId] = useState<string | null>(null);
  const [deleteConfirmId, setDeleteConfirmId] = useState<string | null>(null);
  
  // Fetch workouts
  const { data: workouts, isLoading } = useWorkouts(50, 0);
  const { data: selectedWorkout, isLoading: loadingSelected } = useWorkout(selectedWorkoutId);
  
  // Mutations
  const deleteWorkoutMutation = useDeleteWorkout();
  const deleteSetMutation = useDeleteSet();
  const logSetMutation = useLogSet();

  // Edit mode state
  const [editingSetId, setEditingSetId] = useState<string | null>(null);
  const [editWeight, setEditWeight] = useState('');
  const [editReps, setEditReps] = useState('');
  const [addingExercise, setAddingExercise] = useState(false);
  const [newSetExercise, setNewSetExercise] = useState('');
  const [newSetWeight, setNewSetWeight] = useState('');
  const [newSetReps, setNewSetReps] = useState('');

  const formatDuration = (minutes?: number) => {
    if (!minutes) return '-';
    if (minutes < 60) return `${minutes}m`;
    const hours = Math.floor(minutes / 60);
    const mins = minutes % 60;
    return `${hours}h ${mins}m`;
  };

  const formatDate = (dateStr: string) => {
    const date = new Date(dateStr);
    const today = new Date();
    const yesterday = new Date(today);
    yesterday.setDate(yesterday.getDate() - 1);
    
    if (date.toDateString() === today.toDateString()) {
      return 'Today';
    }
    if (date.toDateString() === yesterday.toDateString()) {
      return 'Yesterday';
    }
    return date.toLocaleDateString('en-US', { 
      weekday: 'short',
      month: 'short', 
      day: 'numeric' 
    });
  };

  const formatTime = (dateStr: string) => {
    return new Date(dateStr).toLocaleTimeString('en-US', {
      hour: 'numeric',
      minute: '2-digit'
    });
  };

  const calculateVolume = (sets: WorkoutSet[]) => {
    return sets
      .filter(s => !s.is_warmup)
      .reduce((sum, s) => sum + ((s.weight_kg || 0) * (s.reps || 0)), 0);
  };

  const handleDeleteWorkout = async (workoutId: string) => {
    await deleteWorkoutMutation.mutateAsync(workoutId);
    setDeleteConfirmId(null);
    if (selectedWorkoutId === workoutId) {
      setSelectedWorkoutId(null);
    }
  };

  const handleDeleteSet = async (setId: string) => {
    if (!selectedWorkoutId) return;
    await deleteSetMutation.mutateAsync({ workoutId: selectedWorkoutId, setId });
  };

  const handleAddSet = async () => {
    if (!selectedWorkoutId || !newSetExercise || !newSetWeight || !newSetReps) return;
    
    const existingSetsForExercise = selectedWorkout?.sets.filter(
      s => s.exercise_name.toLowerCase() === newSetExercise.toLowerCase()
    ) || [];
    
    const setData: SetCreateData = {
      exercise_id: crypto.randomUUID(),
      exercise_name: newSetExercise,
      set_number: existingSetsForExercise.length + 1,
      weight_kg: parseFloat(newSetWeight),
      reps: parseInt(newSetReps),
      is_warmup: false,
    };
    
    await logSetMutation.mutateAsync({ workoutId: selectedWorkoutId, setData });
    setNewSetExercise('');
    setNewSetWeight('');
    setNewSetReps('');
    setAddingExercise(false);
  };

  // Group workouts by date
  const groupedWorkouts = workouts?.reduce((groups, workout) => {
    const date = new Date(workout.started_at).toDateString();
    if (!groups[date]) {
      groups[date] = [];
    }
    groups[date].push(workout);
    return groups;
  }, {} as Record<string, Workout[]>) || {};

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
          <h1 className="text-2xl font-semibold tracking-tight">Workout History</h1>
          <p className="text-sm text-muted-foreground mt-0.5">
            {workouts?.length || 0} workouts logged
          </p>
        </div>
        <Link href="/workout">
          <Button className="gap-2">
            <Plus className="size-4" /> New Workout
          </Button>
        </Link>
      </div>

      {/* Stats Summary */}
      {workouts && workouts.length > 0 && (
        <div className="grid grid-cols-3 gap-3">
          <Card className="card-elevated border-0">
            <CardContent className="p-4 text-center">
              <div className="text-2xl font-bold text-primary">{workouts.length}</div>
              <div className="text-xs text-muted-foreground">Total Workouts</div>
            </CardContent>
          </Card>
          <Card className="card-elevated border-0">
            <CardContent className="p-4 text-center">
              <div className="text-2xl font-bold text-green-600">
                {workouts.reduce((sum, w) => sum + w.sets.filter(s => s.is_pr).length, 0)}
              </div>
              <div className="text-xs text-muted-foreground">PRs Hit</div>
            </CardContent>
          </Card>
          <Card className="card-elevated border-0">
            <CardContent className="p-4 text-center">
              <div className="text-2xl font-bold text-primary">
                {Math.round(workouts.reduce((sum, w) => sum + calculateVolume(w.sets), 0) / 1000)}k
              </div>
              <div className="text-xs text-muted-foreground">Total Volume (kg)</div>
            </CardContent>
          </Card>
        </div>
      )}

      {/* Loading State */}
      {isLoading && (
        <div className="space-y-3">
          {[1, 2, 3].map(i => (
            <Card key={i} className="animate-pulse">
              <CardContent className="p-4">
                <div className="h-6 w-32 bg-muted rounded mb-2" />
                <div className="h-4 w-48 bg-muted rounded" />
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {/* Empty State */}
      {!isLoading && workouts?.length === 0 && (
        <Card className="border-dashed border-2">
          <CardContent className="flex flex-col items-center justify-center py-16 text-center">
            <div className="w-16 h-16 rounded-full bg-muted flex items-center justify-center mb-4">
              <Dumbbell className="size-8 text-muted-foreground" />
            </div>
            <h3 className="font-semibold text-lg mb-1">No Workouts Yet</h3>
            <p className="text-sm text-muted-foreground mb-4">
              Start your first workout to track your progress
            </p>
            <Link href="/workout">
              <Button className="gap-2">
                <Play className="size-4" /> Start Workout
              </Button>
            </Link>
          </CardContent>
        </Card>
      )}

      {/* Workout List */}
      {!isLoading && workouts && workouts.length > 0 && (
        <div className="space-y-6">
          {Object.entries(groupedWorkouts).map(([dateStr, dayWorkouts]) => (
            <div key={dateStr}>
              <h3 className="section-header">{formatDate(dayWorkouts[0].started_at)}</h3>
              <div className="space-y-2">
                {dayWorkouts.map(workout => {
                  const workingSets = workout.sets.filter(s => !s.is_warmup);
                  const prs = workout.sets.filter(s => s.is_pr).length;
                  const volume = calculateVolume(workout.sets);
                  const isSelected = selectedWorkoutId === workout.id;
                  
                  return (
                    <Card 
                      key={workout.id} 
                      className={cn(
                        "card-elevated border-0 cursor-pointer transition-all duration-200",
                        isSelected && "ring-2 ring-primary"
                      )}
                      onClick={() => setSelectedWorkoutId(isSelected ? null : workout.id || null)}
                    >
                      <CardContent className="p-4">
                        <div className="flex items-start justify-between">
                          <div className="flex items-start gap-3">
                            <div className={cn(
                              "w-10 h-10 rounded-lg flex items-center justify-center shrink-0",
                              workout.ended_at ? "bg-green-500/10 text-green-600" : "bg-primary/10 text-primary"
                            )}>
                              {workout.ended_at ? (
                                <Check className="size-5" />
                              ) : (
                                <Clock className="size-5" />
                              )}
                            </div>
                            <div>
                              <div className="flex items-center gap-2">
                                <h4 className="font-semibold">{workout.name || 'Workout'}</h4>
                                {!workout.ended_at && (
                                  <Badge className="bg-primary/10 text-primary border-0 text-[10px]">
                                    In Progress
                                  </Badge>
                                )}
                              </div>
                              <div className="flex items-center gap-3 text-xs text-muted-foreground mt-1">
                                <span>{formatTime(workout.started_at)}</span>
                                <span>•</span>
                                <span>{workingSets.length} sets</span>
                                {workout.duration_minutes && (
                                  <>
                                    <span>•</span>
                                    <span>{formatDuration(workout.duration_minutes)}</span>
                                  </>
                                )}
                              </div>
                            </div>
                          </div>
                          
                          <div className="flex items-center gap-2">
                            {prs > 0 && (
                              <Badge className="bg-yellow-500/10 text-yellow-600 border-0 gap-1">
                                <Trophy className="size-3" /> {prs} PR{prs > 1 ? 's' : ''}
                              </Badge>
                            )}
                            <ChevronRight className={cn(
                              "size-5 text-muted-foreground transition-transform",
                              isSelected && "rotate-90"
                            )} />
                          </div>
                        </div>
                        
                        {/* Volume indicator */}
                        {volume > 0 && (
                          <div className="mt-3 pt-3 border-t flex items-center justify-between text-sm">
                            <span className="text-muted-foreground">Total Volume</span>
                            <span className="font-semibold">{volume.toLocaleString()} kg</span>
                          </div>
                        )}
                      </CardContent>
                    </Card>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Workout Detail Dialog */}
      <Dialog open={!!selectedWorkoutId} onOpenChange={(open) => !open && setSelectedWorkoutId(null)}>
        <DialogContent className="max-w-lg max-h-[85vh] overflow-y-auto">
          {loadingSelected ? (
            <div className="flex items-center justify-center py-8">
              <Loader2 className="size-8 animate-spin text-muted-foreground" />
            </div>
          ) : selectedWorkout ? (
            <>
              <DialogHeader>
                  <div className="flex items-center justify-between">
                  <div>
                    <DialogTitle className="text-xl">{selectedWorkout.name || 'Workout'}</DialogTitle>
                    <DialogDescription>
                      {formatDate(selectedWorkout.started_at)} at {formatTime(selectedWorkout.started_at)}
                    </DialogDescription>
                  </div>
                  <div className="flex gap-2">
                    {!selectedWorkout.ended_at && (
                      <Link href={`/workout?resume=${selectedWorkout.id}`}>
                        <Button size="sm" className="gap-1.5">
                          <Play className="size-3" /> Resume
                        </Button>
                      </Link>
                    )}
                    <Button 
                      variant="ghost" 
                      size="icon"
                      className="text-destructive hover:text-destructive"
                      onClick={() => {
                        // Close the detail dialog first, then open delete confirmation
                        const workoutIdToDelete = selectedWorkout.id || null;
                        setSelectedWorkoutId(null);
                        // Use setTimeout to ensure the first dialog closes before opening the second
                        setTimeout(() => setDeleteConfirmId(workoutIdToDelete), 100);
                      }}
                    >
                      <Trash2 className="size-4" />
                    </Button>
                  </div>
                </div>
              </DialogHeader>

              {/* Stats Row */}
              <div className="grid grid-cols-3 gap-2 my-4">
                <div className="p-3 bg-muted/50 rounded-lg text-center">
                  <div className="text-lg font-bold">
                    {selectedWorkout.sets.filter(s => !s.is_warmup).length}
                  </div>
                  <div className="text-xs text-muted-foreground">Sets</div>
                </div>
                <div className="p-3 bg-muted/50 rounded-lg text-center">
                  <div className="text-lg font-bold">
                    {calculateVolume(selectedWorkout.sets).toLocaleString()}
                  </div>
                  <div className="text-xs text-muted-foreground">Volume (kg)</div>
                </div>
                <div className="p-3 bg-muted/50 rounded-lg text-center">
                  <div className="text-lg font-bold">
                    {selectedWorkout.sets.filter(s => s.is_pr).length}
                  </div>
                  <div className="text-xs text-muted-foreground">PRs</div>
                </div>
              </div>

              {/* Sets by Exercise */}
              <div className="space-y-4">
                {Object.entries(
                  selectedWorkout.sets.reduce((acc, set) => {
                    if (!acc[set.exercise_name]) {
                      acc[set.exercise_name] = [];
                    }
                    acc[set.exercise_name].push(set);
                    return acc;
                  }, {} as Record<string, WorkoutSet[]>)
                ).map(([exerciseName, sets]) => (
                  <div key={exerciseName}>
                    <h4 className="font-medium text-sm mb-2 flex items-center gap-2">
                      <Dumbbell className="size-4 text-muted-foreground" />
                      {exerciseName}
                    </h4>
                    <div className="space-y-1.5">
                      {sets.sort((a, b) => a.set_number - b.set_number).map(set => (
                        <div 
                          key={set.id}
                          className={cn(
                            "flex items-center justify-between p-2 rounded-lg text-sm",
                            set.is_warmup ? "bg-muted/30" : "bg-muted/50"
                          )}
                        >
                          <div className="flex items-center gap-3">
                            <span className="w-6 text-center text-muted-foreground text-xs">
                              {set.set_number}
                            </span>
                            <span className="font-medium">
                              {set.weight_kg} kg × {set.reps}
                            </span>
                            {set.is_warmup && (
                              <Badge variant="outline" className="text-[10px] h-5">Warmup</Badge>
                            )}
                            {set.is_pr && (
                              <Badge className="bg-yellow-500/10 text-yellow-600 border-0 text-[10px] h-5">
                                <Trophy className="size-2.5 mr-0.5" /> PR
                              </Badge>
                            )}
                          </div>
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-7 w-7 text-muted-foreground hover:text-destructive"
                            onClick={() => set.id && handleDeleteSet(set.id)}
                            disabled={deleteSetMutation.isPending}
                          >
                            <X className="size-3" />
                          </Button>
                        </div>
                      ))}
                    </div>
                  </div>
                ))}

                {/* Add Set Section */}
                {addingExercise ? (
                  <Card className="border-dashed">
                    <CardContent className="p-4 space-y-3">
                      <Input
                        placeholder="Exercise name"
                        value={newSetExercise}
                        onChange={(e) => setNewSetExercise(e.target.value)}
                        autoFocus
                      />
                      <div className="grid grid-cols-2 gap-2">
                        <Input
                          type="number"
                          placeholder="Weight (kg)"
                          value={newSetWeight}
                          onChange={(e) => setNewSetWeight(e.target.value)}
                        />
                        <Input
                          type="number"
                          placeholder="Reps"
                          value={newSetReps}
                          onChange={(e) => setNewSetReps(e.target.value)}
                        />
                      </div>
                      <div className="flex gap-2">
                        <Button 
                          size="sm" 
                          onClick={handleAddSet}
                          disabled={logSetMutation.isPending}
                          className="flex-1"
                        >
                          {logSetMutation.isPending ? (
                            <Loader2 className="size-4 animate-spin" />
                          ) : (
                            'Add Set'
                          )}
                        </Button>
                        <Button 
                          size="sm" 
                          variant="outline"
                          onClick={() => setAddingExercise(false)}
                        >
                          Cancel
                        </Button>
                      </div>
                    </CardContent>
                  </Card>
                ) : (
                  <Button 
                    variant="outline" 
                    className="w-full gap-2"
                    onClick={() => setAddingExercise(true)}
                  >
                    <Plus className="size-4" /> Add Set
                  </Button>
                )}
              </div>

              {/* Repeat Workout Button */}
              <div className="mt-4 pt-4 border-t">
                <Link href={`/workout?repeat=${selectedWorkout.id}`}>
                  <Button variant="outline" className="w-full gap-2">
                    <RotateCcw className="size-4" /> Repeat This Workout
                  </Button>
                </Link>
              </div>
            </>
          ) : null}
        </DialogContent>
      </Dialog>

      {/* Delete Confirmation Dialog */}
      <Dialog open={!!deleteConfirmId} onOpenChange={(open) => !open && setDeleteConfirmId(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Delete Workout?</DialogTitle>
            <DialogDescription>
              This will permanently delete this workout and all its sets. This action cannot be undone.
            </DialogDescription>
          </DialogHeader>
          <div className="flex gap-3 mt-4">
            <Button 
              variant="outline" 
              className="flex-1"
              onClick={() => setDeleteConfirmId(null)}
            >
              Cancel
            </Button>
            <Button 
              variant="destructive" 
              className="flex-1"
              onClick={() => deleteConfirmId && handleDeleteWorkout(deleteConfirmId)}
              disabled={deleteWorkoutMutation.isPending}
            >
              {deleteWorkoutMutation.isPending ? (
                <Loader2 className="size-4 animate-spin mr-2" />
              ) : (
                <Trash2 className="size-4 mr-2" />
              )}
              Delete
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}

