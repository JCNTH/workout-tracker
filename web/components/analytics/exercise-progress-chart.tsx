'use client';

import { useState, useEffect, useMemo } from 'react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { 
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { 
  TrendingUp, 
  Trophy,
  Calendar,
  Dumbbell,
  Info,
  ChevronRight
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { useExercises } from '@/hooks/exercises/useExercises';
import { useExerciseHistory } from '@/hooks/progress/useProgress';
import { api } from '@/lib/api-client';
import { Skeleton } from '@/components/ui/skeleton';

const TIME_RANGES = [
  { value: '30', label: '30 Days' },
  { value: '90', label: '90 Days' },
  { value: '180', label: '6 Months' },
  { value: '365', label: '1 Year' },
];

export function ExerciseProgressChart() {
  const [selectedExercise, setSelectedExercise] = useState<string | null>(null);
  const [timeRange, setTimeRange] = useState('90');
  
  // Fetch exercises using hook
  const { data: exercises = [] } = useExercises();
  
  // Fetch exercise history using hook
  const { data: historyData, isLoading } = useExerciseHistory(
    selectedExercise || '',
    parseInt(timeRange)
  );
  
  // Auto-select first compound exercise when exercises load
  useEffect(() => {
    if (exercises.length > 0 && !selectedExercise) {
      const compound = exercises.find((e) => 
        ['bench', 'squat', 'deadlift', 'ohp', 'row'].some(k => 
          e.name.toLowerCase().includes(k)
        )
      );
      if (compound?.id) setSelectedExercise(compound.id);
    }
  }, [exercises, selectedExercise]);

  // Calculate chart dimensions
  const chartData = useMemo(() => {
    if (!historyData?.e1rm_trend || historyData.e1rm_trend.length === 0) return null;
    
    const trend = historyData.e1rm_trend;
    const maxE1rm = Math.max(...trend.map(t => t.e1rm));
    const minE1rm = Math.min(...trend.map(t => t.e1rm));
    const range = maxE1rm - minE1rm || 1;
    
    // Add 10% padding
    const paddedMin = minE1rm - range * 0.1;
    const paddedMax = maxE1rm + range * 0.1;
    const paddedRange = paddedMax - paddedMin;
    
    return {
      points: trend.map((t, i) => ({
        x: (i / (trend.length - 1)) * 100,
        y: 100 - ((t.e1rm - paddedMin) / paddedRange) * 100,
        e1rm: t.e1rm,
        date: t.date,
      })),
      maxE1rm,
      minE1rm,
      paddedMax,
      paddedMin,
    };
  }, [historyData]);

  // Create SVG path
  const pathD = useMemo(() => {
    if (!chartData || chartData.points.length === 0) return '';
    
    return chartData.points.reduce((path, point, i) => {
      if (i === 0) return `M ${point.x} ${point.y}`;
      return `${path} L ${point.x} ${point.y}`;
    }, '');
  }, [chartData]);

  // Calculate improvement
  const improvement = useMemo(() => {
    if (!historyData?.e1rm_trend || historyData.e1rm_trend.length < 2) return null;
    
    const first = historyData.e1rm_trend[0].e1rm;
    const last = historyData.e1rm_trend[historyData.e1rm_trend.length - 1].e1rm;
    const change = last - first;
    const percent = ((change / first) * 100).toFixed(1);
    
    return { change, percent, isPositive: change >= 0 };
  }, [historyData]);

  return (
    <Card className="overflow-hidden">
      <CardHeader>
        <div className="flex items-start justify-between gap-4">
          <div>
            <CardTitle className="flex items-center gap-2">
              <TrendingUp className="size-5 text-primary" />
              Strength Progress
            </CardTitle>
            <CardDescription>Estimated 1RM trend over time</CardDescription>
          </div>
          
          <div className="flex gap-2">
            <Select value={selectedExercise || ''} onValueChange={setSelectedExercise}>
              <SelectTrigger className="w-[180px] h-9">
                <SelectValue placeholder="Select exercise" />
              </SelectTrigger>
              <SelectContent>
                {exercises.map((ex) => (
                  <SelectItem key={ex.id} value={ex.id}>
                    {ex.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            
            <Select value={timeRange} onValueChange={setTimeRange}>
              <SelectTrigger className="w-[110px] h-9">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {TIME_RANGES.map((range) => (
                  <SelectItem key={range.value} value={range.value}>
                    {range.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>
      </CardHeader>
      
      <CardContent>
        {isLoading ? (
          <div className="space-y-4">
            <div className="grid grid-cols-4 gap-4">
              <div>
                <Skeleton className="h-3 w-20 mb-2" />
                <Skeleton className="h-7 w-24" />
              </div>
              <div>
                <Skeleton className="h-3 w-20 mb-2" />
                <Skeleton className="h-7 w-28" />
              </div>
              <div>
                <Skeleton className="h-3 w-20 mb-2" />
                <Skeleton className="h-7 w-20" />
              </div>
              <div>
                <Skeleton className="h-3 w-20 mb-2" />
                <Skeleton className="h-7 w-20" />
              </div>
            </div>
            <Skeleton className="h-48 w-full rounded-lg" />
            <div className="flex items-center justify-between">
              <Skeleton className="h-3 w-20" />
              <Skeleton className="h-3 w-20" />
            </div>
          </div>
        ) : !historyData || !chartData ? (
          <div className="h-64 flex flex-col items-center justify-center text-center">
            <Dumbbell className="size-10 text-muted-foreground/50 mb-3" />
            <p className="text-muted-foreground">No data for this exercise</p>
            <p className="text-sm text-muted-foreground">Log some sets to see your progress</p>
          </div>
        ) : (
          <>
            {/* Stats Bar */}
            <div className="grid grid-cols-4 gap-4 mb-6">
              <div>
                <p className="text-xs text-muted-foreground">Current Best</p>
                <p className="text-xl font-semibold">
                  {historyData.current_best_e1rm?.toFixed(1) || '-'} kg
                </p>
              </div>
              <div>
                <p className="text-xs text-muted-foreground">Progress</p>
                <p className={cn(
                  "text-xl font-semibold flex items-center",
                  improvement?.isPositive ? "text-green-600" : "text-red-600"
                )}>
                  {improvement ? (
                    <>
                      {improvement.isPositive ? '+' : ''}{improvement.change.toFixed(1)} kg
                      <span className="text-xs ml-1">({improvement.percent}%)</span>
                    </>
                  ) : '-'}
                </p>
              </div>
              <div>
                <p className="text-xs text-muted-foreground">Sessions</p>
                <p className="text-xl font-semibold">{historyData.total_sessions}</p>
              </div>
              <div>
                <p className="text-xs text-muted-foreground">Total Sets</p>
                <p className="text-xl font-semibold">{historyData.total_sets}</p>
              </div>
            </div>

            {/* Chart */}
            <div className="relative h-48 mb-4">
              {/* Y-axis labels */}
              <div className="absolute left-0 top-0 bottom-0 w-10 flex flex-col justify-between text-xs text-muted-foreground">
                <span>{chartData.paddedMax.toFixed(0)}</span>
                <span>{((chartData.paddedMax + chartData.paddedMin) / 2).toFixed(0)}</span>
                <span>{chartData.paddedMin.toFixed(0)}</span>
              </div>
              
              {/* Chart area */}
              <div className="absolute left-12 right-0 top-0 bottom-6 border-l border-b border-border">
                <svg 
                  viewBox="0 0 100 100" 
                  preserveAspectRatio="none"
                  className="w-full h-full"
                >
                  {/* Grid lines */}
                  <line x1="0" y1="25" x2="100" y2="25" stroke="currentColor" strokeWidth="0.1" className="text-border" />
                  <line x1="0" y1="50" x2="100" y2="50" stroke="currentColor" strokeWidth="0.1" className="text-border" />
                  <line x1="0" y1="75" x2="100" y2="75" stroke="currentColor" strokeWidth="0.1" className="text-border" />
                  
                  {/* Gradient fill */}
                  <defs>
                    <linearGradient id="areaGradient" x1="0%" y1="0%" x2="0%" y2="100%">
                      <stop offset="0%" stopColor="hsl(var(--primary))" stopOpacity="0.3" />
                      <stop offset="100%" stopColor="hsl(var(--primary))" stopOpacity="0" />
                    </linearGradient>
                  </defs>
                  
                  {/* Area fill */}
                  {pathD && (
                    <path
                      d={`${pathD} L 100 100 L 0 100 Z`}
                      fill="url(#areaGradient)"
                    />
                  )}
                  
                  {/* Line */}
                  <path
                    d={pathD}
                    fill="none"
                    stroke="hsl(var(--primary))"
                    strokeWidth="0.5"
                    vectorEffect="non-scaling-stroke"
                    className="drop-shadow-sm"
                  />
                  
                  {/* Points */}
                  {chartData.points.map((point, i) => (
                    <circle
                      key={i}
                      cx={point.x}
                      cy={point.y}
                      r="1"
                      fill="hsl(var(--primary))"
                      className="hover:r-2 transition-all cursor-pointer"
                    />
                  ))}
                </svg>
              </div>
              
              {/* X-axis labels */}
              <div className="absolute left-12 right-0 bottom-0 flex justify-between text-xs text-muted-foreground">
                {chartData.points.length > 0 && (
                  <>
                    <span>{new Date(chartData.points[0].date).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}</span>
                    <span>{new Date(chartData.points[chartData.points.length - 1].date).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}</span>
                  </>
                )}
              </div>
            </div>

            {/* PR History */}
            {historyData.pr_history && historyData.pr_history.length > 0 && (
              <div className="border-t pt-4 mt-4">
                <h4 className="text-sm font-medium mb-2 flex items-center gap-2">
                  <Trophy className="size-4 text-yellow-500" />
                  PR History
                </h4>
                <div className="flex flex-wrap gap-2">
                  {historyData.pr_history.slice(-5).map((pr, i) => (
                    <Badge key={i} variant="secondary" className="gap-1">
                      <span className="font-medium">{pr.e1rm.toFixed(1)} kg</span>
                      <span className="text-muted-foreground">
                        {new Date(pr.date).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}
                      </span>
                    </Badge>
                  ))}
                </div>
              </div>
            )}

            {/* Formula note */}
            <p className="text-xs text-muted-foreground mt-4 flex items-center gap-1">
              <Info className="size-3" />
              {historyData.formulas_note}
            </p>
          </>
        )}
      </CardContent>
    </Card>
  );
}

// Compact card for single exercise on dashboard
export function ExerciseProgressCompact({ 
  exerciseId,
  exerciseName,
}: { 
  exerciseId: string;
  exerciseName: string;
}) {
  type CompactTrendPoint = { e1rm: number; date: string };
  const [data, setData] = useState<{
    current_best_e1rm: number | null;
    e1rm_trend: CompactTrendPoint[];
  } | null>(null);

  useEffect(() => {
    const fetchData = async () => {
      try {
        const res = await api.get<{ current_best_e1rm: number | null; e1rm_trend: CompactTrendPoint[] }>(
          `/api/analytics/exercise/${exerciseId}/history`,
          { days: 30 }
        );
        setData(res);
      } catch (err) {
        console.error('Failed to fetch exercise data');
      }
    };
    
    fetchData();
  }, [exerciseId]);

  if (!data || !data.current_best_e1rm) return null;

  const trend = data.e1rm_trend;
  const change = trend.length >= 2 
    ? trend[trend.length - 1].e1rm - trend[0].e1rm 
    : 0;

  return (
    <div className="flex items-center justify-between p-3 rounded-md bg-muted/50">
      <div className="flex items-center gap-3">
        <Dumbbell className="size-4 text-muted-foreground" />
        <div>
          <p className="text-sm font-medium">{exerciseName}</p>
          <p className="text-xs text-muted-foreground">e1RM</p>
        </div>
      </div>
      <div className="text-right">
        <p className="text-lg font-semibold">{data.current_best_e1rm.toFixed(1)} kg</p>
        {change !== 0 && (
          <p className={cn(
            "text-xs",
            change > 0 ? "text-green-600" : "text-red-600"
          )}>
            {change > 0 ? '+' : ''}{change.toFixed(1)} kg
          </p>
        )}
      </div>
    </div>
  );
}

