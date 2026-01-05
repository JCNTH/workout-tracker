'use client';

import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { useWeeklyInsights, useRefreshInsights } from '@/hooks/progress/useProgress';
import { 
  Brain, 
  TrendingUp, 
  TrendingDown,
  Flame,
  Dumbbell,
  RefreshCw,
  Scale,
  Calendar,
  Utensils,
  Sparkles
} from 'lucide-react';
import { cn } from '@/lib/utils';

export function WeeklyInsights() {
  const { data, isLoading, error, refetch } = useWeeklyInsights();
  const refreshInsights = useRefreshInsights();

  if (isLoading) {
    return (
      <div className="space-y-4">
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          {[1, 2, 3, 4].map((i) => (
            <Card key={i} className="p-4 border-subtle h-24 animate-pulse bg-muted/50" />
          ))}
        </div>
        <Card className="h-64 animate-pulse bg-muted/50" />
      </div>
    );
  }

  if (error || !data?.success) {
    return (
      <Card>
        <CardContent className="flex flex-col items-center justify-center py-12 text-center">
          <div className="size-12 rounded-full bg-red-50 flex items-center justify-center mb-4">
            <RefreshCw className="size-6 text-red-500" />
          </div>
          <h3 className="text-lg font-semibold mb-2">Insights Unavailable</h3>
          <p className="text-muted-foreground text-sm max-w-xs mb-6">
            {error instanceof Error ? error.message : data?.error || 'Failed to load your weekly performance insights.'}
          </p>
          <Button variant="outline" size="sm" onClick={() => refetch()}>
            <RefreshCw className="size-4 mr-2" />
            Try Again
          </Button>
        </CardContent>
      </Card>
    );
  }

  const stats = data.stats;
  const exercises = data.exercise_summary;

  const renderAIInsights = () => {
    if (!data.ai_insights) return null;

    return (
      <Card className="overflow-hidden border-teal/20">
        <CardHeader className="pb-3 bg-primary/5">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <div className="flex size-8 items-center justify-center rounded-full bg-primary text-white shadow-sm">
                <Brain className="size-4" />
              </div>
              <div>
                <CardTitle className="text-base font-semibold">AI Coaching Report</CardTitle>
                <p className="text-xs text-muted-foreground">
                  Personalized analysis & strategy
                  {data.insights_cached && <span className="ml-1 opacity-70">• Cached</span>}
                </p>
              </div>
            </div>
            <Button 
              variant="ghost" 
              size="sm" 
              onClick={() => refreshInsights.mutate()} 
              disabled={refreshInsights.isPending}
              className="h-8 px-2 hover:bg-primary/10 gap-1"
            >
              {refreshInsights.isPending ? (
                <RefreshCw className="size-4 animate-spin" />
              ) : (
                <>
                  <Sparkles className="size-3" />
                  <span className="text-xs">Refresh</span>
                </>
              )}
            </Button>
          </div>
        </CardHeader>
        <CardContent className="pt-6 space-y-4">
          {data.ai_insights.split('\n\n').map((paragraph, idx) => {
            const isCritical = paragraph.toLowerCase().includes('critical') || 
                             paragraph.toLowerCase().includes('red flag') ||
                             paragraph.toLowerCase().includes('undereating');
            const isTip = paragraph.toLowerCase().includes('tip') || 
                         paragraph.toLowerCase().includes('actionable');
            const isGoal = paragraph.toLowerCase().includes('goal') || 
                          paragraph.toLowerCase().includes('target');

            return (
              <div 
                key={idx} 
                className={cn(
                  "p-4 rounded-xl border transition-all duration-200",
                  isCritical ? "bg-red-50/50 border-red-100 text-red-900" : 
                  isTip ? "bg-amber-50/50 border-amber-100 text-amber-900" :
                  isGoal ? "bg-primary/5 border-primary/10 text-primary" :
                  "bg-muted/30 border-border"
                )}
              >
                <div className="flex gap-3">
                  <div className="mt-0.5 shrink-0">
                    {isCritical ? <Flame className="size-4 text-red-600" /> : 
                     isTip ? <TrendingUp className="size-4 text-amber-600" /> :
                     isGoal ? <Scale className="size-4 text-primary" /> :
                     <Brain className="size-4 text-muted-foreground" />}
                  </div>
                  <div className="text-sm leading-relaxed whitespace-pre-wrap font-medium">
                    {paragraph.replace(/^\*\*.*?\*\*\s*/, '')}
                  </div>
                </div>
              </div>
            );
          })}
        </CardContent>
      </Card>
    );
  };

  return (
    <div className="space-y-6">
      {/* Stats Overview */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {stats?.current_weight_kg && (
          <Card className="p-4 border-subtle hover-lift">
            <div className="flex items-center gap-2 text-muted-foreground text-xs font-medium uppercase tracking-wider mb-2">
              <Scale className="size-3" />
              Weight
            </div>
            <div className="text-2xl font-bold tracking-tight">
              {stats.current_weight_kg} <span className="text-sm font-normal text-muted-foreground">kg</span>
            </div>
            {stats.weight_change_kg !== null && (
              <div className={cn(
                "text-xs font-medium mt-1 flex items-center gap-1",
                stats.weight_change_kg < 0 ? "text-green-600" : stats.weight_change_kg > 0 ? "text-orange-600" : "text-muted-foreground"
              )}>
                {stats.weight_change_kg < 0 ? <TrendingDown className="size-3" /> : <TrendingUp className="size-3" />}
                {stats.weight_change_kg > 0 ? '+' : ''}{stats.weight_change_kg} kg
              </div>
            )}
          </Card>
        )}

        {stats?.estimated_tdee && (
          <Card className="p-4 border-subtle hover-lift">
            <div className="flex items-center gap-2 text-muted-foreground text-xs font-medium uppercase tracking-wider mb-2">
              <Flame className="size-3" />
              TDEE
            </div>
            <div className="text-2xl font-bold tracking-tight">{stats.estimated_tdee}</div>
            <div className="text-xs text-muted-foreground font-medium">cal/day</div>
          </Card>
        )}

        <Card className="p-4 border-subtle hover-lift">
          <div className="flex items-center gap-2 text-muted-foreground text-xs font-medium uppercase tracking-wider mb-2">
            <Utensils className="size-3" />
            Daily Avg
          </div>
          <div className="text-2xl font-bold tracking-tight">{stats?.avg_daily_calories || 0}</div>
          <div className="text-xs text-muted-foreground font-medium">{stats?.avg_daily_protein_g || 0}g protein</div>
        </Card>

        <Card className="p-4 border-subtle hover-lift">
          <div className="flex items-center gap-2 text-muted-foreground text-xs font-medium uppercase tracking-wider mb-2">
            <Calendar className="size-3" />
            Adherence
          </div>
          <div className="text-2xl font-bold tracking-tight">{stats?.workouts_completed || 0}</div>
          <div className="text-xs text-muted-foreground font-medium">completed</div>
        </Card>
      </div>

      {/* AI Insights */}
      {renderAIInsights()}

      {/* Exercise Progress Summary */}
      {exercises && Object.keys(exercises).length > 0 && (
        <Card className="border-subtle">
          <CardHeader className="pb-3 border-b">
            <div className="flex items-center gap-2">
              <Dumbbell className="size-4 text-primary" />
              <CardTitle className="text-sm font-bold uppercase tracking-widest">Performance History</CardTitle>
            </div>
          </CardHeader>
          <CardContent className="pt-4">
            <div className="space-y-1">
              {Object.entries(exercises).slice(0, 6).map(([name, info]) => (
                <div key={name} className="flex items-center justify-between py-3 px-2 rounded-lg hover:bg-muted/50 transition-colors">
                  <div>
                    <div className="font-semibold text-sm">{name}</div>
                    <div className="text-xs text-muted-foreground">
                      {info.sets_logged} sets logged across {info.dates.length} sessions
                    </div>
                  </div>
                  <Badge variant="secondary" className="bg-primary/10 text-primary border-none font-bold">
                    {info.max_weight_kg} kg
                  </Badge>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      {/* No AI message */}
      {!data.ai_insights && (
        <Card className="bg-muted/30 border-dashed border-2">
          <CardContent className="py-12 text-center">
            <Brain className="size-12 mx-auto mb-4 text-muted-foreground opacity-20" />
            <h3 className="text-base font-semibold text-muted-foreground">
              {data.ai_available ? "Generate AI Insights" : "AI Coaching Unavailable"}
            </h3>
            <p className="text-sm text-muted-foreground max-w-xs mx-auto mt-1">
              {data.ai_available 
                ? "Click below to generate personalized coaching insights based on your training data."
                : "Configure your Anthropic API key in the backend to receive personalized insights."
              }
            </p>
            {data.ai_available && (
              <Button 
                onClick={() => refreshInsights.mutate()} 
                disabled={refreshInsights.isPending}
                className="mt-4"
              >
                {refreshInsights.isPending ? (
                  <>
                    <RefreshCw className="size-4 mr-2 animate-spin" />
                    Generating...
                  </>
                ) : (
                  <>
                    <Sparkles className="size-4 mr-2" />
                    Generate Insights
                  </>
                )}
              </Button>
            )}
          </CardContent>
        </Card>
      )}
    </div>
  );
}

