'use client';

import { useState } from 'react';
import { useAuth } from '@/lib/auth-context';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { 
  Plus, 
  Check, 
  Trash2, 
  Calendar, 
  Dumbbell, 
  Play, 
  Copy, 
  Loader2,
  ChevronLeft,
  ChevronRight,
  Pencil,
  X,
  Undo2,
  ArrowLeftRight
} from 'lucide-react';
import Link from 'next/link';
import { cn } from '@/lib/utils';

// Import hooks
import { 
  useSplits, 
  usePresetSplits, 
  useActivateSplit, 
  useDeleteSplit,
  type SplitDay,
  type GymSplit
} from '@/hooks/splits/useSplits';
import { useInProgressWorkout } from '@/hooks/workouts/useWorkouts';
import { 
  useScheduleOverrides, 
  useSkipDay, 
  useUndoSkip,
  useSwapDays
} from '@/hooks/splits/useScheduleOverrides';

const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
const DAY_ABBREV = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

// Helper to transform days format
function transformSplitDays(days: SplitDay[] | undefined): Array<SplitDay & { dayName: string }> {
  if (!days) return [];
  return days.map(d => ({
    ...d,
    dayName: typeof d.day === 'number' ? DAYS[d.day] : DAYS[0],
  }));
}

export default function ProgramPage() {
  const { user } = useAuth();
  
  const [activeTab, setActiveTab] = useState('schedule');
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [copyingPresetId, setCopyingPresetId] = useState<string | null>(null);

  // Calendar state  
  const [currentWeekStart, setCurrentWeekStart] = useState(() => {
    const now = new Date();
    const day = now.getDay();
    const diff = day === 0 ? -6 : 1 - day; // Monday start
    const monday = new Date(now);
    monday.setDate(now.getDate() + diff);
    monday.setHours(0, 0, 0, 0);
    return monday;
  });

  // Fetch data using hooks
  const { data: splits, isLoading: isLoadingSplits } = useSplits(false);
  const { data: presetSplits, isLoading: isLoadingPresets } = usePresetSplits();
  const { data: inProgressWorkout } = useInProgressWorkout();
  
  // Mutations
  const activateSplitMutation = useActivateSplit();
  const deleteSplitMutation = useDeleteSplit();

  // Get active split
  const activeSplit = splits?.find(s => s.is_active) || null;
  
  // Week end date for schedule overrides
  const weekEnd = new Date(currentWeekStart);
  weekEnd.setDate(weekEnd.getDate() + 6);
  
  // Schedule overrides
  const { data: scheduleOverrides } = useScheduleOverrides(
    activeSplit?.id, 
    currentWeekStart, 
    weekEnd
  );
  const skipDayMutation = useSkipDay();
  const undoSkipMutation = useUndoSkip();
  const swapDaysMutation = useSwapDays();
  
  // Swap mode state
  const [swapMode, setSwapMode] = useState(false);
  const [swapFirstDate, setSwapFirstDate] = useState<Date | null>(null);
  
  // Check if a date is skipped
  const isDateSkipped = (date: Date) => {
    const dateStr = date.toISOString().split('T')[0];
    return scheduleOverrides?.some(o => 
      o.original_date === dateStr && o.moved_to_date === null
    );
  };
  
  // Handle skip/undo skip
  const handleSkipDay = async (date: Date) => {
    if (!activeSplit?.id) return;
    
    if (isDateSkipped(date)) {
      await undoSkipMutation.mutateAsync({ splitId: activeSplit.id, date });
    } else {
      await skipDayMutation.mutateAsync({ splitId: activeSplit.id, date });
    }
  };
  
  // Handle swap
  const handleSwapClick = (date: Date) => {
    if (!activeSplit?.id) return;
    
    if (!swapFirstDate) {
      setSwapFirstDate(date);
    } else {
      // Perform swap
      swapDaysMutation.mutate({ 
        splitId: activeSplit.id, 
        date1: swapFirstDate, 
        date2: date 
      });
      setSwapFirstDate(null);
      setSwapMode(false);
    }
  };

  const handleCopyPreset = async (preset: GymSplit) => {
    if (!preset.id) return;
    
    setCopyingPresetId(preset.id);
    
    try {
      await activateSplitMutation.mutateAsync(preset.id);
      setActiveTab('schedule');
      setSuccessMessage(`"${preset.name}" is now your active program!`);
      setTimeout(() => setSuccessMessage(null), 4000);
    } catch (err) {
      console.error('Failed to copy preset:', err);
      alert('Failed to copy template. Please try again.');
    } finally {
      setCopyingPresetId(null);
    }
  };

  const handleSetActive = async (splitId: string) => {
    try {
      await activateSplitMutation.mutateAsync(splitId);
    } catch (err) {
      console.error('Failed to activate split:', err);
    }
  };

  const handleDeleteSplit = async (splitId: string) => {
    try {
      await deleteSplitMutation.mutateAsync(splitId);
    } catch (err) {
      console.error('Failed to delete split:', err);
    }
  };

  const getWeekDates = () => {
    return DAYS.map((_, index) => {
      const date = new Date(currentWeekStart);
      date.setDate(currentWeekStart.getDate() + index);
      return date;
    });
  };

  const isToday = (date: Date) => {
    const today = new Date();
    return date.toDateString() === today.toDateString();
  };

  const getTodayWorkout = () => {
    if (!activeSplit?.days) return null;
    const dayIndex = new Date().getDay() === 0 ? 6 : new Date().getDay() - 1;
    return (activeSplit.days as SplitDay[]).find(d => d.day === dayIndex);
  };

  const todayWorkout = getTodayWorkout();
  const weekDates = getWeekDates();
  const activeSplitDays = transformSplitDays(activeSplit?.days);

  if (!user) {
    return (
      <div className="flex items-center justify-center h-[50vh]">
        <Loader2 className="size-8 animate-spin text-muted-foreground" />
      </div>
    );
  }

  return (
    <div className="space-y-8 pb-8">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Programs</h1>
          <p className="text-sm text-muted-foreground mt-0.5">
            Manage your workout schedule
          </p>
        </div>
        <Link href="/program/new">
          <Button className="gap-2 shadow-sm">
            <Plus className="size-4" /> New Program
          </Button>
        </Link>
      </div>

      {/* Success Toast */}
      {successMessage && (
        <div className="fixed top-20 right-4 bg-green-500 text-white px-4 py-3 rounded-lg shadow-lg flex items-center gap-2 animate-slide-in-down z-50">
          <Check className="size-5" />
          <span className="font-medium">{successMessage}</span>
        </div>
      )}

      <Tabs value={activeTab} onValueChange={setActiveTab} className="space-y-6">
        <TabsList className="bg-muted/50 p-1">
          <TabsTrigger value="schedule" className="gap-2 data-[state=active]:bg-white data-[state=active]:shadow-sm">
            <Calendar className="size-4" /> Schedule
          </TabsTrigger>
          <TabsTrigger value="programs" className="gap-2 data-[state=active]:bg-white data-[state=active]:shadow-sm">
            <Dumbbell className="size-4" /> My Programs
          </TabsTrigger>
          <TabsTrigger value="presets" className="gap-2 data-[state=active]:bg-white data-[state=active]:shadow-sm">
            <Copy className="size-4" /> Templates
          </TabsTrigger>
        </TabsList>

        {/* Schedule Tab */}
        <TabsContent value="schedule" className="space-y-6">
          {isLoadingSplits ? (
            <ScheduleSkeleton />
          ) : activeSplit ? (
            <>
              {/* Today's Workout - Clean Card */}
              {todayWorkout && !todayWorkout.is_rest && (
                <div className="card-hero rounded-lg p-5">
                  <div className="flex items-center justify-between">
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 mb-1">
                        <span className="text-white/60 text-xs uppercase tracking-wider">Today</span>
                        {inProgressWorkout && (
                          <span className="text-xs text-white/80">• In Progress</span>
                        )}
                      </div>
                      <h2 className="text-xl font-semibold mb-2 truncate">{todayWorkout.name}</h2>
                      <div className="text-sm text-white/60">
                        {todayWorkout.exercises?.length || 0} exercises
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
              )}

              {/* Rest Day Card */}
              {todayWorkout?.is_rest && (
                <Card className="border-dashed border-2 bg-muted/30">
                  <CardContent className="py-8 flex flex-col items-center text-center">
                    <div className="w-12 h-12 rounded-full bg-muted flex items-center justify-center mb-3">
                      <span className="text-2xl">😴</span>
                    </div>
                    <h3 className="font-semibold text-lg">Rest Day</h3>
                    <p className="text-sm text-muted-foreground mb-4">
                      Recovery is part of the process. Take it easy today!
                    </p>
                    <Link href="/workout">
                      <Button variant="outline" size="sm">
                        Train anyway
                      </Button>
                    </Link>
                  </CardContent>
                </Card>
              )}

              {/* Week View */}
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <h3 className="section-header">This Week</h3>
                  <div className="flex items-center gap-2">
                    {/* Swap mode toggle */}
                    <Button
                      variant={swapMode ? "default" : "outline"}
                      size="sm"
                      onClick={() => {
                        setSwapMode(!swapMode);
                        setSwapFirstDate(null);
                      }}
                      className="h-7 text-xs gap-1"
                    >
                      <ArrowLeftRight className="size-3" />
                      {swapMode ? (swapFirstDate ? 'Select 2nd day' : 'Select 1st day') : 'Swap Days'}
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-8 w-8"
                      onClick={() => {
                        const prev = new Date(currentWeekStart);
                        prev.setDate(prev.getDate() - 7);
                        setCurrentWeekStart(prev);
                      }}
                    >
                      <ChevronLeft className="size-4" />
                    </Button>
                    <span className="text-xs text-muted-foreground min-w-[140px] text-center">
                      {weekDates[0].toLocaleDateString('en-US', { month: 'short', day: 'numeric' })} - {weekDates[6].toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}
                    </span>
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-8 w-8"
                      onClick={() => {
                        const next = new Date(currentWeekStart);
                        next.setDate(next.getDate() + 7);
                        setCurrentWeekStart(next);
                      }}
                    >
                      <ChevronRight className="size-4" />
                    </Button>
                  </div>
                </div>

                {/* Calendar Grid - Clean */}
                <div className="grid grid-cols-7 gap-2">
                  {weekDates.map((date, index) => {
                    const daySchedule = activeSplitDays.find(d => DAYS.indexOf(d.dayName) === index) ||
                      (activeSplit.days as SplitDay[])?.find(d => d.day === index);
                    const today = isToday(date);
                    const isRest = daySchedule?.is_rest;
                    const skipped = isDateSkipped(date);
                    const isSwapSelected = swapFirstDate?.toDateString() === date.toDateString();
                    
                    return (
                      <div
                        key={date.toISOString()}
                        onClick={() => swapMode && handleSwapClick(date)}
                        className={cn(
                          "relative rounded-lg p-3 border transition-colors",
                          today ? "bg-primary border-transparent" : "bg-white hover:bg-muted/50",
                          skipped && "opacity-50 line-through",
                          swapMode && "cursor-pointer",
                          isSwapSelected && "ring-2 ring-primary",
                          "group"
                        )}
                      >
                        {/* Skip indicator */}
                        {skipped && (
                          <div className="absolute top-1 right-1">
                            <span className="text-[9px] bg-destructive/10 text-destructive px-1 rounded">Skip</span>
                          </div>
                        )}
                        
                        {/* Day header */}
                        <div className="text-center mb-2">
                          <div className={cn(
                            "text-[10px] font-medium uppercase",
                            today ? "text-white/60" : "text-muted-foreground"
                          )}>
                            {DAY_ABBREV[index]}
                          </div>
                          <div className={cn(
                            "text-lg font-semibold",
                            today ? "text-white" : isRest ? "text-muted-foreground" : ""
                          )}>
                            {date.getDate()}
                          </div>
                        </div>
                        
                        {/* Workout info */}
                        <div className="text-center">
                          {isRest ? (
                            <span className={cn("text-xs", today ? "text-white/50" : "text-muted-foreground")}>Rest</span>
                          ) : daySchedule ? (
                            <div>
                              <div className={cn(
                                "text-xs font-medium truncate",
                                today ? "text-white" : ""
                              )}>
                                {daySchedule.name?.split(' ')[0]}
                              </div>
                            </div>
                          ) : (
                            <span className="text-xs text-muted-foreground">—</span>
                          )}
                        </div>

                        {/* Hover actions (non-swap mode) */}
                        {!swapMode && !isRest && daySchedule && (
                          <div className="absolute inset-0 flex flex-col items-center justify-center opacity-0 group-hover:opacity-100 bg-background/95 rounded-lg transition-opacity gap-1">
                            {!skipped ? (
                              <>
                                <Link href={`/workout?name=${encodeURIComponent(daySchedule.name)}`}>
                                  <Button size="sm" variant="outline" className="gap-1.5 h-7 text-xs">
                                    <Play className="size-3" /> Start
                                  </Button>
                                </Link>
                                <Button 
                                  size="sm" 
                                  variant="ghost" 
                                  className="gap-1 h-6 text-[10px] text-muted-foreground"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    handleSkipDay(date);
                                  }}
                                >
                                  <X className="size-3" /> Skip
                                </Button>
                              </>
                            ) : (
                              <Button 
                                size="sm" 
                                variant="outline" 
                                className="gap-1 h-7 text-xs"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  handleSkipDay(date);
                                }}
                              >
                                <Undo2 className="size-3" /> Undo Skip
                              </Button>
                            )}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Active Program Summary */}
              <Card className="border">
                <CardHeader className="pb-3">
                  <div className="flex items-center justify-between">
                    <div>
                      <CardTitle className="text-base">{activeSplit.name}</CardTitle>
                      <p className="text-xs text-muted-foreground">Active Program</p>
                    </div>
                    <span className="text-xs text-muted-foreground">Active</span>
                  </div>
                </CardHeader>
                {activeSplit.description && (
                  <CardContent className="pt-0">
                    <p className="text-sm text-muted-foreground leading-relaxed">
                      {activeSplit.description}
                    </p>
                  </CardContent>
                )}
              </Card>
            </>
          ) : (
            <EmptySchedule />
          )}
        </TabsContent>

        {/* My Programs Tab */}
        <TabsContent value="programs" className="space-y-4">
          {isLoadingSplits ? (
            <ProgramsSkeleton />
          ) : !splits || splits.length === 0 ? (
            <EmptyPrograms />
          ) : (
            <div className="space-y-3">
              {splits.map(split => (
                <Card 
                  key={split.id} 
                  className={cn(
                    "border transition-colors",
                    split.is_active && "bg-muted/30"
                  )}
                >
                  <CardContent className="p-4">
                    <div className="flex items-start justify-between gap-4">
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2">
                          <h3 className="font-medium truncate">{split.name}</h3>
                          {split.is_active && (
                            <span className="text-xs text-muted-foreground">Active</span>
                          )}
                        </div>
                        {split.description && (
                          <p className="text-sm text-muted-foreground mt-0.5 line-clamp-2">
                            {split.description}
                          </p>
                        )}
                        
                        {/* Days preview - simplified */}
                        <div className="flex gap-1 mt-3">
                          {DAYS.map((dayName, index) => {
                            const day = (split.days as SplitDay[])?.find(d => d.day === index);
                            return (
                              <div 
                                key={dayName}
                                className={cn(
                                  "w-7 h-7 rounded text-[10px] font-medium flex items-center justify-center border",
                                  day?.is_rest 
                                    ? "text-muted-foreground" 
                                    : "bg-primary text-white"
                                )}
                                title={day?.is_rest ? 'Rest' : day?.name || dayName}
                              >
                                {dayName.charAt(0)}
                              </div>
                            );
                          })}
                        </div>
                      </div>
                      
                      <div className="flex items-center gap-2">
                        {split.id && (
                          <Link href={`/program/${split.id}/edit`}>
                            <Button 
                              variant="ghost"
                              size="icon"
                              className="h-8 w-8 text-muted-foreground hover:text-foreground"
                            >
                              <Pencil className="size-4" />
                            </Button>
                          </Link>
                        )}
                        {!split.is_active && split.id && (
                          <Button 
                            variant="outline"
                            size="sm"
                            onClick={() => handleSetActive(split.id!)}
                            disabled={activateSplitMutation.isPending}
                            className="h-8"
                          >
                            {activateSplitMutation.isPending ? (
                              <Loader2 className="size-4 animate-spin" />
                            ) : (
                              'Activate'
                            )}
                          </Button>
                        )}
                        {split.id && (
                          <Button 
                            variant="ghost"
                            size="icon"
                            className="h-8 w-8 text-muted-foreground hover:text-destructive"
                            onClick={() => handleDeleteSplit(split.id!)}
                            disabled={deleteSplitMutation.isPending}
                          >
                            {deleteSplitMutation.isPending ? (
                              <Loader2 className="size-4 animate-spin" />
                            ) : (
                              <Trash2 className="size-4" />
                            )}
                          </Button>
                        )}
                      </div>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </TabsContent>

        {/* Preset Templates Tab */}
        <TabsContent value="presets" className="space-y-4">
          <p className="text-sm text-muted-foreground">
            Choose from popular workout splits designed by fitness experts.
          </p>
          
          {isLoadingPresets ? (
            <ProgramsSkeleton />
          ) : !presetSplits || presetSplits.length === 0 ? (
            <EmptyTemplates />
          ) : (
            <div className="grid gap-3 md:grid-cols-2">
              {presetSplits.map(preset => (
                <Card 
                  key={preset.id || preset.name} 
                  className="border group"
                >
                  <CardContent className="p-4">
                    <div className="flex items-start justify-between mb-3">
                      <div>
                        <h3 className="font-medium">{preset.name}</h3>
                        <p className="text-xs text-muted-foreground">
                          {(preset.days as SplitDay[])?.filter(d => !d.is_rest).length || 0} training days
                        </p>
                      </div>
                      <Button 
                        size="sm"
                        variant="outline"
                        onClick={() => handleCopyPreset(preset)} 
                        disabled={copyingPresetId === preset.id || activateSplitMutation.isPending}
                        className="h-8"
                      >
                        {copyingPresetId === preset.id ? (
                          <Loader2 className="size-4 animate-spin" />
                        ) : (
                          'Use'
                        )}
                      </Button>
                    </div>
                    
                    {preset.description && (
                      <p className="text-sm text-muted-foreground mb-3 line-clamp-2">
                        {preset.description}
                      </p>
                    )}
                    
                    {/* Days grid - simplified */}
                    <div className="flex gap-1">
                      {DAYS.map((dayName, index) => {
                        const day = (preset.days as SplitDay[])?.find(d => d.day === index);
                        return (
                          <div 
                            key={dayName}
                            className={cn(
                              "w-7 h-7 rounded text-[10px] font-medium flex items-center justify-center border",
                              day?.is_rest 
                                ? "text-muted-foreground" 
                                : "bg-primary text-white"
                            )}
                          >
                            {dayName.charAt(0)}
                          </div>
                        );
                      })}
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </TabsContent>
      </Tabs>
    </div>
  );
}

// Skeleton Components
function ScheduleSkeleton() {
  return (
    <div className="space-y-6 animate-pulse">
      <div className="h-40 bg-muted rounded-xl" />
      <div className="grid grid-cols-7 gap-2">
        {[...Array(7)].map((_, i) => (
          <div key={i} className="h-28 bg-muted rounded-xl" />
        ))}
      </div>
    </div>
  );
}

function ProgramsSkeleton() {
  return (
    <div className="space-y-3 animate-pulse">
      {[1, 2].map(i => (
        <div key={i} className="h-32 bg-muted rounded-xl" />
      ))}
    </div>
  );
}

// Empty States
function EmptySchedule() {
  return (
    <Card className="border-dashed border-2">
      <CardContent className="flex flex-col items-center justify-center py-16 text-center">
        <div className="w-16 h-16 rounded-full bg-muted flex items-center justify-center mb-4">
          <Calendar className="size-8 text-muted-foreground" />
        </div>
        <h3 className="font-semibold text-lg mb-1">No Active Program</h3>
        <p className="text-sm text-muted-foreground mb-6 max-w-sm">
          Select a program from templates or create your own to see your weekly schedule
        </p>
        <div className="flex gap-3">
          <Link href="/program/new">
            <Button variant="outline" className="gap-2">
              <Plus className="size-4" /> Create Custom
            </Button>
          </Link>
        </div>
      </CardContent>
    </Card>
  );
}

function EmptyPrograms() {
  return (
    <Card className="border-dashed border-2">
      <CardContent className="flex flex-col items-center justify-center py-16 text-center">
        <div className="w-16 h-16 rounded-full bg-muted flex items-center justify-center mb-4">
          <Dumbbell className="size-8 text-muted-foreground" />
        </div>
        <h3 className="font-semibold text-lg mb-1">No Programs Yet</h3>
        <p className="text-sm text-muted-foreground mb-6 max-w-sm">
          Create your own program or choose from preset templates
        </p>
        <Link href="/program/new">
          <Button className="gap-2">
            <Plus className="size-4" /> Create Program
          </Button>
        </Link>
      </CardContent>
    </Card>
  );
}

function EmptyTemplates() {
  return (
    <Card className="border-dashed border-2">
      <CardContent className="flex flex-col items-center justify-center py-16 text-center">
        <div className="w-16 h-16 rounded-full bg-muted flex items-center justify-center mb-4">
          <Copy className="size-8 text-muted-foreground" />
        </div>
        <h3 className="font-semibold text-lg mb-1">No Templates Available</h3>
        <p className="text-sm text-muted-foreground max-w-sm">
          Preset templates will appear here once configured
        </p>
      </CardContent>
    </Card>
  );
}
