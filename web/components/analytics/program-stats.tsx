'use client';

import { useState, useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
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
  Calendar,
  Scale,
  Dumbbell,
  Trophy,
  TrendingUp,
  TrendingDown,
  Clock,
  Target,
  Loader2,
  ChevronRight,
} from 'lucide-react';
import { useAuth } from '@/lib/auth-context';
import { api } from '@/lib/api-config';

interface ProgramSummary {
  id: string;
  name: string;
  startDate: string;
  endDate: string | null;
  isActive: boolean;
  durationWeeks: number;
}

interface ProgramStats {
  startWeight: number | null;
  currentWeight: number | null;
  weightChange: number | null;
  totalWorkouts: number;
  plannedWorkouts: number;
  totalVolume: number;
  prsHit: number;
  avgWorkoutMinutes: number;
}

interface WeightDataPoint {
  date: string;
  weight_kg: number;
}

interface ExerciseProgress {
  name: string;
  startWeight: number;
  currentWeight: number;
  progressPercent: number;
  dataPoints: Array<{ date: string; weight: number }>;
}

interface WeeklyVolumePoint {
  week: string;
  volume: number;
}

export function ProgramStats() {
  const { user, isLoading: authLoading } = useAuth();
  const [selectedProgramId, setSelectedProgramId] = useState<string | null>(null);

  // Fetch programs/splits
  const { data: programs = [], isLoading: loadingPrograms } = useQuery({
    queryKey: ['programs'],
    queryFn: async () => {
      const response = await api.get<any[]>('/api/splits');
      // Include all splits, using creation date if no activation date
      return response.map((split: any) => {
        const startDate = split.activated_at || split.created_at;
        return {
          id: split.id,
          name: split.name,
          startDate,
          endDate: split.deactivated_at,
          isActive: split.is_active,
          durationWeeks: Math.max(1, Math.floor(
            (new Date(split.deactivated_at || new Date()).getTime() - new Date(startDate).getTime()) / (7 * 24 * 60 * 60 * 1000)
          )),
        };
      }).filter((p: any) => p.startDate) as ProgramSummary[];
    },
    enabled: !authLoading && !!user,
    staleTime: 1000 * 60 * 5,
  });

  // Get current program or selected one
  const currentProgram = useMemo(() => {
    if (selectedProgramId) {
      return programs.find(p => p.id === selectedProgramId);
    }
    return programs.find(p => p.isActive) || programs[0];
  }, [programs, selectedProgramId]);

  // Fetch program-specific stats
  const { data: programData, isLoading: loadingStats } = useQuery({
    queryKey: ['program-stats', currentProgram?.id],
    queryFn: async () => {
      if (!currentProgram) return null;
      
      const startDate = currentProgram.startDate.split('T')[0];
      const endDate = currentProgram.endDate?.split('T')[0] || new Date().toISOString().split('T')[0];
      
      // Fetch all data in parallel
      const [weights, workouts, sets] = await Promise.all([
        api.get<WeightDataPoint[]>('/api/weight', { start_date: startDate, end_date: endDate }),
        api.get<any[]>('/api/workouts', { start_date: startDate, end_date: endDate, limit: 100 }),
        api.get<any[]>('/api/workouts/sets', { start_date: startDate, end_date: endDate }),
      ]);

      // Calculate stats
      const stats: ProgramStats = {
        startWeight: weights[0]?.weight_kg ?? null,
        currentWeight: weights[weights.length - 1]?.weight_kg ?? null,
        weightChange: weights.length >= 2 
          ? weights[weights.length - 1].weight_kg - weights[0].weight_kg 
          : null,
        totalWorkouts: workouts.filter(w => w.ended_at).length,
        plannedWorkouts: currentProgram.durationWeeks * 5, // Assume 5 workout days
        totalVolume: sets.reduce((sum, s) => sum + (s.weight_kg || 0) * (s.reps || 0), 0),
        prsHit: sets.filter(s => s.is_pr).length,
        avgWorkoutMinutes: workouts.length > 0 
          ? Math.round(workouts.reduce((sum, w) => sum + (w.duration_minutes || 0), 0) / workouts.length)
          : 0,
      };

      // Weight trend data
      const weightData: WeightDataPoint[] = weights;

      // Exercise progress
      const exerciseMap = new Map<string, Array<{ date: string; weight: number }>>();
      sets.forEach((set: any) => {
        if (!set.is_warmup) {
          const name = set.exercise_name;
          if (!exerciseMap.has(name)) {
            exerciseMap.set(name, []);
          }
          exerciseMap.get(name)!.push({
            date: set.created_at?.split('T')[0] || '',
            weight: set.weight_kg || 0,
          });
        }
      });

      const exerciseProgress: ExerciseProgress[] = Array.from(exerciseMap.entries())
        .map(([name, points]) => {
          const sorted = points.sort((a, b) => a.date.localeCompare(b.date));
          const firstWeek = sorted.slice(0, 7).map(p => p.weight);
          const lastWeek = sorted.slice(-7).map(p => p.weight);
          const startWeight = Math.max(...firstWeek);
          const currentWeight = Math.max(...lastWeek);
          const progressPercent = startWeight > 0 ? ((currentWeight - startWeight) / startWeight) * 100 : 0;
          
          return {
            name,
            startWeight,
            currentWeight,
            progressPercent,
            dataPoints: sorted,
          };
        })
        .filter(e => e.progressPercent !== 0)
        .sort((a, b) => Math.abs(b.progressPercent) - Math.abs(a.progressPercent))
        .slice(0, 5);

      // Weekly volume
      const volumeByWeek = new Map<number, number>();
      const programStart = new Date(currentProgram.startDate);
      sets.forEach((set: any) => {
        const setDate = new Date(set.created_at);
        const weekNum = Math.floor((setDate.getTime() - programStart.getTime()) / (7 * 24 * 60 * 60 * 1000)) + 1;
        const volume = (set.weight_kg || 0) * (set.reps || 0);
        volumeByWeek.set(weekNum, (volumeByWeek.get(weekNum) || 0) + volume);
      });

      const weeklyVolume: WeeklyVolumePoint[] = Array.from(volumeByWeek.entries())
        .sort((a, b) => a[0] - b[0])
        .map(([week, volume]) => ({ week: `W${week}`, volume }));

      return {
        stats,
        weightData,
        exerciseProgress,
        weeklyVolume,
      };
    },
    enabled: !!currentProgram,
    staleTime: 1000 * 60 * 5,
  });

  if (loadingPrograms || authLoading) {
    return (
      <div className="flex items-center justify-center py-12">
        <Loader2 className="size-8 animate-spin text-muted-foreground" />
      </div>
    );
  }

  if (programs.length === 0) {
    return (
      <Card>
        <CardContent className="flex flex-col items-center justify-center py-12 text-center">
          <Calendar className="size-12 text-muted-foreground/50 mb-4" />
          <h3 className="font-medium">No Program History</h3>
          <p className="text-sm text-muted-foreground">
            Activate a workout split to start tracking your program progress
          </p>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-6">
      {/* Program Selector */}
      <div className="flex gap-2 overflow-x-auto pb-2">
        {programs.map(program => (
          <button
            key={program.id}
            onClick={() => setSelectedProgramId(program.id)}
            className={cn(
              "flex flex-col items-start px-4 py-2 rounded-lg transition-colors whitespace-nowrap",
              currentProgram?.id === program.id
                ? "bg-primary text-primary-foreground"
                : "bg-muted hover:bg-muted/80"
            )}
          >
            <span className="font-medium text-sm">{program.name}</span>
            <span className={cn(
              "text-xs",
              currentProgram?.id === program.id ? "text-primary-foreground/70" : "text-muted-foreground"
            )}>
              {new Date(program.startDate).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}
              {program.isActive ? ' - Present' : ` - ${new Date(program.endDate!).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}`}
            </span>
          </button>
        ))}
      </div>

      {loadingStats ? (
        <div className="flex items-center justify-center py-12">
          <Loader2 className="size-8 animate-spin text-muted-foreground" />
        </div>
      ) : programData && currentProgram && (
        <>
          {/* Program Overview */}
          <Card>
            <CardHeader>
              <div className="flex items-center justify-between">
                <div>
                  <CardTitle className="flex items-center gap-2">
                    {currentProgram.name}
                    {currentProgram.isActive && (
                      <Badge className="bg-green-500/10 text-green-600 hover:bg-green-500/20">
                        Active
                      </Badge>
                    )}
                  </CardTitle>
                  <CardDescription>
                    {currentProgram.durationWeeks} weeks • Started {new Date(currentProgram.startDate).toLocaleDateString()}
                  </CardDescription>
                </div>
              </div>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4">
                <StatCard
                  icon={Scale}
                  label="Start Weight"
                  value={programData.stats.startWeight ? `${programData.stats.startWeight.toFixed(1)} kg` : '—'}
                />
                <StatCard
                  icon={Scale}
                  label="Current"
                  value={programData.stats.currentWeight ? `${programData.stats.currentWeight.toFixed(1)} kg` : '—'}
                />
                <StatCard
                  icon={programData.stats.weightChange && programData.stats.weightChange >= 0 ? TrendingUp : TrendingDown}
                  label="Change"
                  value={programData.stats.weightChange ? `${programData.stats.weightChange >= 0 ? '+' : ''}${programData.stats.weightChange.toFixed(1)} kg` : '—'}
                  valueClassName={programData.stats.weightChange && programData.stats.weightChange >= 0 ? 'text-green-600' : 'text-red-600'}
                />
                <StatCard
                  icon={Dumbbell}
                  label="Workouts"
                  value={programData.stats.totalWorkouts.toString()}
                />
                <StatCard
                  icon={Target}
                  label="Volume"
                  value={formatVolume(programData.stats.totalVolume)}
                />
                <StatCard
                  icon={Trophy}
                  label="PRs Hit"
                  value={programData.stats.prsHit.toString()}
                  valueClassName="text-yellow-600"
                />
              </div>
            </CardContent>
          </Card>

          {/* Body Weight Progress */}
          {programData.weightData.length > 0 && (
            <Card>
              <CardHeader>
                <CardTitle className="text-base">Body Weight Progress</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="h-[200px]">
                  <ResponsiveContainer width="100%" height="100%">
                    <AreaChart data={programData.weightData}>
                      <defs>
                        <linearGradient id="weightGradient" x1="0" y1="0" x2="0" y2="1">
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
                        formatter={(value: number) => [`${value.toFixed(1)} kg`, 'Weight']}
                      />
                      <Area
                        type="monotone"
                        dataKey="weight_kg"
                        stroke="hsl(var(--primary))"
                        strokeWidth={2}
                        fill="url(#weightGradient)"
                      />
                    </AreaChart>
                  </ResponsiveContainer>
                </div>
              </CardContent>
            </Card>
          )}

          {/* Exercise Progress */}
          {programData.exerciseProgress.length > 0 && (
            <Card>
              <CardHeader>
                <CardTitle className="text-base">Exercise Progress</CardTitle>
                <CardDescription>Top exercises by strength gain during this program</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                {programData.exerciseProgress.map(exercise => (
                  <div key={exercise.name} className="flex items-center gap-4">
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center justify-between mb-1">
                        <span className="font-medium text-sm truncate">{exercise.name}</span>
                        <span className={cn(
                          "text-sm font-medium",
                          exercise.progressPercent >= 0 ? "text-green-600" : "text-red-600"
                        )}>
                          {exercise.progressPercent >= 0 ? '+' : ''}{exercise.progressPercent.toFixed(0)}%
                        </span>
                      </div>
                      <div className="flex items-center gap-2 text-xs text-muted-foreground">
                        <span>{exercise.startWeight.toFixed(1)} kg</span>
                        <ChevronRight className="size-3" />
                        <span className="font-medium text-foreground">{exercise.currentWeight.toFixed(1)} kg</span>
                      </div>
                    </div>
                    {exercise.dataPoints.length > 1 && (
                      <div className="w-16 h-8">
                        <ResponsiveContainer width="100%" height="100%">
                          <LineChart data={exercise.dataPoints}>
                            <Line
                              type="monotone"
                              dataKey="weight"
                              stroke={exercise.progressPercent >= 0 ? "hsl(142, 76%, 36%)" : "hsl(0, 70%, 50%)"}
                              strokeWidth={1.5}
                              dot={false}
                            />
                          </LineChart>
                        </ResponsiveContainer>
                      </div>
                    )}
                  </div>
                ))}
              </CardContent>
            </Card>
          )}

          {/* Weekly Volume Chart */}
          {programData.weeklyVolume.length > 0 && (
            <Card>
              <CardHeader>
                <CardTitle className="text-base">Weekly Volume</CardTitle>
                <CardDescription>Total training volume per week (sets × reps × weight)</CardDescription>
              </CardHeader>
              <CardContent>
                <div className="h-[180px]">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={programData.weeklyVolume}>
                      <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                      <XAxis
                        dataKey="week"
                        stroke="hsl(var(--muted-foreground))"
                        fontSize={12}
                      />
                      <YAxis
                        stroke="hsl(var(--muted-foreground))"
                        fontSize={12}
                        tickFormatter={(value) => formatVolume(value)}
                      />
                      <Tooltip
                        contentStyle={{
                          backgroundColor: 'hsl(var(--card))',
                          border: '1px solid hsl(var(--border))',
                          borderRadius: '8px',
                        }}
                        formatter={(value: number) => [formatVolume(value), 'Volume']}
                      />
                      <Bar
                        dataKey="volume"
                        fill="hsl(var(--primary))"
                        radius={[4, 4, 0, 0]}
                        opacity={0.8}
                      />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </CardContent>
            </Card>
          )}

          {/* Workout Completion */}
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Workout Consistency</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="flex items-center gap-8">
                <div className="relative w-24 h-24">
                  <svg className="w-full h-full transform -rotate-90">
                    <circle
                      cx="48"
                      cy="48"
                      r="40"
                      fill="none"
                      stroke="hsl(var(--muted))"
                      strokeWidth="8"
                    />
                    <circle
                      cx="48"
                      cy="48"
                      r="40"
                      fill="none"
                      stroke="hsl(var(--primary))"
                      strokeWidth="8"
                      strokeLinecap="round"
                      strokeDasharray={`${(programData.stats.totalWorkouts / programData.stats.plannedWorkouts) * 251.2} 251.2`}
                    />
                  </svg>
                  <div className="absolute inset-0 flex flex-col items-center justify-center">
                    <span className="text-xl font-bold">
                      {Math.round((programData.stats.totalWorkouts / programData.stats.plannedWorkouts) * 100)}%
                    </span>
                  </div>
                </div>
                <div className="space-y-2">
                  <div className="flex items-center gap-2">
                    <div className="w-3 h-3 rounded-full bg-primary" />
                    <span className="text-sm">Completed: {programData.stats.totalWorkouts}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <div className="w-3 h-3 rounded-full bg-muted" />
                    <span className="text-sm">Planned: {programData.stats.plannedWorkouts}</span>
                  </div>
                  <div className="flex items-center gap-2 mt-4">
                    <Clock className="size-4 text-muted-foreground" />
                    <span className="text-sm text-muted-foreground">
                      Avg. {programData.stats.avgWorkoutMinutes} min/session
                    </span>
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>
        </>
      )}
    </div>
  );
}

// Helper components
function StatCard({
  icon: Icon,
  label,
  value,
  valueClassName,
}: {
  icon: React.ElementType;
  label: string;
  value: string;
  valueClassName?: string;
}) {
  return (
    <div className="space-y-1">
      <div className="flex items-center gap-1.5 text-muted-foreground">
        <Icon className="size-3.5" />
        <span className="text-xs">{label}</span>
      </div>
      <div className={cn("font-semibold", valueClassName)}>{value}</div>
    </div>
  );
}

function formatVolume(vol: number): string {
  if (vol >= 1000000) {
    return `${(vol / 1000000).toFixed(1)}M kg`;
  } else if (vol >= 1000) {
    return `${(vol / 1000).toFixed(0)}K kg`;
  }
  return `${Math.round(vol)} kg`;
}

