'use client';

import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Progress } from '@/components/ui/progress';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { 
  BarChart3, 
  TrendingUp, 
  TrendingDown,
  Info,
  ExternalLink,
  Dumbbell
} from 'lucide-react';
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { cn } from '@/lib/utils';
import { useWeeklyVolume } from '@/hooks/progress/useProgress';
import { Skeleton } from '@/components/ui/skeleton';

// Color mapping for muscle groups
const MUSCLE_COLORS: Record<string, string> = {
  chest: 'bg-red-500',
  back: 'bg-blue-500',
  shoulders: 'bg-yellow-500',
  biceps: 'bg-purple-500',
  triceps: 'bg-pink-500',
  quads: 'bg-green-500',
  hamstrings: 'bg-teal-500',
  glutes: 'bg-orange-500',
  calves: 'bg-cyan-500',
  abs: 'bg-indigo-500',
};

function getStatusColor(status: string) {
  switch (status) {
    case 'low': return 'text-yellow-600 bg-yellow-500/10';
    case 'optimal': return 'text-green-600 bg-green-500/10';
    case 'high': return 'text-blue-600 bg-blue-500/10';
    default: return 'text-muted-foreground bg-muted';
  }
}

function getStatusLabel(status: string) {
  switch (status) {
    case 'low': return 'Below Target';
    case 'optimal': return 'Optimal';
    case 'high': return 'Above Target';
    default: return status;
  }
}

export function VolumeTracker() {
  const { data, isLoading, error } = useWeeklyVolume();

  if (isLoading) {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <BarChart3 className="size-5" />
            Weekly Volume
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="space-y-3">
            {[...Array(5)].map((_, i) => (
              <div key={i}>
                <Skeleton className="h-4 w-1/4 mb-2" />
                <Skeleton className="h-3 w-full" />
              </div>
            ))}
          </div>
        </CardContent>
      </Card>
    );
  }

  if (error || !data) {
    return (
      <Card>
        <CardContent className="py-8 text-center">
          <Dumbbell className="size-10 mx-auto text-muted-foreground/50 mb-3" />
          <p className="text-muted-foreground">
            {error instanceof Error ? error.message : 'No volume data available'}
          </p>
          <p className="text-sm text-muted-foreground mt-1">Log some workouts to see your weekly volume</p>
        </CardContent>
      </Card>
    );
  }

  const formatDateRange = () => {
    const start = new Date(data.week_start);
    const end = new Date(data.week_end);
    return `${start.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })} - ${end.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}`;
  };

  return (
    <Card>
      <CardHeader>
        <div className="flex items-start justify-between">
          <div>
            <CardTitle className="flex items-center gap-2">
              <BarChart3 className="size-5 text-primary" />
              Weekly Volume by Muscle
            </CardTitle>
            <CardDescription className="mt-1">
              {formatDateRange()} • {data.total_sets} total sets
            </CardDescription>
          </div>
          <TooltipProvider>
            <Tooltip>
              <TooltipTrigger asChild>
                <Button variant="ghost" size="icon" className="size-8">
                  <Info className="size-4 text-muted-foreground" />
                </Button>
              </TooltipTrigger>
              <TooltipContent className="max-w-xs p-3">
                <p className="text-sm font-medium mb-1">Science-Based Volume</p>
                <p className="text-xs text-muted-foreground">
                  Research shows 10-20 sets/week per muscle group is optimal for hypertrophy 
                  (Schoenfeld et al. 2017).
                </p>
                <a 
                  href="https://pubmed.ncbi.nlm.nih.gov/27433992/" 
                  target="_blank" 
                  rel="noopener noreferrer"
                  className="text-xs text-primary flex items-center gap-1 mt-2 hover:underline"
                >
                  View PubMed Study <ExternalLink className="size-3" />
                </a>
              </TooltipContent>
            </Tooltip>
          </TooltipProvider>
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        {data.muscle_volumes.map((muscle) => {
          const progressPercent = Math.min(100, (muscle.sets_this_week / muscle.max_recommended) * 100);
          const optimalPercent = (muscle.optimal / muscle.max_recommended) * 100;
          
          return (
            <div key={muscle.muscle_group} className="space-y-2">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <div className={cn(
                    "size-2 rounded-full",
                    MUSCLE_COLORS[muscle.muscle_group.toLowerCase()] || 'bg-gray-500'
                  )} />
                  <span className="text-sm font-medium">{muscle.muscle_group}</span>
                  
                  {/* Trend indicator */}
                  {muscle.weekly_change !== 0 && (
                    <span className={cn(
                      "flex items-center text-xs",
                      muscle.weekly_change > 0 ? "text-green-600" : "text-red-600"
                    )}>
                      {muscle.weekly_change > 0 ? (
                        <TrendingUp className="size-3 mr-0.5" />
                      ) : (
                        <TrendingDown className="size-3 mr-0.5" />
                      )}
                      {Math.abs(muscle.weekly_change)}
                    </span>
                  )}
                </div>
                
                <div className="flex items-center gap-2">
                  <span className="text-sm font-medium">
                    {muscle.sets_this_week}
                  </span>
                  <span className="text-xs text-muted-foreground">
                    / {muscle.min_recommended}-{muscle.max_recommended}
                  </span>
                  <Badge 
                    variant="secondary" 
                    className={cn("text-xs", getStatusColor(muscle.status))}
                  >
                    {getStatusLabel(muscle.status)}
                  </Badge>
                </div>
              </div>
              
              <div className="relative">
                <Progress 
                  value={progressPercent} 
                  className={cn(
                    "h-2",
                    muscle.status === 'low' && "[&>div]:bg-yellow-500",
                    muscle.status === 'optimal' && "[&>div]:bg-green-500",
                    muscle.status === 'high' && "[&>div]:bg-blue-500"
                  )}
                />
                {/* Optimal marker */}
                <div 
                  className="absolute top-0 bottom-0 w-0.5 bg-green-600/50"
                  style={{ left: `${optimalPercent}%` }}
                />
              </div>
              
              {/* Exercises hit */}
              {muscle.exercises_hit.length > 0 && (
                <div className="flex flex-wrap gap-1 mt-1">
                  {muscle.exercises_hit.slice(0, 4).map((ex) => (
                    <span key={ex} className="text-xs text-muted-foreground bg-muted px-1.5 py-0.5 rounded">
                      {ex}
                    </span>
                  ))}
                  {muscle.exercises_hit.length > 4 && (
                    <span className="text-xs text-muted-foreground">
                      +{muscle.exercises_hit.length - 4} more
                    </span>
                  )}
                </div>
              )}
            </div>
          );
        })}

        {/* Science Note */}
        <div className="pt-4 border-t">
          <p className="text-xs text-muted-foreground flex items-start gap-2">
            <Info className="size-3 mt-0.5 flex-shrink-0" />
            {data.science_note}
          </p>
        </div>
      </CardContent>
    </Card>
  );
}

// Compact version for dashboard
export function VolumeTrackerCompact() {
  const { data, isLoading } = useWeeklyVolume();

  if (isLoading || !data) {
    return null;
  }

  // Show top 4 muscle groups by volume
  const topMuscles = data.muscle_volumes.slice(0, 4);
  const lowVolumeMuscles = data.muscle_volumes.filter(m => m.status === 'low');

  return (
    <Card>
      <CardHeader className="pb-2">
        <CardTitle className="text-sm flex items-center justify-between">
          <span className="flex items-center gap-2">
            <BarChart3 className="size-4" />
            Weekly Volume
          </span>
          <span className="text-muted-foreground font-normal">
            {data.total_sets} sets
          </span>
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-3">
        {topMuscles.map((muscle) => (
          <div key={muscle.muscle_group} className="flex items-center gap-2">
            <div className={cn(
              "size-2 rounded-full flex-shrink-0",
              MUSCLE_COLORS[muscle.muscle_group.toLowerCase()] || 'bg-gray-500'
            )} />
            <span className="text-xs flex-1">{muscle.muscle_group}</span>
            <span className="text-xs font-medium">{muscle.sets_this_week}</span>
            <Progress 
              value={Math.min(100, (muscle.sets_this_week / muscle.max_recommended) * 100)}
              className={cn(
                "h-1.5 w-16",
                muscle.status === 'low' && "[&>div]:bg-yellow-500",
                muscle.status === 'optimal' && "[&>div]:bg-green-500",
                muscle.status === 'high' && "[&>div]:bg-blue-500"
              )}
            />
          </div>
        ))}
        
        {lowVolumeMuscles.length > 0 && (
          <p className="text-xs text-yellow-600 pt-1">
            ⚠️ {lowVolumeMuscles.map(m => m.muscle_group).join(', ')} below target
          </p>
        )}
      </CardContent>
    </Card>
  );
}

