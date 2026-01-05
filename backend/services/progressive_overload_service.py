"""
Progressive Overload Algorithm Service

Based on research from Jeff Nippard, PubMed studies, and established strength training principles:
- Double progression method: Increase reps within a range, then increase weight
- Compound lifts: 2.5-5% weight increase, aim for lower rep range
- Isolation lifts: 5-10% weight increase, aim for lower rep range
- Consider RPE (Rate of Perceived Exertion) for autoregulation
- Deload recommendations after 4-6 weeks of progressive overload

Key Principles:
1. If you hit the top of your rep range with good form, increase weight
2. After increasing weight, aim for the bottom of your rep range
3. Track volume (sets × reps × weight) over time
4. Use estimated 1RM to track strength progress
"""

from typing import Optional
from datetime import datetime, timedelta
from dataclasses import dataclass
from enum import Enum


class ExerciseType(Enum):
    """Type of exercise for progression calculation."""
    COMPOUND_UPPER = "compound_upper"  # Bench, OHP, Row
    COMPOUND_LOWER = "compound_lower"  # Squat, Deadlift, RDL
    ISOLATION_SMALL = "isolation_small"  # Curls, tricep extensions, lateral raises
    ISOLATION_LARGE = "isolation_large"  # Leg extension, leg curl, cable rows


@dataclass
class SetPerformance:
    """A single set's performance data."""
    weight_kg: float
    reps: int
    rpe: Optional[int] = None  # 1-10 scale
    is_warmup: bool = False
    date: Optional[datetime] = None


@dataclass
class ProgressionRecommendation:
    """Recommendation for next session."""
    recommended_weight_kg: float
    target_reps_min: int
    target_reps_max: int
    target_sets: int
    confidence: float  # 0-1, how confident the algorithm is
    reasoning: str
    warmup_weights: list[dict]  # List of {weight_kg, reps} for warmups
    estimated_1rm: float
    progression_type: str  # "weight_increase", "rep_increase", "maintain", "deload"


class ProgressiveOverloadService:
    """Service for calculating progressive overload recommendations."""
    
    # Weight increment standards (in kg)
    WEIGHT_INCREMENTS = {
        ExerciseType.COMPOUND_UPPER: 2.5,  # 5 lbs / 2.5 kg
        ExerciseType.COMPOUND_LOWER: 5.0,  # 10 lbs / 5 kg
        ExerciseType.ISOLATION_SMALL: 1.25,  # 2.5 lbs / 1.25 kg
        ExerciseType.ISOLATION_LARGE: 2.5,  # 5 lbs / 2.5 kg
    }
    
    # Compound exercise identifiers
    COMPOUND_UPPER_EXERCISES = {
        "bench press", "incline bench", "overhead press", "ohp", "barbell row",
        "dumbbell press", "incline dumbbell press", "chest supported row",
        "bent over row", "pendlay row", "t-bar row", "bench press (paused)"
    }
    
    COMPOUND_LOWER_EXERCISES = {
        "squat", "deadlift", "romanian deadlift", "rdl", "barbell rdl",
        "front squat", "leg press", "hack squat", "sumo deadlift"
    }
    
    @classmethod
    def classify_exercise(cls, exercise_name: str) -> ExerciseType:
        """Classify an exercise by type for progression purposes."""
        name_lower = exercise_name.lower()
        
        if any(ex in name_lower for ex in cls.COMPOUND_UPPER_EXERCISES):
            return ExerciseType.COMPOUND_UPPER
        elif any(ex in name_lower for ex in cls.COMPOUND_LOWER_EXERCISES):
            return ExerciseType.COMPOUND_LOWER
        elif any(kw in name_lower for kw in ["curl", "extension", "raise", "fly", "pushdown", "pulldown", "pullover"]):
            return ExerciseType.ISOLATION_SMALL
        else:
            return ExerciseType.ISOLATION_LARGE
    
    @staticmethod
    def calculate_estimated_1rm(weight: float, reps: int) -> float:
        """
        Calculate estimated 1RM using Brzycki formula.
        
        Brzycki: 1RM = weight × (36 / (37 - reps))
        More accurate for reps < 10, commonly used in powerlifting.
        """
        if reps >= 37:
            return weight  # Formula breaks down at high reps
        if reps == 1:
            return weight
        return weight * (36 / (37 - reps))
    
    @staticmethod
    def calculate_epley_1rm(weight: float, reps: int) -> float:
        """
        Calculate estimated 1RM using Epley formula.
        
        Epley: 1RM = weight × (1 + 0.0333 × reps)
        Good for higher rep ranges.
        """
        if reps == 1:
            return weight
        return weight * (1 + 0.0333 * reps)
    
    @classmethod
    def get_averaged_1rm(cls, weight: float, reps: int) -> float:
        """Average of Brzycki and Epley for better accuracy."""
        brzycki = cls.calculate_estimated_1rm(weight, reps)
        epley = cls.calculate_epley_1rm(weight, reps)
        return (brzycki + epley) / 2
    
    @classmethod
    def calculate_warmup_weights(
        cls,
        working_weight: float,
        num_warmups: int,
        working_reps_min: int = 6,
        working_reps_max: int = 8
    ) -> list[dict]:
        """
        Calculate warmup weights based on working weight.
        
        Standard warmup protocols:
        1 Warmup: 60% of Working Set for 6-10 Reps
        2 Warmup: 50% for 6-10, 70% for 4-6
        3 Warmup: 45% for 6-10, 65% for 4-6, 85% for 3-4
        4 Warmup: 45% for 6-10, 60% for 4-6, 75% for 3-5, 85% for 2-4
        """
        warmups = []
        
        if num_warmups == 1:
            warmups = [
                {"weight_kg": round(working_weight * 0.60, 1), "reps_min": 6, "reps_max": 10}
            ]
        elif num_warmups == 2:
            warmups = [
                {"weight_kg": round(working_weight * 0.50, 1), "reps_min": 6, "reps_max": 10},
                {"weight_kg": round(working_weight * 0.70, 1), "reps_min": 4, "reps_max": 6}
            ]
        elif num_warmups == 3:
            warmups = [
                {"weight_kg": round(working_weight * 0.45, 1), "reps_min": 6, "reps_max": 10},
                {"weight_kg": round(working_weight * 0.65, 1), "reps_min": 4, "reps_max": 6},
                {"weight_kg": round(working_weight * 0.85, 1), "reps_min": 3, "reps_max": 4}
            ]
        elif num_warmups >= 4:
            warmups = [
                {"weight_kg": round(working_weight * 0.45, 1), "reps_min": 6, "reps_max": 10},
                {"weight_kg": round(working_weight * 0.60, 1), "reps_min": 4, "reps_max": 6},
                {"weight_kg": round(working_weight * 0.75, 1), "reps_min": 3, "reps_max": 5},
                {"weight_kg": round(working_weight * 0.85, 1), "reps_min": 2, "reps_max": 4}
            ]
        
        return warmups
    
    @classmethod
    def calculate_progression(
        cls,
        exercise_name: str,
        recent_sets: list[SetPerformance],
        target_reps_min: int,
        target_reps_max: int,
        target_sets: int = 3,
        num_warmups: int = 2
    ) -> ProgressionRecommendation:
        """
        Calculate the recommended progression for next session.
        
        Args:
            exercise_name: Name of the exercise
            recent_sets: List of recent working sets (not warmups), most recent first
            target_reps_min: Lower bound of target rep range
            target_reps_max: Upper bound of target rep range
            target_sets: Number of working sets
            num_warmups: Number of warmup sets for warmup calculation
            
        Returns:
            ProgressionRecommendation with suggested weight, reps, and reasoning
        """
        if not recent_sets:
            return ProgressionRecommendation(
                recommended_weight_kg=0,
                target_reps_min=target_reps_min,
                target_reps_max=target_reps_max,
                target_sets=target_sets,
                confidence=0.0,
                reasoning="No previous data available. Start with a weight you can perform for the target reps with good form.",
                warmup_weights=[],
                estimated_1rm=0,
                progression_type="initial"
            )
        
        # Filter to working sets only
        working_sets = [s for s in recent_sets if not s.is_warmup]
        if not working_sets:
            working_sets = recent_sets
        
        exercise_type = cls.classify_exercise(exercise_name)
        weight_increment = cls.WEIGHT_INCREMENTS[exercise_type]
        
        # Get last session's performance
        last_weight = working_sets[0].weight_kg
        last_reps = [s.reps for s in working_sets[:target_sets]]
        avg_reps = sum(last_reps) / len(last_reps) if last_reps else target_reps_min
        min_reps = min(last_reps) if last_reps else target_reps_min
        
        # Calculate current estimated 1RM
        current_1rm = cls.get_averaged_1rm(last_weight, int(avg_reps))
        
        # Determine progression type
        if min_reps >= target_reps_max:
            # All sets hit top of rep range - increase weight
            new_weight = last_weight + weight_increment
            progression_type = "weight_increase"
            reasoning = (
                f"You hit {min_reps}+ reps on all sets at {last_weight}kg. "
                f"Time to increase weight to {new_weight}kg and aim for {target_reps_min}-{target_reps_max} reps. "
                f"This is classic double progression."
            )
            target_reps = target_reps_min  # Aim for lower end after weight increase
            confidence = 0.85
            
        elif min_reps >= target_reps_min:
            # Within rep range - add a rep or maintain
            if avg_reps < target_reps_max - 0.5:
                progression_type = "rep_increase"
                reasoning = (
                    f"You averaged {avg_reps:.1f} reps at {last_weight}kg. "
                    f"Aim for {int(avg_reps) + 1} reps on each set before increasing weight."
                )
                target_reps = int(avg_reps) + 1
                confidence = 0.80
            else:
                progression_type = "rep_increase"
                reasoning = (
                    f"You're close to the top of your rep range ({avg_reps:.1f} reps avg). "
                    f"Push for {target_reps_max} reps on all sets, then you can increase weight."
                )
                target_reps = target_reps_max
                confidence = 0.75
            new_weight = last_weight
            
        else:
            # Below rep range - maintain or reduce
            if min_reps >= target_reps_min - 2:
                progression_type = "maintain"
                reasoning = (
                    f"You got {min_reps} reps (slightly below target of {target_reps_min}). "
                    f"Maintain {last_weight}kg and focus on hitting at least {target_reps_min} reps on all sets."
                )
                new_weight = last_weight
                target_reps = target_reps_min
                confidence = 0.70
            else:
                progression_type = "deload"
                deload_weight = last_weight - weight_increment
                reasoning = (
                    f"You only got {min_reps} reps at {last_weight}kg. "
                    f"Consider deloading to {deload_weight}kg or check recovery (sleep, nutrition, stress). "
                    f"This could indicate accumulated fatigue."
                )
                new_weight = deload_weight if deload_weight > 0 else last_weight * 0.9
                target_reps = target_reps_max
                confidence = 0.65
        
        # Calculate warmup weights
        warmup_weights = cls.calculate_warmup_weights(
            new_weight, num_warmups, target_reps_min, target_reps_max
        )
        
        return ProgressionRecommendation(
            recommended_weight_kg=round(new_weight, 1),
            target_reps_min=target_reps_min,
            target_reps_max=target_reps_max,
            target_sets=target_sets,
            confidence=confidence,
            reasoning=reasoning,
            warmup_weights=warmup_weights,
            estimated_1rm=round(current_1rm, 1),
            progression_type=progression_type
        )
    
    @classmethod
    def analyze_weekly_volume(
        cls,
        exercise_name: str,
        weekly_sets: list[SetPerformance]
    ) -> dict:
        """
        Analyze weekly volume for an exercise.
        
        Research suggests:
        - 10-20 sets per muscle group per week for hypertrophy
        - Higher volumes for advanced lifters (15-25 sets)
        - Each set should be within 0-4 reps of failure (RIR)
        """
        working_sets = [s for s in weekly_sets if not s.is_warmup]
        
        if not working_sets:
            return {
                "total_sets": 0,
                "total_reps": 0,
                "total_volume": 0,
                "avg_weight": 0,
                "avg_reps": 0,
                "recommendation": "No data available"
            }
        
        total_sets = len(working_sets)
        total_reps = sum(s.reps for s in working_sets)
        total_volume = sum(s.weight_kg * s.reps for s in working_sets)
        avg_weight = sum(s.weight_kg for s in working_sets) / total_sets
        avg_reps = total_reps / total_sets
        
        # Volume recommendations based on research
        if total_sets < 6:
            recommendation = "Volume is on the lower end. Consider adding 1-2 more sets if recovery allows."
        elif total_sets <= 12:
            recommendation = "Good volume for maintenance and moderate hypertrophy."
        elif total_sets <= 20:
            recommendation = "Excellent volume for hypertrophy. Ensure adequate recovery."
        else:
            recommendation = "Very high volume. Monitor fatigue and consider deload if performance drops."
        
        return {
            "total_sets": total_sets,
            "total_reps": total_reps,
            "total_volume": round(total_volume, 1),
            "avg_weight": round(avg_weight, 1),
            "avg_reps": round(avg_reps, 1),
            "recommendation": recommendation
        }
    
    @classmethod
    def should_deload(
        cls,
        weekly_performances: list[list[SetPerformance]],
        weeks_since_deload: int = 0
    ) -> dict:
        """
        Determine if a deload week is recommended.
        
        Deload indicators:
        - 4-6 weeks of continuous training
        - Performance stagnation or decline
        - High accumulated fatigue (consistently high RPE)
        - Life stress factors
        """
        if weeks_since_deload >= 5:
            return {
                "should_deload": True,
                "confidence": 0.8,
                "reasoning": f"You've been training for {weeks_since_deload} weeks without a deload. "
                            "Consider a deload week: reduce volume by 40-60% while maintaining intensity."
            }
        
        if len(weekly_performances) >= 3:
            # Check for performance decline
            recent_volumes = []
            for week in weekly_performances[-3:]:
                vol = sum(s.weight_kg * s.reps for s in week if not s.is_warmup)
                recent_volumes.append(vol)
            
            if len(recent_volumes) >= 2 and recent_volumes[-1] < recent_volumes[-2] * 0.95:
                if len(recent_volumes) >= 3 and recent_volumes[-2] < recent_volumes[-3] * 0.95:
                    return {
                        "should_deload": True,
                        "confidence": 0.75,
                        "reasoning": "Performance has declined for 2 consecutive weeks. "
                                    "Consider a deload to recover and come back stronger."
                    }
        
        return {
            "should_deload": False,
            "confidence": 0.7,
            "reasoning": "No immediate need for deload. Continue with progressive overload."
        }


# Singleton instance
_progressive_overload_service: Optional[ProgressiveOverloadService] = None


def get_progressive_overload_service() -> ProgressiveOverloadService:
    """Get or create progressive overload service instance."""
    global _progressive_overload_service
    if _progressive_overload_service is None:
        _progressive_overload_service = ProgressiveOverloadService()
    return _progressive_overload_service

