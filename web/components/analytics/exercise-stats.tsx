'use client';

import { useState, useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { cn } from '@/lib/utils';
import {
  LineChart,
  Line,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Area,
  AreaChart,
} from 'recharts';
import {
  Dumbbell,
  Trophy,
  TrendingUp,
  TrendingDown,
  Calendar,
  Target,
  Loader2,
  Hash,
  Repeat,
  Award,
  Clock,
} from 'lucide-react';
import { useAuth } from '@/lib/auth-context';
import { api } from '@/lib/api-client';

type TimeRange = '30' | '90' | '180' | '365' | 'all';

interface ExerciseOption {
  name: string;
  count: number;
}

interface ProgressDataPoint {
  date: string;
  maxWeight: number;
  totalVolume: number;
  totalReps: number;
  totalSets: number;
}

interface ExerciseStats {
  maxWeight: number;
  totalSessions: number;
  totalSets: number;
  avgReps: number;
  progressPercent: number;
  estimated1RM: number;
}

interface PRRecord {
  id: string;
  weightKg: number;
  reps: number;
  date: string;
  estimated1RM: number;
}

interface SessionSet {
  weightKg: number;
  reps: number;
  isPR: boolean;
}

interface ExerciseSession {
  date: string;
  sets: SessionSet[];
}

interface TopExercise {
  name: string;
  maxWeight: number;
  totalSessions: number;
  totalSets: number;
  progressPercent: number;
}

export function ExerciseStatsView() {
  const { user, isLoading: authLoading } = useAuth();
  const [selectedExercise, setSelectedExercise] = useState<string | null>(null);
  const [timeRange, setTimeRange] = useState<TimeRange>('90');

  // Fetch available exercises
  const { data: exercises = [], isLoading: loadingExercises } = useQuery({
    queryKey: ['exercise-options'],
    queryFn: async () => {
      const sets = await api.get<any[]>('/api/workouts/sets', { limit: 10000 });
      
      // Count sets per exercise
      const exerciseCounts = new Map<string, number>();
      sets.forEach((set: any) => {
        const name = set.exercise_name;
        exerciseCounts.set(name, (exerciseCounts.get(name) || 0) + 1);
      });
      
      return Array.from(exerciseCounts.entries())
        .map(([name, count]) => ({ name, count }))
        .sort((a, b) => b.count - a.count) as ExerciseOption[];
    },
    enabled: !authLoading && !!user,
    staleTime: 1000 * 60 * 5,
  });

  // Calculate date range
  const dateRange = useMemo(() => {
    const end = new Date();
    let start: Date | null = null;
    
    if (timeRange !== 'all') {
      const days = parseInt(timeRange);
      start = new Date();
      start.setDate(start.getDate() - days);
    }
    
    return {
      start_date: start?.toISOString().split('T')[0],
      end_date: end.toISOString().split('T')[0],
    };
  }, [timeRange]);

  // Fetch exercise data
  const { data: exerciseData, isLoading: loadingData } = useQuery({
    queryKey: ['exercise-stats', selectedExercise, timeRange],
    queryFn: async () => {
      if (!selectedExercise) return null;
      
      const sets = await api.get<any[]>('/api/workouts/sets', {
        exercise_name: selectedExercise,
        ...(dateRange.start_date && { start_date: dateRange.start_date }),
        end_date: dateRange.end_date,
        limit: 5000,
      });

      // Filter out warmup sets
      const workingSets = sets.filter((s: any) => !s.is_warmup);
      
      // Group by date
      const dataByDate = new Map<string, any[]>();
      workingSets.forEach((set: any) => {
        const date = set.created_at?.split('T')[0] || '';
        if (!dataByDate.has(date)) {
          dataByDate.set(date, []);
        }
        dataByDate.get(date)!.push(set);
      });
      
      // Create progress data
      const progressData: ProgressDataPoint[] = Array.from(dataByDate.entries())
        .sort((a, b) => a[0].localeCompare(b[0]))
        .map(([date, sets]) => ({
          date,
          maxWeight: Math.max(...sets.map((s: any) => s.weight_kg || 0)),
          totalVolume: sets.reduce((sum: number, s: any) => sum + (s.weight_kg || 0) * (s.reps || 0), 0),
          totalReps: sets.reduce((sum: number, s: any) => sum + (s.reps || 0), 0),
          totalSets: sets.length,
        }));
      
      // Calculate stats
      const stats: ExerciseStats = {
        maxWeight: Math.max(...workingSets.map((s: any) => s.weight_kg || 0), 0),
        totalSessions: dataByDate.size,
        totalSets: workingSets.length,
        avgReps: workingSets.length > 0 
          ? workingSets.reduce((sum: number, s: any) => sum + (s.reps || 0), 0) / workingSets.length 
          : 0,
        progressPercent: progressData.length >= 2
          ? ((progressData[progressData.length - 1].maxWeight - progressData[0].maxWeight) / progressData[0].maxWeight) * 100
          : 0,
        estimated1RM: 0,
      };
      
      // Calculate estimated 1RM (Brzycki formula)
      let best1RM = 0;
      workingSets.forEach((set: any) => {
        if (set.weight_kg && set.reps) {
          const e1rm = set.reps === 1 
            ? set.weight_kg 
            : set.weight_kg * (36 / (37 - set.reps));
          best1RM = Math.max(best1RM, e1rm);
        }
      });
      stats.estimated1RM = best1RM;
      
      // Get PRs
      const prSets = workingSets.filter((s: any) => s.is_pr);
      const personalRecords: PRRecord[] = prSets
        .map((set: any) => ({
          id: set.id,
          weightKg: set.weight_kg || 0,
          reps: set.reps || 0,
          date: set.created_at?.split('T')[0] || '',
          estimated1RM: set.reps === 1 
            ? set.weight_kg 
            : (set.weight_kg || 0) * (36 / (37 - (set.reps || 1))),
        }))
        .sort((a, b) => b.date.localeCompare(a.date));
      
      // Get recent sessions
      const sessionsByWorkout = new Map<string, { date: string; sets: SessionSet[] }>();
      workingSets.forEach((set: any) => {
        const workoutId = set.workout_id;
        if (!sessionsByWorkout.has(workoutId)) {
          sessionsByWorkout.set(workoutId, {
            date: set.created_at?.split('T')[0] || '',
            sets: [],
          });
        }
        sessionsByWorkout.get(workoutId)!.sets.push({
          weightKg: set.weight_kg || 0,
          reps: set.reps || 0,
          isPR: set.is_pr || false,
        });
      });
      
      const recentSessions: ExerciseSession[] = Array.from(sessionsByWorkout.values())
        .sort((a, b) => b.date.localeCompare(a.date))
        .slice(0, 5);
      
      return {
        progressData,
        stats,
        personalRecords,
        recentSessions,
      };
    },
    enabled: !!selectedExercise,
    staleTime: 1000 * 60 * 5,
  });

  // Fetch top exercises
  const { data: topExercises = [], isLoading: loadingTop } = useQuery({
    queryKey: ['top-exercises'],
    queryFn: async () => {
      const sets = await api.get<any[]>('/api/workouts/sets', { limit: 10000 });
      
      // Group by exercise
      const exerciseData = new Map<string, any[]>();
      sets.filter((s: any) => !s.is_warmup).forEach((set: any) => {
        const name = set.exercise_name;
        if (!exerciseData.has(name)) {
          exerciseData.set(name, []);
        }
        exerciseData.get(name)!.push(set);
      });
      
      return Array.from(exerciseData.entries())
        .map(([name, sets]) => {
          const sortedByDate = [...sets].sort((a, b) => 
            (a.created_at || '').localeCompare(b.created_at || '')
          );
          const firstWeight = sortedByDate[0]?.weight_kg || 0;
          const lastWeight = sortedByDate[sortedByDate.length - 1]?.weight_kg || 0;
          
          return {
            name,
            maxWeight: Math.max(...sets.map((s: any) => s.weight_kg || 0)),
            totalSessions: new Set(sets.map((s: any) => s.workout_id)).size,
            totalSets: sets.length,
            progressPercent: firstWeight > 0 ? ((lastWeight - firstWeight) / firstWeight) * 100 : 0,
          };
        })
        .sort((a, b) => b.totalSets - a.totalSets)
        .slice(0, 10) as TopExercise[];
    },
    enabled: !authLoading && !!user && !selectedExercise,
    staleTime: 1000 * 60 * 5,
  });

  if (loadingExercises || authLoading) {
    return (
      <div className="flex items-center justify-center py-12">
        <Loader2 className="size-8 animate-spin text-muted-foreground" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Exercise Selector and Time Range */}
      <div className="flex flex-col sm:flex-row gap-4">
        <div className="flex-1">
          <label className="text-sm text-muted-foreground mb-2 block">Select Exercise</label>
          <Select 
            value={selectedExercise || ''} 
            onValueChange={(v) => setSelectedExercise(v || null)}
          >
            <SelectTrigger>
              <SelectValue placeholder="Choose an exercise to analyze" />
            </SelectTrigger>
            <SelectContent>
              {exercises.map((ex) => (
                <SelectItem key={ex.name} value={ex.name}>
                  <span className="flex items-center justify-between w-full">
                    {ex.name}
                    <Badge variant="secondary" className="ml-2 text-xs">
                      {ex.count} sets
                    </Badge>
                  </span>
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        
        <div>
          <label className="text-sm text-muted-foreground mb-2 block">Time Range</label>
          <Select value={timeRange} onValueChange={(v) => setTimeRange(v as TimeRange)}>
            <SelectTrigger className="w-[140px]">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="30">1 Month</SelectItem>
              <SelectItem value="90">3 Months</SelectItem>
              <SelectItem value="180">6 Months</SelectItem>
              <SelectItem value="365">1 Year</SelectItem>
              <SelectItem value="all">All Time</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </div>

      {selectedExercise ? (
        loadingData ? (
          <div className="flex items-center justify-center py-12">
            <Loader2 className="size-8 animate-spin text-muted-foreground" />
          </div>
        ) : exerciseData && exerciseData.progressData.length > 0 ? (
          <>
            {/* Weight Progress Chart */}
            <Card>
              <CardHeader>
                <div className="flex items-center justify-between">
                  <CardTitle className="text-base">Weight Progress</CardTitle>
                  <div className="text-sm text-muted-foreground">
                    Max: <span className="font-semibold text-foreground">{exerciseData.stats.maxWeight.toFixed(1)} kg</span>
                  </div>
                </div>
              </CardHeader>
              <CardContent>
                <div className="h-[250px]">
                  <ResponsiveContainer width="100%" height="100%">
                    <AreaChart data={exerciseData.progressData}>
                      <defs>
                        <linearGradient id="weightGradientEx" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="5%" stopColor="hsl(var(--primary))" stopOpacity={0.3} />
                          <stop offset="95%" stopColor="hsl(var(--primary))" stopOpacity={0.05} />
                        </linearGradient>
                      </defs>
                      <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                      <XAxis
                        dataKey="date"
                        stroke="hsl(var(--muted-foreground))"
                        fontSize={12}
                        tickFormatter={(value) => new Date(value).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}
                      />
                      <YAxis
                        stroke="hsl(var(--muted-foreground))"
                        fontSize={12}
                        domain={['auto', 'auto']}
                        unit=" kg"
                      />
                      <Tooltip
                        contentStyle={{
                          backgroundColor: 'hsl(var(--card))',
                          border: '1px solid hsl(var(--border))',
                          borderRadius: '8px',
                        }}
                        formatter={(value: number) => [`${value.toFixed(1)} kg`, 'Max Weight']}
                        labelFormatter={(label) => new Date(label).toLocaleDateString('en-US', { 
                          weekday: 'short', month: 'short', day: 'numeric' 
                        })}
                      />
                      <Area
                        type="monotone"
                        dataKey="maxWeight"
                        stroke="hsl(var(--primary))"
                        strokeWidth={2}
                        fill="url(#weightGradientEx)"
                        dot={{ fill: 'hsl(var(--primary))', strokeWidth: 0, r: 3 }}
                        activeDot={{ r: 5, fill: 'hsl(var(--primary))' }}
                      />
                    </AreaChart>
                  </ResponsiveContainer>
                </div>
              </CardContent>
            </Card>

            {/* Volume Progress Chart */}
            <Card>
              <CardHeader>
                <div className="flex items-center justify-between">
                  <CardTitle className="text-base">Volume Progress</CardTitle>
                  <div className="text-xs text-muted-foreground">Sets × Reps × Weight</div>
                </div>
              </CardHeader>
              <CardContent>
                <div className="h-[180px]">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={exerciseData.progressData}>
                      <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                      <XAxis
                        dataKey="date"
                        stroke="hsl(var(--muted-foreground))"
                        fontSize={12}
                        tickFormatter={(value) => new Date(value).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}
                      />
                      <YAxis
                        stroke="hsl(var(--muted-foreground))"
                        fontSize={12}
                        tickFormatter={(value) => value >= 1000 ? `${(value / 1000).toFixed(0)}k` : value.toString()}
                      />
                      <Tooltip
                        contentStyle={{
                          backgroundColor: 'hsl(var(--card))',
                          border: '1px solid hsl(var(--border))',
                          borderRadius: '8px',
                        }}
                        formatter={(value: number) => [`${value.toLocaleString()} kg`, 'Volume']}
                      />
                      <Bar
                        dataKey="totalVolume"
                        fill="hsl(217, 91%, 60%)"
                        radius={[4, 4, 0, 0]}
                        opacity={0.8}
                      />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </CardContent>
            </Card>

            {/* Stats Grid */}
            <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4">
              <StatCard
                icon={Trophy}
                iconColor="text-yellow-500"
                label="Best Weight"
                value={`${exerciseData.stats.maxWeight.toFixed(1)} kg`}
              />
              <StatCard
                icon={Calendar}
                iconColor="text-blue-500"
                label="Sessions"
                value={exerciseData.stats.totalSessions.toString()}
              />
              <StatCard
                icon={Hash}
                iconColor="text-purple-500"
                label="Total Sets"
                value={exerciseData.stats.totalSets.toString()}
              />
              <StatCard
                icon={Repeat}
                iconColor="text-orange-500"
                label="Avg Reps"
                value={exerciseData.stats.avgReps.toFixed(1)}
              />
              <StatCard
                icon={exerciseData.stats.progressPercent >= 0 ? TrendingUp : TrendingDown}
                iconColor={exerciseData.stats.progressPercent >= 0 ? "text-green-500" : "text-red-500"}
                label="Progress"
                value={`${exerciseData.stats.progressPercent >= 0 ? '+' : ''}${exerciseData.stats.progressPercent.toFixed(0)}%`}
                valueColor={exerciseData.stats.progressPercent >= 0 ? "text-green-600" : "text-red-600"}
              />
              <StatCard
                icon={Target}
                iconColor="text-primary"
                label="Est. 1RM"
                value={`${exerciseData.stats.estimated1RM.toFixed(1)} kg`}
              />
            </div>

            {/* Personal Records */}
            {exerciseData.personalRecords.length > 0 && (
              <Card>
                <CardHeader>
                  <CardTitle className="text-base flex items-center gap-2">
                    <Trophy className="size-4 text-yellow-500" />
                    Personal Records
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-3">
                  {exerciseData.personalRecords.slice(0, 5).map((pr) => (
                    <div 
                      key={pr.id} 
                      className="flex items-center justify-between p-3 rounded-lg bg-muted/50"
                    >
                      <div>
                        <div className="font-medium">
                          {pr.weightKg.toFixed(1)} kg × {pr.reps} reps
                        </div>
                        <div className="text-xs text-muted-foreground">
                          {new Date(pr.date).toLocaleDateString('en-US', { 
                            month: 'short', day: 'numeric', year: 'numeric' 
                          })}
                        </div>
                      </div>
                      <div className="text-right">
                        <div className="text-xs text-muted-foreground">Est. 1RM</div>
                        <div className="font-medium text-primary">
                          {pr.estimated1RM.toFixed(1)} kg
                        </div>
                      </div>
                    </div>
                  ))}
                </CardContent>
              </Card>
            )}

            {/* Recent Sessions */}
            {exerciseData.recentSessions.length > 0 && (
              <Card>
                <CardHeader>
                  <CardTitle className="text-base">Recent Sessions</CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                  {exerciseData.recentSessions.map((session, idx) => (
                    <div key={idx} className="space-y-2">
                      <div className="flex items-center justify-between">
                        <span className="text-sm font-medium">
                          {new Date(session.date).toLocaleDateString('en-US', { 
                            weekday: 'short', month: 'short', day: 'numeric' 
                          })}
                        </span>
                        <span className="text-xs text-muted-foreground">
                          {session.sets.length} sets
                        </span>
                      </div>
                      <div className="flex flex-wrap gap-2">
                        {session.sets.map((set, setIdx) => (
                          <div
                            key={setIdx}
                            className={cn(
                              "px-3 py-1.5 rounded-md text-sm",
                              set.isPR 
                                ? "bg-yellow-500/10 border border-yellow-500/30" 
                                : "bg-muted"
                            )}
                          >
                            <span className="font-medium">{set.weightKg.toFixed(0)}</span>
                            <span className="text-muted-foreground"> × {set.reps}</span>
                            {set.isPR && (
                              <Trophy className="inline size-3 ml-1 text-yellow-500" />
                            )}
                          </div>
                        ))}
                      </div>
                    </div>
                  ))}
                </CardContent>
              </Card>
            )}
          </>
        ) : (
          <Card>
            <CardContent className="flex flex-col items-center justify-center py-12 text-center">
              <Dumbbell className="size-12 text-muted-foreground/50 mb-4" />
              <h3 className="font-medium">No Data Yet</h3>
              <p className="text-sm text-muted-foreground">
                Start logging {selectedExercise} to see your progress
              </p>
            </CardContent>
          </Card>
        )
      ) : (
        /* Top Exercises Overview */
        <div className="space-y-4">
          <h3 className="font-medium">Your Top Exercises</h3>
          
          {loadingTop ? (
            <div className="flex items-center justify-center py-8">
              <Loader2 className="size-6 animate-spin text-muted-foreground" />
            </div>
          ) : topExercises.length === 0 ? (
            <Card>
              <CardContent className="flex flex-col items-center justify-center py-12 text-center">
                <Dumbbell className="size-12 text-muted-foreground/50 mb-4" />
                <h3 className="font-medium">No Exercise Data</h3>
                <p className="text-sm text-muted-foreground">
                  Start logging workouts to see your top exercises
                </p>
              </CardContent>
            </Card>
          ) : (
            <div className="grid gap-4 md:grid-cols-2">
              {topExercises.map((exercise) => (
                <Card 
                  key={exercise.name} 
                  className="cursor-pointer hover:bg-muted/50 transition-colors"
                  onClick={() => setSelectedExercise(exercise.name)}
                >
                  <CardContent className="p-4">
                    <div className="flex items-start justify-between">
                      <div className="space-y-1">
                        <h4 className="font-medium">{exercise.name}</h4>
                        <p className="text-xs text-muted-foreground">
                          {exercise.totalSessions} sessions • {exercise.totalSets} total sets
                        </p>
                      </div>
                      <div className="text-right">
                        <div className="text-lg font-semibold text-primary">
                          {exercise.maxWeight.toFixed(1)} kg
                        </div>
                        <div className="text-xs text-muted-foreground">best</div>
                      </div>
                    </div>
                    {exercise.progressPercent !== 0 && (
                      <div className="mt-3 flex items-center gap-1">
                        {exercise.progressPercent > 0 ? (
                          <TrendingUp className="size-3 text-green-500" />
                        ) : (
                          <TrendingDown className="size-3 text-red-500" />
                        )}
                        <span className={cn(
                          "text-xs",
                          exercise.progressPercent > 0 ? "text-green-600" : "text-red-600"
                        )}>
                          {exercise.progressPercent > 0 ? '+' : ''}{exercise.progressPercent.toFixed(0)}% from first session
                        </span>
                      </div>
                    )}
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

// Helper component
function StatCard({
  icon: Icon,
  iconColor,
  label,
  value,
  valueColor,
}: {
  icon: React.ElementType;
  iconColor: string;
  label: string;
  value: string;
  valueColor?: string;
}) {
  return (
    <Card>
      <CardContent className="p-4">
        <div className="flex items-center gap-2 mb-2">
          <Icon className={cn("size-4", iconColor)} />
          <span className="text-xs text-muted-foreground">{label}</span>
        </div>
        <div className={cn("text-xl font-semibold", valueColor)}>{value}</div>
      </CardContent>
    </Card>
  );
}

