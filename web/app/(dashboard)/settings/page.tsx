'use client';

import { useState, useEffect } from 'react';
import { useAuth } from '@/lib/auth-context';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useRouter } from 'next/navigation';
import { Loader2 } from 'lucide-react';

// Import hooks
import { useNutritionGoals, useUpdateNutritionGoals } from '@/hooks/nutrition/useNutrition';

export default function SettingsPage() {
  const { user, signOut } = useAuth();
  const router = useRouter();
  
  const [calorieGoal, setCalorieGoal] = useState('2650');
  const [proteinGoal, setProteinGoal] = useState('180');
  const [carbsGoal, setCarbsGoal] = useState('300');
  const [fatGoal, setFatGoal] = useState('80');
  const [saved, setSaved] = useState(false);

  // Fetch nutrition goals using hooks
  const { data: nutritionGoals, isLoading: loadingGoals } = useNutritionGoals();
  const updateGoalsMutation = useUpdateNutritionGoals();

  // Set form values from fetched data
  useEffect(() => {
    if (nutritionGoals) {
      setCalorieGoal(String(nutritionGoals.calories || 2650));
      setProteinGoal(String(nutritionGoals.protein || 180));
      setCarbsGoal(String(nutritionGoals.carbs || 300));
      setFatGoal(String(nutritionGoals.fat || 80));
    }
  }, [nutritionGoals]);

  const saveGoals = async () => {
    if (!user) return;
    
    try {
      await updateGoalsMutation.mutateAsync({
        calories: parseFloat(calorieGoal),
        protein: parseFloat(proteinGoal),
        carbs: parseFloat(carbsGoal),
        fat: parseFloat(fatGoal),
        fiber: nutritionGoals?.fiber || 30,
      });
      
      setSaved(true);
      setTimeout(() => setSaved(false), 2000);
    } catch (err) {
      console.error('Failed to save goals:', err);
    }
  };

  const handleSignOut = async () => {
    await signOut();
    router.push('/login');
  };

  return (
    <div className="space-y-6 max-w-2xl">
      <div>
        <h1 className="text-2xl font-semibold">Settings</h1>
        <p className="text-muted-foreground">Manage your account and preferences</p>
      </div>

      {/* Account */}
      <Card>
        <CardHeader>
          <CardTitle>Account</CardTitle>
          <CardDescription>Your account details</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-2">
            <Label>Email</Label>
            <Input value={user?.email || ''} disabled />
          </div>
          <Button variant="destructive" onClick={handleSignOut}>
            Sign Out
          </Button>
        </CardContent>
      </Card>

      {/* Daily Goals */}
      <Card>
        <CardHeader>
          <CardTitle>Daily Goals</CardTitle>
          <CardDescription>Set your daily nutrition targets</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {loadingGoals ? (
            <div className="flex items-center justify-center py-8">
              <Loader2 className="size-6 animate-spin text-muted-foreground" />
            </div>
          ) : (
            <>
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label>Calories (kcal)</Label>
                  <Input
                    type="number"
                    value={calorieGoal}
                    onChange={(e) => setCalorieGoal(e.target.value)}
                  />
                </div>
                <div className="space-y-2">
                  <Label>Protein (g)</Label>
                  <Input
                    type="number"
                    value={proteinGoal}
                    onChange={(e) => setProteinGoal(e.target.value)}
                  />
                </div>
                <div className="space-y-2">
                  <Label>Carbs (g)</Label>
                  <Input
                    type="number"
                    value={carbsGoal}
                    onChange={(e) => setCarbsGoal(e.target.value)}
                  />
                </div>
                <div className="space-y-2">
                  <Label>Fat (g)</Label>
                  <Input
                    type="number"
                    value={fatGoal}
                    onChange={(e) => setFatGoal(e.target.value)}
                  />
                </div>
              </div>
              <Button 
                onClick={saveGoals}
                disabled={updateGoalsMutation.isPending}
              >
                {updateGoalsMutation.isPending ? (
                  <>
                    <Loader2 className="size-4 animate-spin mr-2" />
                    Saving...
                  </>
                ) : saved ? (
                  '✓ Saved'
                ) : (
                  'Save Goals'
                )}
              </Button>
            </>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
