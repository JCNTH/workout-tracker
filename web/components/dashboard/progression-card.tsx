'use client';

import { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { api } from '@/lib/api-client';
import { TrendingUp, TrendingDown, Minus, Target, Dumbbell, Loader2, ChevronRight, Info } from 'lucide-react';
import { cn } from '@/lib/utils';
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip"

interface WarmupSet {
  weight_kg: number;
  reps_min: number;
  reps_max: number;
}

interface ProgressionData {
  recommended_weight_kg: number;
  target_reps_min: number;
  target_reps_max: number;
  target_sets: number;
  confidence: number;
  reasoning: string;
  warmup_weights: WarmupSet[];
  estimated_1rm: number;
  progression_type: string;
}

interface ProgressionCardProps {
  exerciseId: string;
  exerciseName: string;
  targetRepsMin?: number;
  targetRepsMax?: number;
  targetSets?: number;
  className?: string;
}

export function ProgressionCard({
  exerciseId,
  exerciseName,
  targetRepsMin = 6,
  targetRepsMax = 10,
  targetSets = 3,
  className
}: ProgressionCardProps) {
  const [data, setData] = useState<ProgressionData | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [showWarmups, setShowWarmups] = useState(false);

  useEffect(() => {
    fetchProgression();
  }, [exerciseId]);

  const fetchProgression = async () => {
    setIsLoading(true);
    try {
      const response = await api.post<ProgressionData>(`/api/coach/progression/${exerciseId}`, {
        exercise_name: exerciseName,
        target_reps_min: targetRepsMin,
        target_reps_max: targetRepsMax,
        target_sets: targetSets,
        num_warmups: 3,
      });
      setData(response);
    } catch (error) {
      console.error('Failed to fetch progression:', error);
      setData(null);
    } finally {
      setIsLoading(false);
    }
  };

  const getProgressionIcon = () => {
    if (!data) return <Minus className="size-4" />;
    switch (data.progression_type) {
      case 'weight_increase':
        return <TrendingUp className="size-4 text-green-500" />;
      case 'rep_increase':
        return <TrendingUp className="size-4 text-blue-500" />;
      case 'deload':
        return <TrendingDown className="size-4 text-orange-500" />;
      default:
        return <Minus className="size-4 text-muted-foreground" />;
    }
  };

  const getProgressionBadge = () => {
    if (!data) return null;
    const variants: Record<string, { variant: "default" | "secondary" | "destructive" | "outline"; label: string }> = {
      weight_increase: { variant: 'default', label: 'Increase Weight' },
      rep_increase: { variant: 'secondary', label: 'Add Reps' },
      maintain: { variant: 'outline', label: 'Maintain' },
      deload: { variant: 'destructive', label: 'Deload' },
      initial: { variant: 'outline', label: 'Start Fresh' },
    };
    const config = variants[data.progression_type] || variants.maintain;
    return <Badge variant={config.variant}>{config.label}</Badge>;
  };

  if (isLoading) {
    return (
      <Card className={cn("", className)}>
        <CardContent className="flex items-center justify-center py-8">
          <Loader2 className="size-5 animate-spin text-muted-foreground" />
        </CardContent>
      </Card>
    );
  }

  if (!data || data.recommended_weight_kg === 0) {
    return (
      <Card className={cn("", className)}>
        <CardHeader className="pb-2">
          <CardTitle className="text-sm font-medium flex items-center gap-2">
            <Target className="size-4 text-muted-foreground" />
            Next Session
          </CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-sm text-muted-foreground">
            No previous data. Log your first workout to get recommendations!
          </p>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className={cn("", className)}>
      <CardHeader className="pb-2">
        <div className="flex items-center justify-between">
          <CardTitle className="text-sm font-medium flex items-center gap-2">
            <Target className="size-4 text-muted-foreground" />
            Next Session
          </CardTitle>
          {getProgressionBadge()}
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        {/* Main recommendation */}
        <div className="flex items-center gap-4">
          <div className="flex items-center gap-2">
            {getProgressionIcon()}
            <span className="text-2xl font-semibold">{data.recommended_weight_kg}kg</span>
          </div>
          <div className="text-sm text-muted-foreground">
            {data.target_sets} × {data.target_reps_min}-{data.target_reps_max} reps
          </div>
        </div>

        {/* Estimated 1RM */}
        {data.estimated_1rm > 0 && (
          <div className="flex items-center gap-2 text-sm">
            <Dumbbell className="size-3.5 text-muted-foreground" />
            <span className="text-muted-foreground">Estimated 1RM:</span>
            <span className="font-medium">{data.estimated_1rm}kg</span>
          </div>
        )}

        {/* Reasoning */}
        <div className="flex items-start gap-2 text-sm text-muted-foreground bg-muted/50 rounded-md p-2">
          <Info className="size-3.5 mt-0.5 shrink-0" />
          <p>{data.reasoning}</p>
        </div>

        {/* Warmup sets */}
        {data.warmup_weights.length > 0 && (
          <div>
            <Button 
              variant="ghost" 
              size="sm" 
              className="p-0 h-auto font-normal text-muted-foreground hover:text-foreground"
              onClick={() => setShowWarmups(!showWarmups)}
            >
              <ChevronRight className={cn("size-4 transition-transform", showWarmups && "rotate-90")} />
              Warmup Sets ({data.warmup_weights.length})
            </Button>
            
            {showWarmups && (
              <div className="mt-2 space-y-1 pl-5">
                {data.warmup_weights.map((warmup, i) => (
                  <div key={i} className="flex items-center gap-3 text-sm text-muted-foreground">
                    <span className="w-12">Set {i + 1}</span>
                    <span className="font-medium text-foreground">{warmup.weight_kg}kg</span>
                    <span>× {warmup.reps_min}-{warmup.reps_max}</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Confidence indicator */}
        <TooltipProvider>
          <Tooltip>
            <TooltipTrigger asChild>
              <div className="flex items-center gap-2">
                <div className="flex-1 h-1.5 bg-muted rounded-full overflow-hidden">
                  <div 
                    className={cn(
                      "h-full rounded-full transition-all",
                      data.confidence >= 0.8 ? "bg-green-500" :
                      data.confidence >= 0.6 ? "bg-yellow-500" : "bg-orange-500"
                    )}
                    style={{ width: `${data.confidence * 100}%` }}
                  />
                </div>
                <span className="text-xs text-muted-foreground">{Math.round(data.confidence * 100)}%</span>
              </div>
            </TooltipTrigger>
            <TooltipContent>
              <p>Algorithm confidence based on data quality</p>
            </TooltipContent>
          </Tooltip>
        </TooltipProvider>
      </CardContent>
    </Card>
  );
}

