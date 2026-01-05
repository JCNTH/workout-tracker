"""
AI Coach and Progressive Overload API Router.

Provides endpoints for:
- AI-powered workout coaching and analysis
- Progressive overload recommendations
- Warmup calculations
- Volume analysis
"""

from fastapi import APIRouter, Depends, HTTPException, status, Query
from pydantic import BaseModel, Field
from typing import Optional
from datetime import datetime, timedelta

from utils.auth import get_user_id_from_token
from services.supabase_service import SupabaseService
from services.progressive_overload_service import (
    ProgressiveOverloadService,
    SetPerformance,
    get_progressive_overload_service
)
from services.ai_coach_service import get_ai_coach_service

router = APIRouter()


# ============== Request/Response Models ==============

class ChatRequest(BaseModel):
    """Request for AI coach chat."""
    message: str = Field(..., description="User's question or message")
    context: Optional[str] = Field(None, description="Additional context about training")


class ChatResponse(BaseModel):
    """Response from AI coach."""
    message: str
    model: str
    success: bool
    error: Optional[str] = None


class ProgressionRequest(BaseModel):
    """Request for progression recommendation."""
    exercise_name: str
    target_reps_min: int = Field(6, ge=1, le=30)
    target_reps_max: int = Field(8, ge=1, le=30)
    target_sets: int = Field(3, ge=1, le=10)
    num_warmups: int = Field(2, ge=0, le=5)


class WarmupRequest(BaseModel):
    """Request for warmup calculation."""
    working_weight_kg: float = Field(..., gt=0)
    num_warmups: int = Field(2, ge=1, le=5)
    working_reps_min: int = Field(6, ge=1, le=30)
    working_reps_max: int = Field(8, ge=1, le=30)


class WarmupSet(BaseModel):
    """A single warmup set."""
    weight_kg: float
    reps_min: int
    reps_max: int


class ProgressionResponse(BaseModel):
    """Response with progression recommendation."""
    recommended_weight_kg: float
    target_reps_min: int
    target_reps_max: int
    target_sets: int
    confidence: float
    reasoning: str
    warmup_weights: list[WarmupSet]
    estimated_1rm: float
    progression_type: str


class AnalyzeWorkoutRequest(BaseModel):
    """Request for AI workout analysis."""
    exercise_name: str
    goals: Optional[str] = None


class NutritionRequest(BaseModel):
    """Request for AI nutrition advice."""
    current_weight_kg: float
    goal: str = Field(..., pattern="^(bulk|cut|maintain)$")
    activity_level: str = Field(..., pattern="^(sedentary|moderate|active|very_active)$")
    current_calories: Optional[int] = None
    current_protein: Optional[int] = None


class DeloadRequest(BaseModel):
    """Request for deload plan."""
    current_split: str
    weeks_training: int = Field(..., ge=0)
    fatigue_indicators: list[str] = []


# ============== AI Coach Endpoints ==============

@router.post("/chat", response_model=ChatResponse)
async def chat_with_coach(
    request: ChatRequest,
    user_id: str = Depends(get_user_id_from_token)
) -> ChatResponse:
    """
    Chat with AI fitness coach.
    
    Send any fitness-related question and get personalized advice.
    """
    ai_coach = get_ai_coach_service()
    
    if not ai_coach.is_available:
        return ChatResponse(
            message="AI coaching is currently unavailable. Please check API configuration.",
            model="none",
            success=False,
            error="AI service not configured"
        )
    
    # Get user context if not provided
    context = request.context
    if not context:
        # Fetch some user data for context
        try:
            profile = (
                SupabaseService.query("profiles")
                .select("display_name, height_cm, sex")
                .eq("id", user_id)
                .single()
                .execute()
            )
            
            recent_weight = (
                SupabaseService.query("weight_entries")
                .select("weight_kg")
                .eq("user_id", user_id)
                .order("date", desc=True)
                .limit(1)
                .execute()
            )
            
            if profile.data or recent_weight.data:
                context_parts = []
                if profile.data:
                    if profile.data.get("height_cm"):
                        context_parts.append(f"Height: {profile.data['height_cm']}cm")
                    if profile.data.get("sex"):
                        context_parts.append(f"Sex: {profile.data['sex']}")
                if recent_weight.data:
                    context_parts.append(f"Current weight: {recent_weight.data[0]['weight_kg']}kg")
                context = ", ".join(context_parts) if context_parts else None
        except Exception:
            pass  # Continue without context
    
    response = ai_coach.chat(request.message, context=context)
    
    return ChatResponse(
        message=response.message,
        model=response.model,
        success=response.success,
        error=response.error
    )


@router.post("/analyze-workout", response_model=ChatResponse)
async def analyze_workout(
    request: AnalyzeWorkoutRequest,
    user_id: str = Depends(get_user_id_from_token)
) -> ChatResponse:
    """
    Get AI analysis of workout performance for a specific exercise.
    
    Analyzes recent sets and provides progression recommendations.
    """
    ai_coach = get_ai_coach_service()
    
    if not ai_coach.is_available:
        return ChatResponse(
            message="AI coaching is currently unavailable.",
            model="none",
            success=False,
            error="AI service not configured"
        )
    
    # Fetch recent sets for this exercise
    try:
        # Get exercise info
        exercise_result = (
            SupabaseService.query("exercises")
            .select("id")
            .ilike("name", f"%{request.exercise_name}%")
            .limit(1)
            .execute()
        )
        
        if not exercise_result.data:
            return ChatResponse(
                message=f"Exercise '{request.exercise_name}' not found in database.",
                model="none",
                success=False,
                error="Exercise not found"
            )
        
        exercise_id = exercise_result.data[0]["id"]
        
        # Get recent sets (last 2 weeks)
        two_weeks_ago = (datetime.utcnow() - timedelta(days=14)).isoformat()
        sets_result = (
            SupabaseService.query("workout_sets")
            .select("weight_kg, reps, rpe, is_warmup, created_at")
            .eq("exercise_id", exercise_id)
            .eq("workouts.user_id", user_id)
            .gte("created_at", two_weeks_ago)
            .order("created_at", desc=True)
            .limit(20)
            .execute()
        )
        
        recent_sets = [
            {
                "weight_kg": s["weight_kg"],
                "reps": s["reps"],
                "rpe": s.get("rpe")
            }
            for s in sets_result.data
            if s.get("weight_kg") and s.get("reps") and not s.get("is_warmup")
        ]
        
        if not recent_sets:
            return ChatResponse(
                message=f"No recent data found for {request.exercise_name}. Log some workouts first!",
                model="none",
                success=True
            )
        
        response = ai_coach.analyze_workout_performance(
            exercise_name=request.exercise_name,
            recent_sets=recent_sets,
            target_reps_min=6,  # Default
            target_reps_max=10,  # Default
            goals=request.goals
        )
        
        return ChatResponse(
            message=response.message,
            model=response.model,
            success=response.success,
            error=response.error
        )
        
    except Exception as e:
        return ChatResponse(
            message="Failed to analyze workout data.",
            model="none",
            success=False,
            error=str(e)
        )


@router.post("/nutrition-advice", response_model=ChatResponse)
async def get_nutrition_advice(
    request: NutritionRequest,
    user_id: str = Depends(get_user_id_from_token)
) -> ChatResponse:
    """
    Get AI nutrition recommendations based on goals and stats.
    """
    ai_coach = get_ai_coach_service()
    
    if not ai_coach.is_available:
        return ChatResponse(
            message="AI coaching is currently unavailable.",
            model="none",
            success=False,
            error="AI service not configured"
        )
    
    response = ai_coach.get_nutrition_advice(
        current_weight_kg=request.current_weight_kg,
        goal=request.goal,
        activity_level=request.activity_level,
        current_calories=request.current_calories,
        current_protein=request.current_protein
    )
    
    return ChatResponse(
        message=response.message,
        model=response.model,
        success=response.success,
        error=response.error
    )


@router.post("/deload-plan", response_model=ChatResponse)
async def get_deload_plan(
    request: DeloadRequest,
    user_id: str = Depends(get_user_id_from_token)
) -> ChatResponse:
    """
    Generate a personalized deload week plan.
    """
    ai_coach = get_ai_coach_service()
    
    if not ai_coach.is_available:
        return ChatResponse(
            message="AI coaching is currently unavailable.",
            model="none",
            success=False,
            error="AI service not configured"
        )
    
    response = ai_coach.generate_deload_plan(
        current_split=request.current_split,
        weeks_training=request.weeks_training,
        fatigue_indicators=request.fatigue_indicators
    )
    
    return ChatResponse(
        message=response.message,
        model=response.model,
        success=response.success,
        error=response.error
    )


# ============== Progressive Overload Endpoints ==============

@router.post("/progression/{exercise_id}", response_model=ProgressionResponse)
async def get_progression_recommendation(
    exercise_id: str,
    request: ProgressionRequest,
    user_id: str = Depends(get_user_id_from_token)
) -> ProgressionResponse:
    """
    Get progressive overload recommendation for an exercise.
    
    Analyzes recent performance and suggests weight/rep adjustments
    for the next session based on double progression methodology.
    """
    po_service = get_progressive_overload_service()
    
    # Fetch recent sets for this exercise
    try:
        two_weeks_ago = (datetime.utcnow() - timedelta(days=14)).isoformat()
        
        # Get workout IDs for this user first
        workouts_result = (
            SupabaseService.query("workouts")
            .select("id")
            .eq("user_id", user_id)
            .gte("started_at", two_weeks_ago)
            .execute()
        )
        
        workout_ids = [w["id"] for w in workouts_result.data]
        
        if not workout_ids:
            # Return default recommendation
            return ProgressionResponse(
                recommended_weight_kg=0,
                target_reps_min=request.target_reps_min,
                target_reps_max=request.target_reps_max,
                target_sets=request.target_sets,
                confidence=0.0,
                reasoning="No recent workout data. Start with a weight you can perform for the target reps with good form.",
                warmup_weights=[],
                estimated_1rm=0,
                progression_type="initial"
            )
        
        # Get sets for this exercise from these workouts
        sets_result = (
            SupabaseService.query("workout_sets")
            .select("weight_kg, reps, rpe, is_warmup, created_at")
            .eq("exercise_id", exercise_id)
            .in_("workout_id", workout_ids)
            .order("created_at", desc=True)
            .execute()
        )
        
        recent_sets = [
            SetPerformance(
                weight_kg=s["weight_kg"],
                reps=s["reps"],
                rpe=s.get("rpe"),
                is_warmup=s.get("is_warmup", False),
                date=datetime.fromisoformat(s["created_at"].replace("Z", "+00:00"))
            )
            for s in sets_result.data
            if s.get("weight_kg") and s.get("reps")
        ]
        
        recommendation = po_service.calculate_progression(
            exercise_name=request.exercise_name,
            recent_sets=recent_sets,
            target_reps_min=request.target_reps_min,
            target_reps_max=request.target_reps_max,
            target_sets=request.target_sets,
            num_warmups=request.num_warmups
        )
        
        return ProgressionResponse(
            recommended_weight_kg=recommendation.recommended_weight_kg,
            target_reps_min=recommendation.target_reps_min,
            target_reps_max=recommendation.target_reps_max,
            target_sets=recommendation.target_sets,
            confidence=recommendation.confidence,
            reasoning=recommendation.reasoning,
            warmup_weights=[
                WarmupSet(**w) for w in recommendation.warmup_weights
            ],
            estimated_1rm=recommendation.estimated_1rm,
            progression_type=recommendation.progression_type
        )
        
    except Exception as e:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=str(e)
        )


@router.post("/warmups", response_model=list[WarmupSet])
async def calculate_warmups(
    request: WarmupRequest,
    user_id: str = Depends(get_user_id_from_token)
) -> list[WarmupSet]:
    """
    Calculate warmup weights for a working weight.
    
    Uses standard warmup protocols:
    - 1 Warmup: 60% × 6-10
    - 2 Warmups: 50% × 6-10, 70% × 4-6
    - 3 Warmups: 45% × 6-10, 65% × 4-6, 85% × 3-4
    - 4 Warmups: 45% × 6-10, 60% × 4-6, 75% × 3-5, 85% × 2-4
    """
    po_service = get_progressive_overload_service()
    
    warmups = po_service.calculate_warmup_weights(
        working_weight=request.working_weight_kg,
        num_warmups=request.num_warmups,
        working_reps_min=request.working_reps_min,
        working_reps_max=request.working_reps_max
    )
    
    return [WarmupSet(**w) for w in warmups]


@router.get("/1rm/{exercise_id}")
async def get_estimated_1rm(
    exercise_id: str,
    user_id: str = Depends(get_user_id_from_token)
) -> dict:
    """
    Get estimated 1RM for an exercise based on recent performance.
    
    Uses average of Brzycki and Epley formulas for accuracy.
    """
    po_service = get_progressive_overload_service()
    
    try:
        # Get best recent set
        one_month_ago = (datetime.utcnow() - timedelta(days=30)).isoformat()
        
        workouts_result = (
            SupabaseService.query("workouts")
            .select("id")
            .eq("user_id", user_id)
            .gte("started_at", one_month_ago)
            .execute()
        )
        
        workout_ids = [w["id"] for w in workouts_result.data]
        
        if not workout_ids:
            return {
                "estimated_1rm_kg": None,
                "best_set": None,
                "formula": "brzycki_epley_avg",
                "message": "No recent workout data"
            }
        
        sets_result = (
            SupabaseService.query("workout_sets")
            .select("weight_kg, reps")
            .eq("exercise_id", exercise_id)
            .in_("workout_id", workout_ids)
            .eq("is_warmup", False)
            .order("weight_kg", desc=True)
            .limit(10)
            .execute()
        )
        
        if not sets_result.data:
            return {
                "estimated_1rm_kg": None,
                "best_set": None,
                "formula": "brzycki_epley_avg",
                "message": "No sets found for this exercise"
            }
        
        # Find set with highest estimated 1RM
        best_1rm = 0
        best_set = None
        
        for s in sets_result.data:
            if s.get("weight_kg") and s.get("reps"):
                estimated = po_service.get_averaged_1rm(s["weight_kg"], s["reps"])
                if estimated > best_1rm:
                    best_1rm = estimated
                    best_set = s
        
        return {
            "estimated_1rm_kg": round(best_1rm, 1) if best_1rm > 0 else None,
            "best_set": best_set,
            "formula": "brzycki_epley_avg",
            "message": "Calculated from your best recent performance"
        }
        
    except Exception as e:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=str(e)
        )


@router.get("/volume/{exercise_id}")
async def get_weekly_volume(
    exercise_id: str,
    user_id: str = Depends(get_user_id_from_token)
) -> dict:
    """
    Get weekly volume analysis for an exercise.
    
    Returns total sets, reps, volume, and recommendations.
    """
    po_service = get_progressive_overload_service()
    
    try:
        # Get this week's sets
        week_start = datetime.utcnow() - timedelta(days=datetime.utcnow().weekday())
        week_start = week_start.replace(hour=0, minute=0, second=0, microsecond=0)
        
        workouts_result = (
            SupabaseService.query("workouts")
            .select("id")
            .eq("user_id", user_id)
            .gte("started_at", week_start.isoformat())
            .execute()
        )
        
        workout_ids = [w["id"] for w in workouts_result.data]
        
        if not workout_ids:
            return {
                "total_sets": 0,
                "total_reps": 0,
                "total_volume": 0,
                "avg_weight": 0,
                "avg_reps": 0,
                "recommendation": "No workouts this week yet. Time to hit the gym!"
            }
        
        # Get exercise name
        exercise_result = (
            SupabaseService.query("exercises")
            .select("name")
            .eq("id", exercise_id)
            .single()
            .execute()
        )
        
        exercise_name = exercise_result.data.get("name", "Unknown") if exercise_result.data else "Unknown"
        
        sets_result = (
            SupabaseService.query("workout_sets")
            .select("weight_kg, reps, is_warmup")
            .eq("exercise_id", exercise_id)
            .in_("workout_id", workout_ids)
            .execute()
        )
        
        weekly_sets = [
            SetPerformance(
                weight_kg=s["weight_kg"],
                reps=s["reps"],
                is_warmup=s.get("is_warmup", False)
            )
            for s in sets_result.data
            if s.get("weight_kg") and s.get("reps")
        ]
        
        analysis = po_service.analyze_weekly_volume(exercise_name, weekly_sets)
        
        return analysis
        
    except Exception as e:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=str(e)
        )


@router.get("/coach-status")
async def get_coach_status(
    user_id: str = Depends(get_user_id_from_token)
) -> dict:
    """
    Check if AI coach is available and configured.
    """
    ai_coach = get_ai_coach_service()
    
    return {
        "ai_coach_available": ai_coach.is_available,
        "model": ai_coach.model if ai_coach.is_available else None,
        "message": "AI coach is ready" if ai_coach.is_available else "AI coach requires ANTHROPIC_API_KEY configuration"
    }


@router.get("/weekly-insights")
async def get_weekly_insights(
    force_refresh: bool = Query(False, description="Force regenerate AI insights (ignores cache)"),
    user_id: str = Depends(get_user_id_from_token)
) -> dict:
    """
    Get AI-generated weekly insights including:
    - TDEE estimate based on weight changes and calorie intake
    - Exercise progression recommendations for next week
    - Volume and frequency analysis
    """
    ai_coach = get_ai_coach_service()
    
    try:
        # Get weight data from last 2 weeks
        two_weeks_ago = (datetime.utcnow() - timedelta(days=14)).isoformat()
        
        weight_result = (
            SupabaseService.query("weight_entries")
            .select("weight_kg, date")
            .eq("user_id", user_id)
            .gte("date", two_weeks_ago[:10])
            .order("date", desc=False)
            .execute()
        )
        
        # Get nutrition data from last week
        one_week_ago = (datetime.utcnow() - timedelta(days=7)).isoformat()
        
        nutrition_result = (
            SupabaseService.query("food_entries")
            .select("calories, protein, date")
            .eq("user_id", user_id)
            .gte("date", one_week_ago[:10])
            .execute()
        )
        
        # Get active split
        split_result = (
            SupabaseService.query("gym_splits")
            .select("name, days")
            .eq("user_id", user_id)
            .eq("is_active", True)
            .limit(1)
            .execute()
        )
        
        # Get workout sets from last 2 weeks grouped by exercise
        workouts_result = (
            SupabaseService.query("workouts")
            .select("id, name, started_at")
            .eq("user_id", user_id)
            .gte("started_at", two_weeks_ago)
            .order("started_at", desc=True)
            .execute()
        )
        
        workout_ids = [w["id"] for w in workouts_result.data] if workouts_result.data else []
        
        exercise_progress = {}
        if workout_ids:
            sets_result = (
                SupabaseService.query("workout_sets")
                .select("exercise_name, weight_kg, reps, created_at")
                .in_("workout_id", workout_ids)
                .eq("is_warmup", False)
                .execute()
            )
            
            # Group by exercise
            for s in sets_result.data or []:
                name = s.get("exercise_name", "Unknown")
                if name not in exercise_progress:
                    exercise_progress[name] = []
                exercise_progress[name].append({
                    "weight": s.get("weight_kg"),
                    "reps": s.get("reps"),
                    "date": s.get("created_at", "")[:10]
                })
        
        # Calculate stats
        weights = weight_result.data or []
        nutrition = nutrition_result.data or []
        split = split_result.data[0] if split_result.data else None
        
        # Calculate TDEE estimate
        tdee_estimate = None
        weight_change = None
        if len(weights) >= 2:
            start_weight = weights[0]["weight_kg"]
            end_weight = weights[-1]["weight_kg"]
            weight_change = end_weight - start_weight
            days = (datetime.fromisoformat(weights[-1]["date"]) - datetime.fromisoformat(weights[0]["date"])).days
            
            if days > 0 and nutrition:
                avg_calories = sum(n.get("calories", 0) for n in nutrition) / len(nutrition)
                # 1 kg = ~7700 calories
                calorie_delta = (weight_change * 7700) / days
                tdee_estimate = round(avg_calories - calorie_delta)
        
        # Calculate avg protein
        avg_protein = round(sum(n.get("protein", 0) for n in nutrition) / max(len(nutrition), 1))
        avg_calories = round(sum(n.get("calories", 0) for n in nutrition) / max(len(nutrition), 1))
        
        # Build context for AI
        context_parts = []
        
        if weights:
            context_parts.append(f"Current weight: {weights[-1]['weight_kg']}kg")
            if weight_change is not None:
                context_parts.append(f"Weight change (2 weeks): {weight_change:+.1f}kg")
        
        if tdee_estimate:
            context_parts.append(f"Estimated TDEE: {tdee_estimate} calories")
        
        context_parts.append(f"Avg daily calories: {avg_calories}")
        context_parts.append(f"Avg daily protein: {avg_protein}g")
        
        if split:
            context_parts.append(f"Active split: {split['name']}")
            workout_days = [d for d in split.get("days", []) if not d.get("is_rest")]
            context_parts.append(f"Training days per week: {len(workout_days)}")
        
        context_parts.append(f"Workouts completed (2 weeks): {len(workout_ids)}")
        
        # Top 5 exercises by frequency
        if exercise_progress:
            top_exercises = sorted(exercise_progress.items(), key=lambda x: len(x[1]), reverse=True)[:5]
            context_parts.append("\nRecent exercise performance:")
            for ex_name, sets in top_exercises:
                if sets:
                    max_weight = max(s["weight"] for s in sets if s["weight"])
                    context_parts.append(f"  {ex_name}: Best {max_weight}kg, {len(sets)} sets logged")
        
        context = "\n".join(context_parts)
        
        # Check for cached AI insights first
        cached_insights = None
        cache_is_stale = True  # Assume stale until proven otherwise
        
        if not force_refresh:
            try:
                cache_result = (
                    SupabaseService.query("ai_insights_cache")
                    .select("insights_text, generated_at, expires_at")
                    .eq("user_id", user_id)
                    .single()
                    .execute()
                )
                if cache_result.data:
                    expires_at = datetime.fromisoformat(cache_result.data["expires_at"].replace("Z", "+00:00"))
                    if expires_at > datetime.now(expires_at.tzinfo):
                        cached_insights = cache_result.data["insights_text"]
                        cache_is_stale = False
                    else:
                        # Cache exists but is stale - we should regenerate
                        print(f"ℹ️ AI insights cache is stale for user {user_id}, will regenerate")
            except Exception:
                pass  # No cached insights or error, will generate new ones
        
        # Generate AI insights if:
        # 1. force_refresh is True, OR
        # 2. No cached insights exist, OR  
        # 3. Cache is stale (expired)
        # This ensures the web app keeps the cache fresh for mobile
        ai_insights = cached_insights
        should_generate = force_refresh or ai_insights is None or cache_is_stale
        
        if should_generate and ai_coach.is_available and context:
            prompt = """Based on my training data, provide brief insights (3-4 bullet points max):
1. TDEE/calorie assessment - am I eating appropriately for my goals?
2. One specific exercise where I should increase weight next session
3. Any concerns about training frequency or recovery
4. One actionable tip for next week

Keep each point to 1-2 sentences. Be specific with numbers."""
            
            response = ai_coach.chat(prompt, context=context, max_tokens=512)
            if response.success:
                ai_insights = response.message
                
                # Cache the insights in Supabase for mobile access
                try:
                    stats_snapshot = {
                        "current_weight_kg": weights[-1]["weight_kg"] if weights else None,
                        "weight_change_kg": round(weight_change, 2) if weight_change is not None else None,
                        "estimated_tdee": tdee_estimate,
                        "avg_daily_calories": avg_calories,
                        "avg_daily_protein_g": avg_protein,
                        "workouts_completed": len(workout_ids),
                        "active_split": split["name"] if split else None,
                    }
                    
                    # Upsert (insert or update) the cache
                    SupabaseService.query("ai_insights_cache").upsert({
                        "user_id": user_id,
                        "insights_text": ai_insights,
                        "stats": stats_snapshot,
                        "generated_at": datetime.utcnow().isoformat(),
                        "expires_at": (datetime.utcnow() + timedelta(days=1)).isoformat(),
                        "updated_at": datetime.utcnow().isoformat(),
                    }, on_conflict="user_id").execute()
                    
                    print(f"✅ AI insights cached for user {user_id}")
                except Exception as e:
                    print(f"⚠️ Failed to cache AI insights: {e}")
        
        return {
            "success": True,
            "stats": {
                "current_weight_kg": weights[-1]["weight_kg"] if weights else None,
                "weight_change_kg": round(weight_change, 2) if weight_change is not None else None,
                "estimated_tdee": tdee_estimate,
                "avg_daily_calories": avg_calories,
                "avg_daily_protein_g": avg_protein,
                "workouts_completed": len(workout_ids),
                "active_split": split["name"] if split else None,
            },
            "exercise_summary": {
                name: {
                    "sets_logged": len(sets),
                    "max_weight_kg": max((s["weight"] for s in sets if s["weight"]), default=0),
                    "dates": list(set(s["date"] for s in sets))
                }
                for name, sets in list(exercise_progress.items())[:10]
            },
            "ai_insights": ai_insights,
            "ai_available": ai_coach.is_available,
            "insights_cached": cached_insights is not None
        }
        
    except Exception as e:
        return {
            "success": False,
            "error": str(e),
            "stats": None,
            "exercise_summary": None,
            "ai_insights": None,
            "ai_available": False
        }

