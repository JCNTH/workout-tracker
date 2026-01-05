'use client';

import { useState, useEffect, useCallback } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { useAuth } from '@/lib/auth-context';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Progress } from '@/components/ui/progress';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Separator } from '@/components/ui/separator';
import { 
  ChevronLeft,
  Trophy, 
  Target, 
  Calendar, 
  TrendingUp, 
  Dumbbell,
  Camera,
  CheckCircle2,
  Play,
  Pause,
  XCircle,
  BarChart3,
  Scale,
  Flame,
  Footprints,
  Edit2,
  MoreHorizontal,
  Trash2,
  ChartLine
} from 'lucide-react';
import Link from 'next/link';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";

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

interface WeeklySummary {
  id: string;
  week_number: number;
  week_start_date: string;
  week_end_date: string;
  workouts_completed: number;
  workouts_planned: number;
  total_volume_kg: number;
  total_sets: number;
  total_reps: number;
  avg_rpe: number | null;
  prs_hit: number;
  avg_calories: number | null;
  avg_protein_g: number | null;
  weight_at_week_start: number | null;
  weight_at_week_end: number | null;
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

export default function ProgramDetailPage() {
  const params = useParams();
  const router = useRouter();
  const { session } = useAuth();
  const programId = params.id as string;
  
  const [program, setProgram] = useState<Program | null>(null);
  const [stats, setStats] = useState<ProgramStats | null>(null);
  const [weeks, setWeeks] = useState<WeeklySummary[]>([]);
  const [photos, setPhotos] = useState<ProgressPhoto[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [showDeleteDialog, setShowDeleteDialog] = useState(false);

  const fetchData = useCallback(async () => {
    if (!session?.access_token || !programId) return;
    
    const headers = {
      'Authorization': `Bearer ${session.access_token}`,
      'Content-Type': 'application/json',
    };

    try {
      // Fetch program
      const programRes = await fetch(`${API_URL}/api/programs/${programId}`, { headers });
      if (programRes.ok) {
        setProgram(await programRes.json());
      }
      
      // Fetch stats
      const statsRes = await fetch(`${API_URL}/api/programs/${programId}/stats`, { headers });
      if (statsRes.ok) {
        setStats(await statsRes.json());
      }
      
      // Fetch weekly summaries
      const weeksRes = await fetch(`${API_URL}/api/programs/${programId}/weeks`, { headers });
      if (weeksRes.ok) {
        setWeeks(await weeksRes.json());
      }
      
      // Fetch photos
      const photosRes = await fetch(`${API_URL}/api/programs/${programId}/photos`, { headers });
      if (photosRes.ok) {
        setPhotos(await photosRes.json());
      }
    } catch (error) {
      console.error('Error fetching program data:', error);
    } finally {
      setIsLoading(false);
    }
  }, [session?.access_token, programId]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const updateStatus = async (newStatus: string) => {
    if (!session?.access_token) return;
    
    try {
      const res = await fetch(`${API_URL}/api/programs/${programId}`, {
        method: 'PUT',
        headers: {
          'Authorization': `Bearer ${session.access_token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ status: newStatus }),
      });
      
      if (res.ok) {
        fetchData();
      }
    } catch (error) {
      console.error('Error updating status:', error);
    }
  };

  const deleteProgram = async () => {
    if (!session?.access_token) return;
    
    try {
      const res = await fetch(`${API_URL}/api/programs/${programId}`, {
        method: 'DELETE',
        headers: {
          'Authorization': `Bearer ${session.access_token}`,
        },
      });
      
      if (res.ok) {
        router.push('/programs');
      }
    } catch (error) {
      console.error('Error deleting program:', error);
    }
  };

  const calculateProgress = (prog: Program) => {
    const start = new Date(prog.start_date);
    const end = prog.end_date ? new Date(prog.end_date) : new Date(start.getTime() + prog.target_duration_weeks * 7 * 24 * 60 * 60 * 1000);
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

  if (isLoading) {
    return (
      <div className="space-y-6">
        <div className="flex items-center gap-4">
          <Link href="/programs">
            <Button variant="ghost" size="icon">
              <ChevronLeft className="size-5" />
            </Button>
          </Link>
          <div className="animate-pulse">
            <div className="h-6 bg-muted rounded w-48 mb-2" />
            <div className="h-4 bg-muted rounded w-32" />
          </div>
        </div>
      </div>
    );
  }

  if (!program) {
    return (
      <div className="flex flex-col items-center justify-center py-12">
        <Target className="size-12 text-muted-foreground mb-4" />
        <h2 className="text-lg font-medium">Program not found</h2>
        <Link href="/programs">
          <Button variant="link">Back to Programs</Button>
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-start justify-between">
        <div className="flex items-center gap-4">
          <Link href="/programs">
            <Button variant="ghost" size="icon">
              <ChevronLeft className="size-5" />
            </Button>
          </Link>
          <div>
            <div className="flex items-center gap-3">
              <h1 className="text-2xl font-semibold">{program.name}</h1>
              <Badge className={`gap-1 ${getStatusColor(program.status)}`}>
                {getStatusIcon(program.status)} {program.status}
              </Badge>
            </div>
            <p className="text-muted-foreground">{program.description}</p>
          </div>
        </div>
        
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="outline" size="icon">
              <MoreHorizontal className="size-4" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            <DropdownMenuItem>
              <Edit2 className="size-4 mr-2" /> Edit Program
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            {program.status === 'active' && (
              <>
                <DropdownMenuItem onClick={() => updateStatus('paused')}>
                  <Pause className="size-4 mr-2" /> Pause Program
                </DropdownMenuItem>
                <DropdownMenuItem onClick={() => updateStatus('completed')}>
                  <CheckCircle2 className="size-4 mr-2" /> Mark Complete
                </DropdownMenuItem>
              </>
            )}
            {program.status === 'paused' && (
              <DropdownMenuItem onClick={() => updateStatus('active')}>
                <Play className="size-4 mr-2" /> Resume Program
              </DropdownMenuItem>
            )}
            <DropdownMenuSeparator />
            <DropdownMenuItem 
              className="text-destructive"
              onClick={() => setShowDeleteDialog(true)}
            >
              <Trash2 className="size-4 mr-2" /> Delete Program
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>

      {/* Progress Overview */}
      <Card>
        <CardContent className="p-6 space-y-4">
          <div className="flex justify-between text-sm">
            <span className="text-muted-foreground">Program Progress</span>
            <span className="font-medium">
              Week {stats?.current_week || 1} of {program.target_duration_weeks}
            </span>
          </div>
          <Progress value={calculateProgress(program)} className="h-3" />
          <div className="flex justify-between text-xs text-muted-foreground">
            <span>Started {formatDate(program.start_date)}</span>
            <span>
              {program.end_date 
                ? `Ended ${formatDate(program.end_date)}` 
                : `Target: ${formatDate(new Date(new Date(program.start_date).getTime() + program.target_duration_weeks * 7 * 24 * 60 * 60 * 1000).toISOString())}`
              }
            </span>
          </div>
        </CardContent>
      </Card>

      {/* Stats Grid */}
      {stats && (
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <Card>
            <CardContent className="p-4">
              <div className="flex items-center gap-3">
                <div className="p-2 rounded-full bg-primary/10">
                  <Dumbbell className="size-4 text-primary" />
                </div>
                <div>
                  <div className="text-2xl font-semibold">{stats.total_workouts}</div>
                  <div className="text-xs text-muted-foreground">Workouts</div>
                </div>
              </div>
            </CardContent>
          </Card>
          
          <Card>
            <CardContent className="p-4">
              <div className="flex items-center gap-3">
                <div className="p-2 rounded-full bg-yellow-500/10">
                  <Trophy className="size-4 text-yellow-500" />
                </div>
                <div>
                  <div className="text-2xl font-semibold">{stats.total_prs}</div>
                  <div className="text-xs text-muted-foreground">PRs Hit</div>
                </div>
              </div>
            </CardContent>
          </Card>
          
          <Card>
            <CardContent className="p-4">
              <div className="flex items-center gap-3">
                <div className="p-2 rounded-full bg-green-500/10">
                  <Scale className="size-4 text-green-500" />
                </div>
                <div>
                  <div className="text-2xl font-semibold">
                    {stats.weight_change_kg !== null 
                      ? `${stats.weight_change_kg > 0 ? '+' : ''}${stats.weight_change_kg.toFixed(1)}` 
                      : '-'}
                  </div>
                  <div className="text-xs text-muted-foreground">Weight (kg)</div>
                </div>
              </div>
            </CardContent>
          </Card>
          
          <Card>
            <CardContent className="p-4">
              <div className="flex items-center gap-3">
                <div className="p-2 rounded-full bg-blue-500/10">
                  <BarChart3 className="size-4 text-blue-500" />
                </div>
                <div>
                  <div className="text-2xl font-semibold">
                    {(stats.total_volume_kg / 1000).toFixed(0)}k
                  </div>
                  <div className="text-xs text-muted-foreground">Volume (kg)</div>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>
      )}

      {/* Tabs */}
      <Tabs defaultValue="goals" className="space-y-4">
        <TabsList>
          <TabsTrigger value="goals" className="gap-2">
            <Target className="size-4" /> Goals
          </TabsTrigger>
          <TabsTrigger value="weeks" className="gap-2">
            <Calendar className="size-4" /> Weekly Log
          </TabsTrigger>
          <TabsTrigger value="photos" className="gap-2">
            <Camera className="size-4" /> Photos
          </TabsTrigger>
        </TabsList>

        {/* Goals Tab */}
        <TabsContent value="goals" className="space-y-4">
          {/* Strength Goals */}
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Strength Goals</CardTitle>
              <CardDescription>Progress toward your target lifts</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              {program.goal_bench_kg && (
                <div className="space-y-2">
                  <div className="flex justify-between text-sm">
                    <span className="font-medium">Bench Press</span>
                    <span className="text-muted-foreground">
                      {program.starting_bench_kg || 0}kg → {program.goal_bench_kg}kg
                    </span>
                  </div>
                  <Progress value={stats?.bench_progress_percent || 0} className="h-2" />
                  <div className="text-xs text-muted-foreground text-right">
                    {stats?.bench_progress_percent?.toFixed(0) || 0}% complete
                  </div>
                </div>
              )}
              
              {program.goal_squat_kg && (
                <div className="space-y-2">
                  <div className="flex justify-between text-sm">
                    <span className="font-medium">Squat</span>
                    <span className="text-muted-foreground">
                      {program.starting_squat_kg || 0}kg → {program.goal_squat_kg}kg
                    </span>
                  </div>
                  <Progress value={stats?.squat_progress_percent || 0} className="h-2" />
                  <div className="text-xs text-muted-foreground text-right">
                    {stats?.squat_progress_percent?.toFixed(0) || 0}% complete
                  </div>
                </div>
              )}
              
              {program.goal_deadlift_kg && (
                <div className="space-y-2">
                  <div className="flex justify-between text-sm">
                    <span className="font-medium">Deadlift</span>
                    <span className="text-muted-foreground">
                      {program.starting_deadlift_kg || 0}kg → {program.goal_deadlift_kg}kg
                    </span>
                  </div>
                  <Progress value={stats?.deadlift_progress_percent || 0} className="h-2" />
                  <div className="text-xs text-muted-foreground text-right">
                    {stats?.deadlift_progress_percent?.toFixed(0) || 0}% complete
                  </div>
                </div>
              )}
              
              {program.goal_ohp_kg && (
                <div className="space-y-2">
                  <div className="flex justify-between text-sm">
                    <span className="font-medium">Overhead Press</span>
                    <span className="text-muted-foreground">
                      {program.starting_ohp_kg || 0}kg → {program.goal_ohp_kg}kg
                    </span>
                  </div>
                  <Progress value={stats?.ohp_progress_percent || 0} className="h-2" />
                  <div className="text-xs text-muted-foreground text-right">
                    {stats?.ohp_progress_percent?.toFixed(0) || 0}% complete
                  </div>
                </div>
              )}
              
              {!program.goal_bench_kg && !program.goal_squat_kg && !program.goal_deadlift_kg && !program.goal_ohp_kg && (
                <div className="text-center py-8 text-muted-foreground">
                  <Target className="size-8 mx-auto mb-2 opacity-50" />
                  <p>No strength goals set for this program</p>
                </div>
              )}
            </CardContent>
          </Card>

          {/* Daily Targets */}
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Daily Targets</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-2 gap-4">
                <div className="flex items-center gap-3 p-3 rounded-lg bg-orange-500/5 border border-orange-500/10">
                  <Flame className="size-5 text-orange-500" />
                  <div>
                    <div className="text-lg font-semibold">{program.calorie_target || '-'}</div>
                    <div className="text-xs text-muted-foreground">Calories/day</div>
                  </div>
                </div>
                <div className="flex items-center gap-3 p-3 rounded-lg bg-blue-500/5 border border-blue-500/10">
                  <Footprints className="size-5 text-blue-500" />
                  <div>
                    <div className="text-lg font-semibold">{program.step_target?.toLocaleString() || '-'}</div>
                    <div className="text-xs text-muted-foreground">Steps/day</div>
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Starting Metrics */}
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Starting Metrics</CardTitle>
              <CardDescription>Recorded at program start</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
                {program.starting_weight_kg && (
                  <div className="text-center p-3 rounded-lg bg-muted/50">
                    <div className="text-lg font-semibold">{program.starting_weight_kg} kg</div>
                    <div className="text-xs text-muted-foreground">Body Weight</div>
                  </div>
                )}
                {program.starting_body_fat && (
                  <div className="text-center p-3 rounded-lg bg-muted/50">
                    <div className="text-lg font-semibold">{program.starting_body_fat}%</div>
                    <div className="text-xs text-muted-foreground">Body Fat</div>
                  </div>
                )}
                {program.starting_bench_kg && (
                  <div className="text-center p-3 rounded-lg bg-muted/50">
                    <div className="text-lg font-semibold">{program.starting_bench_kg} kg</div>
                    <div className="text-xs text-muted-foreground">Bench 1RM</div>
                  </div>
                )}
                {program.starting_squat_kg && (
                  <div className="text-center p-3 rounded-lg bg-muted/50">
                    <div className="text-lg font-semibold">{program.starting_squat_kg} kg</div>
                    <div className="text-xs text-muted-foreground">Squat 1RM</div>
                  </div>
                )}
                {program.starting_deadlift_kg && (
                  <div className="text-center p-3 rounded-lg bg-muted/50">
                    <div className="text-lg font-semibold">{program.starting_deadlift_kg} kg</div>
                    <div className="text-xs text-muted-foreground">Deadlift 1RM</div>
                  </div>
                )}
                {program.starting_ohp_kg && (
                  <div className="text-center p-3 rounded-lg bg-muted/50">
                    <div className="text-lg font-semibold">{program.starting_ohp_kg} kg</div>
                    <div className="text-xs text-muted-foreground">OHP 1RM</div>
                  </div>
                )}
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        {/* Weekly Log Tab */}
        <TabsContent value="weeks" className="space-y-4">
          {weeks.length === 0 ? (
            <Card>
              <CardContent className="flex flex-col items-center justify-center py-12 text-center">
                <Calendar className="size-12 text-muted-foreground/50 mb-4" />
                <h3 className="font-medium">No Weekly Data Yet</h3>
                <p className="text-sm text-muted-foreground">
                  Weekly summaries will appear as you log workouts
                </p>
              </CardContent>
            </Card>
          ) : (
            <div className="space-y-3">
              {weeks.map(week => (
                <Card key={week.id}>
                  <CardContent className="p-4">
                    <div className="flex items-start justify-between mb-3">
                      <div>
                        <div className="font-medium">Week {week.week_number}</div>
                        <div className="text-sm text-muted-foreground">
                          {formatDate(week.week_start_date)} - {formatDate(week.week_end_date)}
                        </div>
                      </div>
                      <div className="text-right">
                        <div className="text-lg font-semibold">
                          {week.workouts_completed}/{week.workouts_planned}
                        </div>
                        <div className="text-xs text-muted-foreground">workouts</div>
                      </div>
                    </div>
                    
                    <div className="grid grid-cols-4 gap-3 text-center text-sm">
                      <div>
                        <div className="font-medium">{(week.total_volume_kg / 1000).toFixed(1)}k</div>
                        <div className="text-xs text-muted-foreground">Volume</div>
                      </div>
                      <div>
                        <div className="font-medium">{week.total_sets}</div>
                        <div className="text-xs text-muted-foreground">Sets</div>
                      </div>
                      <div>
                        <div className="font-medium">{week.prs_hit}</div>
                        <div className="text-xs text-muted-foreground">PRs</div>
                      </div>
                      <div>
                        <div className="font-medium">{week.avg_rpe?.toFixed(1) || '-'}</div>
                        <div className="text-xs text-muted-foreground">Avg RPE</div>
                      </div>
                    </div>
                    
                    {(week.weight_at_week_start || week.avg_calories) && (
                      <>
                        <Separator className="my-3" />
                        <div className="flex gap-4 text-sm">
                          {week.weight_at_week_end && week.weight_at_week_start && (
                            <span className="text-muted-foreground">
                              Weight: {week.weight_at_week_start}kg → {week.weight_at_week_end}kg
                            </span>
                          )}
                          {week.avg_calories && (
                            <span className="text-muted-foreground">
                              Avg Cal: {week.avg_calories.toFixed(0)}
                            </span>
                          )}
                        </div>
                      </>
                    )}
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </TabsContent>

        {/* Photos Tab */}
        <TabsContent value="photos" className="space-y-4">
          <div className="flex items-center justify-between">
            <div className="text-sm text-muted-foreground">
              Progress photos for this program
            </div>
            <Button variant="outline" size="sm" className="gap-2">
              <Camera className="size-4" /> Add Photo
            </Button>
          </div>
          
          {photos.length === 0 ? (
            <Card>
              <CardContent className="flex flex-col items-center justify-center py-12 text-center">
                <Camera className="size-12 text-muted-foreground/50 mb-4" />
                <h3 className="font-medium">No Progress Photos</h3>
                <p className="text-sm text-muted-foreground mb-4">
                  Add monthly photos to track your transformation
                </p>
                <Button variant="outline" className="gap-2">
                  <Camera className="size-4" /> Upload Photo
                </Button>
              </CardContent>
            </Card>
          ) : (
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              {photos.map(photo => (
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
      </Tabs>

      {/* Delete Confirmation Dialog */}
      <AlertDialog open={showDeleteDialog} onOpenChange={setShowDeleteDialog}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete Program</AlertDialogTitle>
            <AlertDialogDescription>
              Are you sure you want to delete &quot;{program.name}&quot;? This action cannot be undone.
              All associated weekly summaries and photos will also be deleted.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction 
              onClick={deleteProgram}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

