'use client';

import { useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Trophy, TrendingUp, Scale, Dumbbell, BarChart3, Info, ExternalLink, Loader2, Calendar } from 'lucide-react';
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from 'recharts';
import { VolumeTracker } from '@/components/analytics/volume-tracker';
import { ExerciseStatsView } from '@/components/analytics/exercise-stats';
import { WeeklyInsights } from '@/components/analytics/weekly-insights';
import { ProgramStats } from '@/components/analytics/program-stats';

// Import hooks
import { useWeightTrend } from '@/hooks/weight/useWeight';
import { usePersonalRecords } from '@/hooks/progress/useProgress';

export default function ProgressPage() {
  const [timeRange, setTimeRange] = useState('90');
  
  // Fetch data using hooks
  const days = parseInt(timeRange);
  const { data: weightTrend, isLoading: loadingWeight } = useWeightTrend(days);
  const { data: personalRecords = [], isLoading: loadingPRs } = usePersonalRecords();

  // Weight data from trend
  const weightData = weightTrend?.entries || [];
  
  // Compute weight change from trend data
  const weightChange = weightTrend?.weight_change_30d || 
    (weightData.length >= 2 
      ? weightData[weightData.length - 1].weight_kg - weightData[0].weight_kg
      : 0);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold">Progress</h1>
        <p className="text-muted-foreground">Track your fitness journey over time</p>
      </div>

      <Tabs defaultValue="insights" className="space-y-6">
        <TabsList className="flex-wrap h-auto gap-1">
          <TabsTrigger value="insights" className="gap-2">
            <TrendingUp className="size-4" /> Insights
          </TabsTrigger>
          <TabsTrigger value="programs" className="gap-2">
            <Calendar className="size-4" /> Programs
          </TabsTrigger>
          <TabsTrigger value="lifts" className="gap-2">
            <Dumbbell className="size-4" /> Lifts
          </TabsTrigger>
          <TabsTrigger value="volume" className="gap-2">
            <BarChart3 className="size-4" /> Volume
          </TabsTrigger>
          <TabsTrigger value="weight" className="gap-2">
            <Scale className="size-4" /> Weight
          </TabsTrigger>
          <TabsTrigger value="prs" className="gap-2">
            <Trophy className="size-4" /> PRs
          </TabsTrigger>
        </TabsList>

        {/* Insights Tab - AI-powered weekly analysis */}
        <TabsContent value="insights" className="space-y-6">
          <WeeklyInsights />
        </TabsContent>

        {/* Programs Tab - Program-specific stats with graphs */}
        <TabsContent value="programs" className="space-y-6">
          <ProgramStats />
        </TabsContent>

        {/* Lifts Tab - Detailed exercise stats with charts */}
        <TabsContent value="lifts" className="space-y-6">
          <ExerciseStatsView />
          
          {/* Science References */}
          <Card className="bg-muted/30">
            <CardContent className="py-4">
              <div className="flex items-start gap-3">
                <Info className="size-4 mt-0.5 text-muted-foreground" />
                <div className="text-sm">
                  <p className="font-medium">Understanding e1RM (Estimated 1 Rep Max)</p>
                  <p className="text-muted-foreground mt-1">
                    Your e1RM is calculated using the Brzycki formula, validated in strength 
                    research (LeSuer et al. 1997). This gives you an accurate measure of strength 
                    progress without needing to test true maxes. e1RM = Weight × (36 / (37 - Reps))
                  </p>
                  <a 
                    href="https://pubmed.ncbi.nlm.nih.gov/9018517/"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 text-primary hover:underline mt-2"
                  >
                    View Research <ExternalLink className="size-3" />
                  </a>
                </div>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        {/* Volume Tab - Science-backed muscle group volume tracking */}
        <TabsContent value="volume" className="space-y-6">
          <VolumeTracker />
          
          {/* Research Card */}
          <Card className="bg-muted/30">
            <CardContent className="py-4">
              <div className="flex items-start gap-3">
                <Info className="size-4 mt-0.5 text-muted-foreground" />
                <div className="text-sm">
                  <p className="font-medium">Science-Based Volume Recommendations</p>
                  <p className="text-muted-foreground mt-1">
                    Research by Schoenfeld et al. (2017) established that 10-20 weekly sets per 
                    muscle group is optimal for hypertrophy. Sets below 10 may be insufficient, 
                    while above 20 shows diminishing returns.
                  </p>
                  <div className="flex flex-wrap gap-3 mt-3">
                    <a 
                      href="https://pubmed.ncbi.nlm.nih.gov/27433992/"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-primary hover:underline"
                    >
                      Volume Meta-Analysis <ExternalLink className="size-3" />
                    </a>
                    <a 
                      href="https://pubmed.ncbi.nlm.nih.gov/27102172/"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-primary hover:underline"
                    >
                      Training Frequency <ExternalLink className="size-3" />
                    </a>
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        {/* Weight Tab */}
        <TabsContent value="weight" className="space-y-6">
          <div className="flex items-center justify-between">
            <div className="flex gap-4">
              <Card className="px-4 py-3">
                <div className="text-sm text-muted-foreground">Current</div>
                <div className="text-xl font-semibold">
                  {loadingWeight ? (
                    <Loader2 className="size-5 animate-spin" />
                  ) : weightTrend?.current_weight ? (
                    `${weightTrend.current_weight.toFixed(1)} kg`
                  ) : weightData.length > 0 ? (
                    `${weightData[weightData.length - 1].weight_kg.toFixed(1)} kg`
                  ) : (
                    '--'
                  )}
                </div>
              </Card>
              <Card className="px-4 py-3">
                <div className="text-sm text-muted-foreground">Change</div>
                <div className={`text-xl font-semibold ${weightChange < 0 ? 'text-green-600' : weightChange > 0 ? 'text-orange-600' : ''}`}>
                  {weightChange > 0 ? '+' : ''}{weightChange.toFixed(1)} kg
                </div>
              </Card>
            </div>
            <Select value={timeRange} onValueChange={setTimeRange}>
              <SelectTrigger className="w-[120px]">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="30">30 Days</SelectItem>
                <SelectItem value="90">90 Days</SelectItem>
                <SelectItem value="365">1 Year</SelectItem>
              </SelectContent>
            </Select>
          </div>

          {loadingWeight ? (
            <Card>
              <CardContent className="flex items-center justify-center py-12">
                <Loader2 className="size-8 animate-spin text-muted-foreground" />
              </CardContent>
            </Card>
          ) : weightData.length === 0 ? (
            <Card>
              <CardContent className="flex flex-col items-center justify-center py-12 text-center">
                <Scale className="size-12 text-muted-foreground/50 mb-4" />
                <h3 className="font-medium">No weight data</h3>
                <p className="text-sm text-muted-foreground">Start logging your body weight</p>
              </CardContent>
            </Card>
          ) : (
            <Card>
              <CardHeader>
                <CardTitle>Weight Trend</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="h-[300px]">
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart data={weightData}>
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
                          borderRadius: '8px'
                        }}
                        formatter={(value: number) => [`${value} kg`, 'Weight']}
                      />
                      <Line 
                        type="monotone" 
                        dataKey="weight_kg" 
                        stroke="hsl(217, 91%, 60%)"
                        strokeWidth={2}
                        dot={{ fill: 'hsl(217, 91%, 60%)' }}
                      />
                    </LineChart>
                  </ResponsiveContainer>
                </div>
              </CardContent>
            </Card>
          )}
        </TabsContent>

        {/* PRs Tab */}
        <TabsContent value="prs" className="space-y-4">
          {loadingPRs ? (
            <Card>
              <CardContent className="flex items-center justify-center py-12">
                <Loader2 className="size-8 animate-spin text-muted-foreground" />
              </CardContent>
            </Card>
          ) : personalRecords.length === 0 ? (
            <Card>
              <CardContent className="flex flex-col items-center justify-center py-12 text-center">
                <Trophy className="size-12 text-muted-foreground/50 mb-4" />
                <h3 className="font-medium">No PRs yet</h3>
                <p className="text-sm text-muted-foreground">Hit new personal records to see them here</p>
              </CardContent>
            </Card>
          ) : (
            personalRecords.map(pr => (
              <Card key={pr.id}>
                <CardContent className="flex items-center justify-between py-4">
                  <div>
                    <div className="font-medium">{pr.exercise_name}</div>
                    <div className="text-sm text-muted-foreground">
                      {pr.date ? new Date(pr.date).toLocaleDateString() : ''}
                    </div>
                  </div>
                  <div className="flex items-center gap-3">
                    <div className="text-right">
                      <div className="text-xl font-semibold">{pr.weight_kg} kg</div>
                      <div className="text-sm text-muted-foreground">× {pr.reps} reps</div>
                    </div>
                    <Trophy className="size-6 text-yellow-500" />
                  </div>
                </CardContent>
              </Card>
            ))
          )}
        </TabsContent>
      </Tabs>
    </div>
  );
}
