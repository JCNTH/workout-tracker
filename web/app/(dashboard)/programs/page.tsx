'use client';

import { useState, useEffect, useCallback } from 'react';
import { useAuth } from '@/lib/auth-context';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Progress } from '@/components/ui/progress';
import { Separator } from '@/components/ui/separator';
import { 
  Plus, 
  Trophy, 
  Target, 
  Calendar, 
  TrendingUp, 
  Dumbbell,
  Camera,
  Clock,
  CheckCircle2,
  ChevronRight,
  Play,
  Pause,
  XCircle,
  History,
  BarChart3,
  Scale,
  Flame,
  Footprints
} from 'lucide-react';
import Link from 'next/link';

// Types
interface Program {
  id: string;
  name: string;
  description: string | null;
  start_date: string;
  end_date: string | null;
  target_duration_weeks: number;
  goal_bench_kg: number | null;
  goal_squat_kg: number | null;
  goal_deadlift_kg: number | null;
  goal_ohp_kg: number | null;
  custom_goals: { name: string; target_value: number; unit: string }[];
  starting_weight_kg: number | null;
  starting_body_fat: number | null;
  starting_bench_kg: number | null;
  starting_squat_kg: number | null;
  starting_deadlift_kg: number | null;
  starting_ohp_kg: number | null;
  calorie_target: number | null;
  step_target: number;
  status: 'active' | 'completed' | 'paused' | 'abandoned';
  created_at: string;
}

interface ProgramStats {
  total_workouts: number;
  total_volume_kg: number;
  total_sets: number;
  total_prs: number;
  avg_workouts_per_week: number;
  current_week: number;
  weight_change_kg: number | null;
  bench_progress_percent: number | null;
  squat_progress_percent: number | null;
  deadlift_progress_percent: number | null;
  ohp_progress_percent: number | null;
}

interface ProgressPhoto {
  id: string;
  photo_url: string;
  photo_type: string;
  date: string;
  weight_kg: number | null;
  notes: string | null;
}

const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000';

export default function ProgramsPage() {
  const { user, session } = useAuth();
  
  const [activeProgram, setActiveProgram] = useState<Program | null>(null);
  const [programStats, setProgramStats] = useState<ProgramStats | null>(null);
  const [programHistory, setProgramHistory] = useState<Program[]>([]);
  const [progressPhotos, setProgressPhotos] = useState<ProgressPhoto[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  const fetchData = useCallback(async () => {
    if (!session?.access_token) return;
    
    const headers = {
      'Authorization': `Bearer ${session.access_token}`,
      'Content-Type': 'application/json',
    };

    try {
      // Fetch active program
      const activeRes = await fetch(`${API_URL}/api/programs/active`, { headers });
      if (activeRes.ok) {
        const active = await activeRes.json();
        setActiveProgram(active);
        
        // Fetch stats for active program
        if (active?.id) {
          const statsRes = await fetch(`${API_URL}/api/programs/${active.id}/stats`, { headers });
          if (statsRes.ok) {
            setProgramStats(await statsRes.json());
          }
        }
      }
      
      // Fetch history
      const historyRes = await fetch(`${API_URL}/api/programs/history?limit=10`, { headers });
      if (historyRes.ok) {
        setProgramHistory(await historyRes.json());
      }
      
      // Fetch photos
      const photosRes = await fetch(`${API_URL}/api/programs/photos/all?limit=20`, { headers });
      if (photosRes.ok) {
        setProgressPhotos(await photosRes.json());
      }
    } catch (error) {
      console.error('Error fetching program data:', error);
    } finally {
      setIsLoading(false);
    }
  }, [session?.access_token]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const calculateProgress = (program: Program) => {
    const start = new Date(program.start_date);
    const end = program.end_date ? new Date(program.end_date) : new Date(start.getTime() + program.target_duration_weeks * 7 * 24 * 60 * 60 * 1000);
    const now = new Date();
    const total = end.getTime() - start.getTime();
    const elapsed = now.getTime() - start.getTime();
    return Math.min(100, Math.max(0, (elapsed / total) * 100));
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'active': return 'bg-green-500/10 text-green-600 border-green-500/20';
      case 'completed': return 'bg-blue-500/10 text-blue-600 border-blue-500/20';
      case 'paused': return 'bg-yellow-500/10 text-yellow-600 border-yellow-500/20';
      case 'abandoned': return 'bg-red-500/10 text-red-600 border-red-500/20';
      default: return 'bg-muted text-muted-foreground';
    }
  };

  const getStatusIcon = (status: string) => {
    switch (status) {
      case 'active': return <Play className="size-3" />;
      case 'completed': return <CheckCircle2 className="size-3" />;
      case 'paused': return <Pause className="size-3" />;
      case 'abandoned': return <XCircle className="size-3" />;
      default: return null;
    }
  };

  const formatDate = (dateStr: string) => {
    return new Date(dateStr).toLocaleDateString('en-US', { 
      month: 'short', 
      day: 'numeric',
      year: 'numeric'
    });
  };

  const getDaysRemaining = (program: Program) => {
    const end = program.end_date ? new Date(program.end_date) : 
      new Date(new Date(program.start_date).getTime() + program.target_duration_weeks * 7 * 24 * 60 * 60 * 1000);
    const now = new Date();
    const diff = end.getTime() - now.getTime();
    return Math.max(0, Math.ceil(diff / (1000 * 60 * 60 * 24)));
  };

  if (isLoading) {
    return (
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-semibold">Training Programs</h1>
            <p className="text-muted-foreground">Loading your programs...</p>
          </div>
        </div>
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
          {[...Array(4)].map((_, i) => (
            <Card key={i}>
              <CardContent className="p-6">
                <Skeleton className="h-4 w-1/2 mb-2" />
                <Skeleton className="h-8 w-3/4" />
              </CardContent>
            </Card>
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-semibold">Training Programs</h1>
          <p className="text-muted-foreground">Track your mesocycles and long-term progress</p>
        </div>
        <Link href="/programs/new">
          <Button className="gap-2">
            <Plus className="size-4" /> New Program
          </Button>
        </Link>
      </div>

      {/* Active Program Section */}
      {activeProgram ? (
        <Card className="border-primary/50 bg-gradient-to-br from-primary/5 to-transparent">
          <CardHeader className="pb-2">
            <div className="flex items-start justify-between">
              <div>
                <div className="flex items-center gap-3 mb-1">
                  <CardTitle className="text-xl">{activeProgram.name}</CardTitle>
                  <Badge className={`gap-1 ${getStatusColor(activeProgram.status)}`}>
                    {getStatusIcon(activeProgram.status)} Active
                  </Badge>
                </div>
                <CardDescription>{activeProgram.description}</CardDescription>
              </div>
              <Link href={`/programs/${activeProgram.id}`}>
                <Button variant="outline" size="sm" className="gap-1">
                  View Details <ChevronRight className="size-4" />
                </Button>
              </Link>
            </div>
          </CardHeader>
          <CardContent className="space-y-6">
            {/* Timeline */}
            <div className="space-y-2">
              <div className="flex justify-between text-sm">
                <span className="text-muted-foreground">Program Progress</span>
                <span className="font-medium">
                  Week {programStats?.current_week || 1} of {activeProgram.target_duration_weeks}
                </span>
              </div>
              <Progress value={calculateProgress(activeProgram)} className="h-2" />
              <div className="flex justify-between text-xs text-muted-foreground">
                <span>Started {formatDate(activeProgram.start_date)}</span>
                <span>{getDaysRemaining(activeProgram)} days remaining</span>
              </div>
            </div>

            {/* Stats Grid */}
            {programStats && (
              <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                <div className="text-center p-3 rounded-lg bg-background border">
                  <div className="text-2xl font-semibold">{programStats.total_workouts}</div>
                  <div className="text-xs text-muted-foreground">Workouts</div>
                </div>
                <div className="text-center p-3 rounded-lg bg-background border">
                  <div className="text-2xl font-semibold">{programStats.total_prs}</div>
                  <div className="text-xs text-muted-foreground">PRs Hit</div>
                </div>
                <div className="text-center p-3 rounded-lg bg-background border">
                  <div className="text-2xl font-semibold">
                    {programStats.weight_change_kg !== null 
                      ? `${programStats.weight_change_kg > 0 ? '+' : ''}${programStats.weight_change_kg.toFixed(1)}` 
                      : '-'}
                  </div>
                  <div className="text-xs text-muted-foreground">Weight Change (kg)</div>
                </div>
                <div className="text-center p-3 rounded-lg bg-background border">
                  <div className="text-2xl font-semibold">
                    {(programStats.total_volume_kg / 1000).toFixed(0)}k
                  </div>
                  <div className="text-xs text-muted-foreground">Total Volume (kg)</div>
                </div>
              </div>
            )}

            {/* Goals Progress */}
            {(activeProgram.goal_bench_kg || activeProgram.goal_squat_kg || activeProgram.goal_deadlift_kg) && (
              <div className="space-y-3">
                <div className="text-sm font-medium">Strength Goals</div>
                <div className="grid gap-3">
                  {activeProgram.goal_bench_kg && (
                    <div className="space-y-1">
                      <div className="flex justify-between text-sm">
                        <span>Bench Press</span>
                        <span className="text-muted-foreground">
                          {activeProgram.starting_bench_kg}kg → {activeProgram.goal_bench_kg}kg
                        </span>
                      </div>
                      <Progress value={programStats?.bench_progress_percent || 0} className="h-1.5" />
                    </div>
                  )}
                  {activeProgram.goal_squat_kg && (
                    <div className="space-y-1">
                      <div className="flex justify-between text-sm">
                        <span>Squat</span>
                        <span className="text-muted-foreground">
                          {activeProgram.starting_squat_kg}kg → {activeProgram.goal_squat_kg}kg
                        </span>
                      </div>
                      <Progress value={programStats?.squat_progress_percent || 0} className="h-1.5" />
                    </div>
                  )}
                  {activeProgram.goal_deadlift_kg && (
                    <div className="space-y-1">
                      <div className="flex justify-between text-sm">
                        <span>Deadlift</span>
                        <span className="text-muted-foreground">
                          {activeProgram.starting_deadlift_kg}kg → {activeProgram.goal_deadlift_kg}kg
                        </span>
                      </div>
                      <Progress value={programStats?.deadlift_progress_percent || 0} className="h-1.5" />
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* Targets */}
            <div className="flex gap-6 pt-2">
              {activeProgram.calorie_target && (
                <div className="flex items-center gap-2 text-sm">
                  <Flame className="size-4 text-orange-500" />
                  <span>{activeProgram.calorie_target} cal/day</span>
                </div>
              )}
              {activeProgram.step_target && (
                <div className="flex items-center gap-2 text-sm">
                  <Footprints className="size-4 text-blue-500" />
                  <span>{activeProgram.step_target.toLocaleString()} steps/day</span>
                </div>
              )}
            </div>
          </CardContent>
        </Card>
      ) : (
        <Card className="border-dashed">
          <CardContent className="flex flex-col items-center justify-center py-12 text-center">
            <Target className="size-12 text-muted-foreground/50 mb-4" />
            <h3 className="font-medium text-lg">No Active Program</h3>
            <p className="text-sm text-muted-foreground mb-4 max-w-md">
              Start a training program to track your progress over weeks and months. 
              Set strength goals and monitor your journey.
            </p>
            <Link href="/programs/new">
              <Button className="gap-2">
                <Plus className="size-4" /> Start New Program
              </Button>
            </Link>
          </CardContent>
        </Card>
      )}

      {/* Tabs for History, Photos, Compare */}
      <Tabs defaultValue="history" className="space-y-4">
        <TabsList>
          <TabsTrigger value="history" className="gap-2">
            <History className="size-4" /> History
          </TabsTrigger>
          <TabsTrigger value="photos" className="gap-2">
            <Camera className="size-4" /> Progress Photos
          </TabsTrigger>
          <TabsTrigger value="stats" className="gap-2">
            <BarChart3 className="size-4" /> Overall Stats
          </TabsTrigger>
        </TabsList>

        {/* History Tab */}
        <TabsContent value="history" className="space-y-4">
          {programHistory.length === 0 ? (
            <Card>
              <CardContent className="flex flex-col items-center justify-center py-12 text-center">
                <Clock className="size-12 text-muted-foreground/50 mb-4" />
                <h3 className="font-medium">No Program History</h3>
                <p className="text-sm text-muted-foreground">
                  Completed programs will appear here
                </p>
              </CardContent>
            </Card>
          ) : (
            <div className="space-y-3">
              {programHistory.map(program => (
                <Link href={`/programs/${program.id}`} key={program.id}>
                  <Card className="hover:border-primary/50 transition-colors cursor-pointer">
                    <CardContent className="p-4">
                      <div className="flex items-center justify-between">
                        <div className="flex-1">
                          <div className="flex items-center gap-3 mb-1">
                            <h3 className="font-medium">{program.name}</h3>
                            <Badge className={`gap-1 ${getStatusColor(program.status)}`}>
                              {getStatusIcon(program.status)} {program.status}
                            </Badge>
                          </div>
                          <div className="flex gap-4 text-sm text-muted-foreground">
                            <span>{formatDate(program.start_date)} - {program.end_date ? formatDate(program.end_date) : 'Ongoing'}</span>
                            <span>{program.target_duration_weeks} weeks</span>
                          </div>
                        </div>
                        <ChevronRight className="size-5 text-muted-foreground" />
                      </div>
                    </CardContent>
                  </Card>
                </Link>
              ))}
            </div>
          )}
        </TabsContent>

        {/* Photos Tab */}
        <TabsContent value="photos" className="space-y-4">
          <div className="flex items-center justify-between">
            <div className="text-sm text-muted-foreground">
              Track your visual progress with monthly photos
            </div>
            <Button variant="outline" size="sm" className="gap-2">
              <Camera className="size-4" /> Add Photo
            </Button>
          </div>
          
          {progressPhotos.length === 0 ? (
            <Card>
              <CardContent className="flex flex-col items-center justify-center py-12 text-center">
                <Camera className="size-12 text-muted-foreground/50 mb-4" />
                <h3 className="font-medium">No Progress Photos</h3>
                <p className="text-sm text-muted-foreground mb-4">
                  Take monthly photos to track your visual transformation
                </p>
                <Button variant="outline" className="gap-2">
                  <Camera className="size-4" /> Upload First Photo
                </Button>
              </CardContent>
            </Card>
          ) : (
            <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-6 gap-4">
              {progressPhotos.map(photo => (
                <Card key={photo.id} className="overflow-hidden group cursor-pointer">
                  <div className="aspect-[3/4] bg-muted relative">
                    <img 
                      src={photo.photo_url} 
                      alt={`Progress photo ${photo.date}`}
                      className="object-cover w-full h-full"
                    />
                    <div className="absolute inset-0 bg-black/50 opacity-0 group-hover:opacity-100 transition-opacity flex items-end p-2">
                      <div className="text-white text-xs">
                        <div className="font-medium">{formatDate(photo.date)}</div>
                        {photo.weight_kg && <div>{photo.weight_kg}kg</div>}
                      </div>
                    </div>
                  </div>
                </Card>
              ))}
            </div>
          )}
        </TabsContent>

        {/* Overall Stats Tab */}
        <TabsContent value="stats" className="space-y-4">
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
            <Card>
              <CardContent className="p-6">
                <div className="flex items-center gap-4">
                  <div className="p-3 rounded-full bg-primary/10">
                    <Dumbbell className="size-6 text-primary" />
                  </div>
                  <div>
                    <div className="text-sm text-muted-foreground">Total Programs</div>
                    <div className="text-2xl font-semibold">{programHistory.length + (activeProgram ? 1 : 0)}</div>
                  </div>
                </div>
              </CardContent>
            </Card>
            
            <Card>
              <CardContent className="p-6">
                <div className="flex items-center gap-4">
                  <div className="p-3 rounded-full bg-green-500/10">
                    <CheckCircle2 className="size-6 text-green-500" />
                  </div>
                  <div>
                    <div className="text-sm text-muted-foreground">Completed</div>
                    <div className="text-2xl font-semibold">
                      {programHistory.filter(p => p.status === 'completed').length}
                    </div>
                  </div>
                </div>
              </CardContent>
            </Card>
            
            <Card>
              <CardContent className="p-6">
                <div className="flex items-center gap-4">
                  <div className="p-3 rounded-full bg-yellow-500/10">
                    <Trophy className="size-6 text-yellow-500" />
                  </div>
                  <div>
                    <div className="text-sm text-muted-foreground">Total PRs</div>
                    <div className="text-2xl font-semibold">{programStats?.total_prs || 0}</div>
                  </div>
                </div>
              </CardContent>
            </Card>
            
            <Card>
              <CardContent className="p-6">
                <div className="flex items-center gap-4">
                  <div className="p-3 rounded-full bg-blue-500/10">
                    <TrendingUp className="size-6 text-blue-500" />
                  </div>
                  <div>
                    <div className="text-sm text-muted-foreground">Avg Workouts/Week</div>
                    <div className="text-2xl font-semibold">
                      {programStats?.avg_workouts_per_week?.toFixed(1) || '-'}
                    </div>
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>

          {/* Program Timeline */}
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Training Timeline</CardTitle>
              <CardDescription>Your fitness journey over time</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                {activeProgram && (
                  <div className="flex items-center gap-4">
                    <div className="w-24 text-sm text-muted-foreground">
                      {formatDate(activeProgram.start_date)}
                    </div>
                    <div className="flex-1 h-3 rounded-full bg-primary/20 relative overflow-hidden">
                      <div 
                        className="absolute inset-y-0 left-0 bg-primary rounded-full animate-pulse"
                        style={{ width: `${calculateProgress(activeProgram)}%` }}
                      />
                    </div>
                    <div className="w-32 text-sm font-medium truncate">{activeProgram.name}</div>
                  </div>
                )}
                {programHistory.map((program, index) => (
                  <div key={program.id} className="flex items-center gap-4">
                    <div className="w-24 text-sm text-muted-foreground">
                      {formatDate(program.start_date)}
                    </div>
                    <div className="flex-1 h-3 rounded-full bg-muted relative overflow-hidden">
                      <div 
                        className={`absolute inset-0 rounded-full ${
                          program.status === 'completed' ? 'bg-green-500/50' : 
                          program.status === 'abandoned' ? 'bg-red-500/50' : 'bg-yellow-500/50'
                        }`}
                      />
                    </div>
                    <div className="w-32 text-sm truncate">{program.name}</div>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}

