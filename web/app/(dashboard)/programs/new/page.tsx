'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/lib/auth-context';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Separator } from '@/components/ui/separator';
import { 
  ChevronLeft, 
  Target, 
  Dumbbell,
  Scale,
  Flame,
  Footprints,
  Calendar,
} from 'lucide-react';
import Link from 'next/link';

const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000';

export default function NewProgramPage() {
  const router = useRouter();
  const { session } = useAuth();
  
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [formData, setFormData] = useState({
    name: '',
    description: '',
    start_date: new Date().toISOString().split('T')[0],
    target_duration_weeks: 8,
    
    // Goals
    goal_bench_kg: '',
    goal_squat_kg: '',
    goal_deadlift_kg: '',
    goal_ohp_kg: '',
    
    // Starting metrics
    starting_weight_kg: '',
    starting_body_fat: '',
    starting_bench_kg: '',
    starting_squat_kg: '',
    starting_deadlift_kg: '',
    starting_ohp_kg: '',
    
    // Targets
    calorie_target: '',
    step_target: '10000',
  });

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    const { name, value } = e.target;
    setFormData(prev => ({ ...prev, [name]: value }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!session?.access_token) return;
    
    setIsSubmitting(true);
    
    try {
      const payload = {
        name: formData.name,
        description: formData.description || null,
        start_date: formData.start_date,
        target_duration_weeks: parseInt(formData.target_duration_weeks.toString()),
        goal_bench_kg: formData.goal_bench_kg ? parseFloat(formData.goal_bench_kg) : null,
        goal_squat_kg: formData.goal_squat_kg ? parseFloat(formData.goal_squat_kg) : null,
        goal_deadlift_kg: formData.goal_deadlift_kg ? parseFloat(formData.goal_deadlift_kg) : null,
        goal_ohp_kg: formData.goal_ohp_kg ? parseFloat(formData.goal_ohp_kg) : null,
        starting_weight_kg: formData.starting_weight_kg ? parseFloat(formData.starting_weight_kg) : null,
        starting_body_fat: formData.starting_body_fat ? parseFloat(formData.starting_body_fat) : null,
        starting_bench_kg: formData.starting_bench_kg ? parseFloat(formData.starting_bench_kg) : null,
        starting_squat_kg: formData.starting_squat_kg ? parseFloat(formData.starting_squat_kg) : null,
        starting_deadlift_kg: formData.starting_deadlift_kg ? parseFloat(formData.starting_deadlift_kg) : null,
        starting_ohp_kg: formData.starting_ohp_kg ? parseFloat(formData.starting_ohp_kg) : null,
        calorie_target: formData.calorie_target ? parseInt(formData.calorie_target) : null,
        step_target: parseInt(formData.step_target),
      };

      const res = await fetch(`${API_URL}/api/programs`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${session.access_token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(payload),
      });

      if (res.ok) {
        const newProgram = await res.json();
        router.push(`/programs/${newProgram.id}`);
      } else {
        console.error('Failed to create program');
      }
    } catch (error) {
      console.error('Error creating program:', error);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      {/* Header */}
      <div className="flex items-center gap-4">
        <Link href="/programs">
          <Button variant="ghost" size="icon">
            <ChevronLeft className="size-5" />
          </Button>
        </Link>
        <div>
          <h1 className="text-2xl font-semibold">New Training Program</h1>
          <p className="text-muted-foreground">Create a mesocycle to track your progress</p>
        </div>
      </div>

      <form onSubmit={handleSubmit} className="space-y-6">
        {/* Basic Info */}
        <Card>
          <CardHeader>
            <CardTitle className="text-base flex items-center gap-2">
              <Target className="size-4" /> Program Details
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="name">Program Name *</Label>
              <Input
                id="name"
                name="name"
                value={formData.name}
                onChange={handleChange}
                placeholder="e.g., Summer Bulk, Strength Phase 1"
                required
              />
            </div>
            
            <div className="space-y-2">
              <Label htmlFor="description">Description</Label>
              <Textarea
                id="description"
                name="description"
                value={formData.description}
                onChange={handleChange}
                placeholder="What's the focus of this program?"
                rows={2}
              />
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="start_date">Start Date</Label>
                <Input
                  id="start_date"
                  name="start_date"
                  type="date"
                  value={formData.start_date}
                  onChange={handleChange}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="target_duration_weeks">Duration (weeks)</Label>
                <Input
                  id="target_duration_weeks"
                  name="target_duration_weeks"
                  type="number"
                  min="1"
                  max="52"
                  value={formData.target_duration_weeks}
                  onChange={handleChange}
                />
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Strength Goals */}
        <Card>
          <CardHeader>
            <CardTitle className="text-base flex items-center gap-2">
              <Dumbbell className="size-4" /> Strength Goals
            </CardTitle>
            <CardDescription>Target lifts by the end of this program (kg)</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              <div className="space-y-2">
                <Label htmlFor="goal_bench_kg">Bench Press</Label>
                <Input
                  id="goal_bench_kg"
                  name="goal_bench_kg"
                  type="number"
                  step="0.5"
                  value={formData.goal_bench_kg}
                  onChange={handleChange}
                  placeholder="102"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="goal_squat_kg">Squat</Label>
                <Input
                  id="goal_squat_kg"
                  name="goal_squat_kg"
                  type="number"
                  step="0.5"
                  value={formData.goal_squat_kg}
                  onChange={handleChange}
                  placeholder="143"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="goal_deadlift_kg">Deadlift</Label>
                <Input
                  id="goal_deadlift_kg"
                  name="goal_deadlift_kg"
                  type="number"
                  step="0.5"
                  value={formData.goal_deadlift_kg}
                  onChange={handleChange}
                  placeholder="184"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="goal_ohp_kg">OHP</Label>
                <Input
                  id="goal_ohp_kg"
                  name="goal_ohp_kg"
                  type="number"
                  step="0.5"
                  value={formData.goal_ohp_kg}
                  onChange={handleChange}
                  placeholder="60"
                />
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Starting Metrics */}
        <Card>
          <CardHeader>
            <CardTitle className="text-base flex items-center gap-2">
              <Scale className="size-4" /> Starting Metrics
            </CardTitle>
            <CardDescription>Record your starting point to track progress</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="starting_weight_kg">Body Weight (kg)</Label>
                <Input
                  id="starting_weight_kg"
                  name="starting_weight_kg"
                  type="number"
                  step="0.1"
                  value={formData.starting_weight_kg}
                  onChange={handleChange}
                  placeholder="75"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="starting_body_fat">Body Fat (%)</Label>
                <Input
                  id="starting_body_fat"
                  name="starting_body_fat"
                  type="number"
                  step="0.1"
                  value={formData.starting_body_fat}
                  onChange={handleChange}
                  placeholder="15"
                />
              </div>
            </div>
            
            <Separator />
            
            <div className="text-sm font-medium">Current Lift Maxes (kg)</div>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              <div className="space-y-2">
                <Label htmlFor="starting_bench_kg">Bench</Label>
                <Input
                  id="starting_bench_kg"
                  name="starting_bench_kg"
                  type="number"
                  step="0.5"
                  value={formData.starting_bench_kg}
                  onChange={handleChange}
                  placeholder="80"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="starting_squat_kg">Squat</Label>
                <Input
                  id="starting_squat_kg"
                  name="starting_squat_kg"
                  type="number"
                  step="0.5"
                  value={formData.starting_squat_kg}
                  onChange={handleChange}
                  placeholder="100"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="starting_deadlift_kg">Deadlift</Label>
                <Input
                  id="starting_deadlift_kg"
                  name="starting_deadlift_kg"
                  type="number"
                  step="0.5"
                  value={formData.starting_deadlift_kg}
                  onChange={handleChange}
                  placeholder="140"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="starting_ohp_kg">OHP</Label>
                <Input
                  id="starting_ohp_kg"
                  name="starting_ohp_kg"
                  type="number"
                  step="0.5"
                  value={formData.starting_ohp_kg}
                  onChange={handleChange}
                  placeholder="40"
                />
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Daily Targets */}
        <Card>
          <CardHeader>
            <CardTitle className="text-base flex items-center gap-2">
              <Flame className="size-4" /> Daily Targets
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="calorie_target" className="flex items-center gap-2">
                  <Flame className="size-4 text-orange-500" /> Calories
                </Label>
                <Input
                  id="calorie_target"
                  name="calorie_target"
                  type="number"
                  value={formData.calorie_target}
                  onChange={handleChange}
                  placeholder="2650"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="step_target" className="flex items-center gap-2">
                  <Footprints className="size-4 text-blue-500" /> Steps
                </Label>
                <Input
                  id="step_target"
                  name="step_target"
                  type="number"
                  value={formData.step_target}
                  onChange={handleChange}
                  placeholder="10000"
                />
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Actions */}
        <div className="flex justify-end gap-3">
          <Link href="/programs">
            <Button variant="outline" type="button">Cancel</Button>
          </Link>
          <Button type="submit" disabled={isSubmitting || !formData.name}>
            {isSubmitting ? 'Creating...' : 'Create Program'}
          </Button>
        </div>
      </form>
    </div>
  );
}

