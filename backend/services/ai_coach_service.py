"""
AI Coach Service using Anthropic Claude API.

Provides personalized workout coaching, form tips, nutrition advice,
and progressive overload recommendations using AI analysis.
"""

import os
from typing import Optional
from dataclasses import dataclass

try:
    import anthropic
    ANTHROPIC_AVAILABLE = True
except ImportError:
    ANTHROPIC_AVAILABLE = False

from config import get_settings


@dataclass
class AICoachResponse:
    """Response from AI coach."""
    message: str
    model: str
    tokens_used: int
    success: bool
    error: Optional[str] = None


class AICoachService:
    """Service for AI-powered workout coaching and analysis."""
    
    SYSTEM_PROMPT = """You are an expert fitness coach and sports scientist with deep knowledge of:
- Progressive overload principles and periodization
- Strength training programming (PPL, Upper/Lower, Full Body splits)
- Hypertrophy and strength training research (Jeff Nippard, Dr. Mike Israetel, Greg Nuckols)
- Exercise biomechanics and form cues
- Nutrition for muscle building and fat loss (protein timing, caloric surplus/deficit)
- Recovery and fatigue management
- 1RM calculations (Brzycki, Epley formulas)

Your communication style:
- Concise and actionable advice
- Evidence-based recommendations citing research when relevant
- Encouraging but honest about limitations
- Adapt complexity to user's experience level

When analyzing workout data:
1. Calculate estimated 1RM trends
2. Identify stagnation or progress patterns
3. Suggest specific weight/rep adjustments
4. Consider volume, frequency, and intensity balance
5. Flag potential overtraining or undertraining

For nutrition advice:
- Reference TDEE and macro calculations
- Emphasize protein intake (1.6-2.2g/kg for muscle building)
- Discuss meal timing around workouts
- Address supplement basics (creatine, protein powder)

Always prioritize:
1. Safety and injury prevention
2. Sustainable long-term progress
3. Individual variation and recovery capacity"""

    def __init__(self):
        """Initialize AI Coach with Anthropic client."""
        settings = get_settings()
        self.api_key = settings.anthropic_api_key
        self.model = "claude-sonnet-4-20250514"
        self.client = None
        
        if ANTHROPIC_AVAILABLE and self.api_key:
            self.client = anthropic.Anthropic(api_key=self.api_key)
    
    @property
    def is_available(self) -> bool:
        """Check if AI service is available."""
        return self.client is not None
    
    def chat(
        self,
        user_message: str,
        context: Optional[str] = None,
        max_tokens: int = 1024
    ) -> AICoachResponse:
        """
        Send a message to the AI coach and get a response.
        
        Args:
            user_message: The user's question or message
            context: Optional context about the user's workout data
            max_tokens: Maximum tokens in response
            
        Returns:
            AICoachResponse with the coach's reply
        """
        if not self.is_available:
            return AICoachResponse(
                message="AI coaching is not available. Please configure your ANTHROPIC_API_KEY.",
                model="none",
                tokens_used=0,
                success=False,
                error="API key not configured"
            )
        
        try:
            # Build the user message with context
            full_message = user_message
            if context:
                full_message = f"Context about my training:\n{context}\n\nMy question: {user_message}"
            
            response = self.client.messages.create(
                model=self.model,
                max_tokens=max_tokens,
                system=self.SYSTEM_PROMPT,
                messages=[
                    {"role": "user", "content": full_message}
                ]
            )
            
            # Extract text from response
            message_text = ""
            if response.content:
                for block in response.content:
                    if hasattr(block, 'text'):
                        message_text += block.text
            
            return AICoachResponse(
                message=message_text,
                model=self.model,
                tokens_used=response.usage.input_tokens + response.usage.output_tokens,
                success=True
            )
            
        except Exception as e:
            return AICoachResponse(
                message=f"An error occurred while processing your request.",
                model=self.model,
                tokens_used=0,
                success=False,
                error=str(e)
            )
    
    def analyze_workout_performance(
        self,
        exercise_name: str,
        recent_sets: list[dict],
        target_reps_min: int,
        target_reps_max: int,
        goals: Optional[str] = None
    ) -> AICoachResponse:
        """
        Get AI analysis of workout performance and progression recommendations.
        
        Args:
            exercise_name: Name of the exercise
            recent_sets: List of recent sets [{weight_kg, reps, rpe}]
            target_reps_min: Lower bound of target rep range
            target_reps_max: Upper bound of target rep range
            goals: User's fitness goals
            
        Returns:
            AICoachResponse with analysis and recommendations
        """
        # Format the data for AI analysis
        sets_info = "\n".join([
            f"  - {s['weight_kg']}kg × {s['reps']} reps" + 
            (f" @ RPE {s.get('rpe', 'N/A')}" if s.get('rpe') else "")
            for s in recent_sets
        ])
        
        context = f"""
Exercise: {exercise_name}
Target Rep Range: {target_reps_min}-{target_reps_max}
Recent Working Sets:
{sets_info}
Goals: {goals or 'General strength and hypertrophy'}
"""
        
        prompt = f"""Analyze my {exercise_name} performance and provide:
1. Estimated 1RM based on my best recent set
2. Whether I should increase weight, reps, or maintain
3. Specific weight/rep recommendation for next session
4. Any form or technique considerations for this exercise
5. How this fits into overall programming

Be specific with numbers and concise in your response."""
        
        return self.chat(prompt, context=context)
    
    def get_nutrition_advice(
        self,
        current_weight_kg: float,
        goal: str,  # "bulk", "cut", "maintain"
        activity_level: str,
        current_calories: Optional[int] = None,
        current_protein: Optional[int] = None
    ) -> AICoachResponse:
        """
        Get AI nutrition recommendations.
        
        Args:
            current_weight_kg: User's current weight
            goal: "bulk", "cut", or "maintain"
            activity_level: "sedentary", "moderate", "active", "very_active"
            current_calories: Current daily calorie intake
            current_protein: Current daily protein intake
            
        Returns:
            AICoachResponse with nutrition recommendations
        """
        context = f"""
Current Weight: {current_weight_kg} kg
Goal: {goal}
Activity Level: {activity_level}
Current Calories: {current_calories or 'Not tracked'}
Current Protein: {current_protein or 'Not tracked'}g
"""
        
        prompt = f"""Based on my stats, provide:
1. Estimated TDEE calculation
2. Recommended daily calorie target for my goal ({goal})
3. Recommended macros (protein, carbs, fat) in grams
4. Key nutrition tips for {goal}ing
5. Any supplement recommendations

Be specific with numbers and practical advice."""
        
        return self.chat(prompt, context=context)
    
    def generate_deload_plan(
        self,
        current_split: str,
        weeks_training: int,
        fatigue_indicators: list[str]
    ) -> AICoachResponse:
        """
        Generate a deload week plan.
        
        Args:
            current_split: Current training split (e.g., "PPL", "Upper/Lower")
            weeks_training: Weeks since last deload
            fatigue_indicators: List of fatigue signs (e.g., ["decreased performance", "poor sleep"])
            
        Returns:
            AICoachResponse with deload recommendations
        """
        context = f"""
Current Split: {current_split}
Weeks Since Deload: {weeks_training}
Fatigue Signs: {', '.join(fatigue_indicators) if fatigue_indicators else 'None reported'}
"""
        
        prompt = """Design a deload week for me:
1. How much should I reduce volume (sets)?
2. How much should I reduce intensity (weight)?
3. Should I change exercise selection?
4. Any recovery protocols to add?
5. When should I return to normal training?

Provide a specific, actionable plan."""
        
        return self.chat(prompt, context=context)
    
    def analyze_program(
        self,
        weekly_schedule: list[dict],
        goals: str,
        experience_level: str
    ) -> AICoachResponse:
        """
        Analyze a training program and provide feedback.
        
        Args:
            weekly_schedule: List of daily workouts [{day, name, exercises}]
            goals: User's fitness goals
            experience_level: "beginner", "intermediate", "advanced"
            
        Returns:
            AICoachResponse with program analysis
        """
        schedule_info = ""
        for day in weekly_schedule:
            exercises = ", ".join(day.get('exercises', [])[:5])
            if len(day.get('exercises', [])) > 5:
                exercises += f" +{len(day['exercises']) - 5} more"
            schedule_info += f"\n{day['day']}: {day['name']} - {exercises}"
        
        context = f"""
Weekly Schedule:{schedule_info}

Goals: {goals}
Experience Level: {experience_level}
"""
        
        prompt = """Analyze my training program:
1. Volume per muscle group (is it appropriate?)
2. Exercise selection balance
3. Potential weaknesses or gaps
4. Recovery considerations
5. Specific improvements to consider

Be honest and constructive."""
        
        return self.chat(prompt, context=context)


# Singleton instance
_ai_coach_service: Optional[AICoachService] = None


def get_ai_coach_service() -> AICoachService:
    """Get or create AI coach service instance."""
    global _ai_coach_service
    if _ai_coach_service is None:
        _ai_coach_service = AICoachService()
    return _ai_coach_service

