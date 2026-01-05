from fastapi import APIRouter, Depends, HTTPException, status, Query
from pydantic import BaseModel
from typing import Optional
from datetime import date, timedelta
from utils.auth import get_user_id_from_token
from services.supabase_service import SupabaseService

router = APIRouter()


class WeightAnalytics(BaseModel):
    """Weight analytics response."""
    current_weight: Optional[float] = None
    starting_weight: Optional[float] = None
    lowest_weight: Optional[float] = None
    highest_weight: Optional[float] = None
    total_change: Optional[float] = None
    weekly_average: Optional[float] = None
    entries: list[dict] = []


class WorkoutAnalytics(BaseModel):
    """Workout analytics response."""
    total_workouts: int = 0
    total_duration_minutes: int = 0
    avg_duration_minutes: int = 0
    workouts_this_week: int = 0
    workouts_this_month: int = 0
    streak_days: int = 0
    heatmap: list[dict] = []  # [{date, count}]


class PersonalRecord(BaseModel):
    """Personal record model."""
    id: Optional[str] = None
    user_id: Optional[str] = None
    exercise_id: str
    exercise_name: Optional[str] = None
    weight_kg: float
    reps: int
    date: str
    created_at: Optional[str] = None


class OverviewAnalytics(BaseModel):
    """Dashboard overview analytics."""
    weight: Optional[dict] = None
    workouts: Optional[dict] = None
    nutrition: Optional[dict] = None
    recent_prs: list[dict] = []


@router.get("/overview", response_model=OverviewAnalytics)
async def get_overview(
    user_id: str = Depends(get_user_id_from_token),
) -> OverviewAnalytics:
    """Get dashboard overview analytics."""
    try:
        today = date.today()
        week_ago = today - timedelta(days=7)
        
        # Weight summary
        weight_result = (
            SupabaseService.query("weight_entries")
            .select("weight_kg, date")
            .eq("user_id", user_id)
            .order("date", desc=True)
            .limit(7)
            .execute()
        )
        
        weight_summary = None
        if weight_result.data:
            weights = weight_result.data
            current = weights[0]["weight_kg"] if weights else None
            week_ago_weight = weights[-1]["weight_kg"] if len(weights) >= 7 else None
            change = round(current - week_ago_weight, 2) if current and week_ago_weight else None
            
            weight_summary = {
                "current": current,
                "change_7d": change,
                "trend": "down" if change and change < 0 else "up" if change and change > 0 else "stable",
            }
        
        # Workout summary
        workout_result = (
            SupabaseService.query("workouts")
            .select("id, duration_minutes, started_at")
            .eq("user_id", user_id)
            .gte("started_at", week_ago.isoformat())
            .execute()
        )
        
        workout_summary = {
            "count_this_week": len(workout_result.data),
            "total_duration": sum(w.get("duration_minutes", 0) or 0 for w in workout_result.data),
        }
        
        # Today's nutrition
        nutrition_result = (
            SupabaseService.query("food_entries")
            .select("calories, protein, carbs, fat, servings")
            .eq("user_id", user_id)
            .eq("date", today.isoformat())
            .execute()
        )
        
        nutrition_summary = {
            "calories": sum((e["calories"] or 0) * (e["servings"] or 1) for e in nutrition_result.data),
            "protein": sum((e["protein"] or 0) * (e["servings"] or 1) for e in nutrition_result.data),
            "carbs": sum((e["carbs"] or 0) * (e["servings"] or 1) for e in nutrition_result.data),
            "fat": sum((e["fat"] or 0) * (e["servings"] or 1) for e in nutrition_result.data),
        }
        
        # Recent PRs
        pr_result = (
            SupabaseService.query("personal_records")
            .select("*, exercises(name)")
            .eq("user_id", user_id)
            .order("date", desc=True)
            .limit(5)
            .execute()
        )
        
        recent_prs = []
        for pr in pr_result.data:
            recent_prs.append({
                "exercise_name": pr.get("exercises", {}).get("name", "Unknown"),
                "weight_kg": pr["weight_kg"],
                "reps": pr["reps"],
                "date": pr["date"],
            })
        
        return OverviewAnalytics(
            weight=weight_summary,
            workouts=workout_summary,
            nutrition=nutrition_summary,
            recent_prs=recent_prs,
        )
    except Exception as e:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=str(e),
        )


@router.get("/weight", response_model=WeightAnalytics)
async def get_weight_analytics(
    days: int = Query(90, ge=7, le=365),
    user_id: str = Depends(get_user_id_from_token),
) -> WeightAnalytics:
    """Get weight analytics and trends."""
    try:
        end_date = date.today()
        start_date = end_date - timedelta(days=days)
        
        result = (
            SupabaseService.query("weight_entries")
            .select("weight_kg, date")
            .eq("user_id", user_id)
            .gte("date", start_date.isoformat())
            .lte("date", end_date.isoformat())
            .order("date")
            .execute()
        )
        
        entries = result.data
        
        if not entries:
            return WeightAnalytics()
        
        weights = [e["weight_kg"] for e in entries]
        
        return WeightAnalytics(
            current_weight=weights[-1],
            starting_weight=weights[0],
            lowest_weight=min(weights),
            highest_weight=max(weights),
            total_change=round(weights[-1] - weights[0], 2),
            weekly_average=round(sum(weights[-7:]) / min(7, len(weights)), 2),
            entries=entries,
        )
    except Exception as e:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=str(e),
        )


@router.get("/workouts", response_model=WorkoutAnalytics)
async def get_workout_analytics(
    days: int = Query(90, ge=7, le=365),
    user_id: str = Depends(get_user_id_from_token),
) -> WorkoutAnalytics:
    """Get workout analytics and heatmap data."""
    try:
        end_date = date.today()
        start_date = end_date - timedelta(days=days)
        week_start = end_date - timedelta(days=end_date.weekday())
        month_start = end_date.replace(day=1)
        
        result = (
            SupabaseService.query("workouts")
            .select("id, started_at, duration_minutes")
            .eq("user_id", user_id)
            .gte("started_at", start_date.isoformat())
            .order("started_at", desc=True)
            .execute()
        )
        
        workouts = result.data
        
        if not workouts:
            return WorkoutAnalytics()
        
        # Calculate stats
        total_duration = sum(w.get("duration_minutes", 0) or 0 for w in workouts)
        
        # Count workouts by week/month
        workouts_this_week = sum(
            1 for w in workouts
            if w["started_at"][:10] >= week_start.isoformat()
        )
        
        workouts_this_month = sum(
            1 for w in workouts
            if w["started_at"][:10] >= month_start.isoformat()
        )
        
        # Calculate streak
        streak = 0
        check_date = end_date
        workout_dates = set(w["started_at"][:10] for w in workouts)
        
        while check_date.isoformat() in workout_dates:
            streak += 1
            check_date -= timedelta(days=1)
        
        # Build heatmap data
        heatmap = {}
        for w in workouts:
            d = w["started_at"][:10]
            heatmap[d] = heatmap.get(d, 0) + 1
        
        heatmap_data = [{"date": k, "count": v} for k, v in sorted(heatmap.items())]
        
        return WorkoutAnalytics(
            total_workouts=len(workouts),
            total_duration_minutes=total_duration,
            avg_duration_minutes=total_duration // len(workouts) if workouts else 0,
            workouts_this_week=workouts_this_week,
            workouts_this_month=workouts_this_month,
            streak_days=streak,
            heatmap=heatmap_data,
        )
    except Exception as e:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=str(e),
        )


@router.get("/prs", response_model=list[PersonalRecord])
async def get_personal_records(
    exercise_id: Optional[str] = Query(None, description="Filter by exercise"),
    limit: int = Query(20, ge=1, le=100),
    user_id: str = Depends(get_user_id_from_token),
) -> list[PersonalRecord]:
    """Get personal records."""
    try:
        query = (
            SupabaseService.query("personal_records")
            .select("*, exercises(name)")
            .eq("user_id", user_id)
            .order("date", desc=True)
            .limit(limit)
        )
        
        if exercise_id:
            query = query.eq("exercise_id", exercise_id)
        
        result = query.execute()
        
        prs = []
        for pr in result.data:
            prs.append(PersonalRecord(
                id=pr["id"],
                user_id=pr["user_id"],
                exercise_id=pr["exercise_id"],
                exercise_name=pr.get("exercises", {}).get("name"),
                weight_kg=pr["weight_kg"],
                reps=pr["reps"],
                date=pr["date"],
                created_at=pr.get("created_at"),
            ))
        
        return prs
    except Exception as e:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=str(e),
        )


@router.get("/exercise/{exercise_id}/progress")
async def get_exercise_progress(
    exercise_id: str,
    days: int = Query(90, ge=7, le=365),
    user_id: str = Depends(get_user_id_from_token),
) -> dict:
    """Get progress data for a specific exercise."""
    try:
        end_date = date.today()
        start_date = end_date - timedelta(days=days)
        
        # Get all sets for this exercise
        result = (
            SupabaseService.query("workout_sets")
            .select("weight_kg, reps, created_at, workouts!inner(user_id, started_at)")
            .eq("exercise_id", exercise_id)
            .eq("workouts.user_id", user_id)
            .gte("workouts.started_at", start_date.isoformat())
            .order("created_at")
            .execute()
        )
        
        sets = result.data
        
        # Calculate estimated 1RM for each set (Brzycki formula)
        progress = []
        for s in sets:
            if s.get("weight_kg") and s.get("reps"):
                weight = s["weight_kg"]
                reps = s["reps"]
                # Brzycki formula: 1RM = weight × (36 / (37 - reps))
                if reps < 37:
                    estimated_1rm = weight * (36 / (37 - reps))
                else:
                    estimated_1rm = weight
                
                progress.append({
                    "date": s["workouts"]["started_at"][:10],
                    "weight_kg": weight,
                    "reps": reps,
                    "estimated_1rm": round(estimated_1rm, 1),
                })
        
        # Get best per day
        daily_best = {}
        for p in progress:
            d = p["date"]
            if d not in daily_best or p["estimated_1rm"] > daily_best[d]["estimated_1rm"]:
                daily_best[d] = p
        
        return {
            "progress": list(daily_best.values()),
            "current_best": max(progress, key=lambda x: x["estimated_1rm"]) if progress else None,
            "total_sets": len(sets),
        }
    except Exception as e:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=str(e),
        )


# =============================================================================
# WEEKLY VOLUME PER MUSCLE GROUP
# Based on Schoenfeld et al. (2017) - PubMed: 27433992
# Research shows 10-20 sets/week/muscle group optimal for hypertrophy
# =============================================================================

# Muscle group mapping for exercises
MUSCLE_GROUP_MAP = {
    # Primary muscle groups
    "chest": ["chest", "pec"],
    "back": ["back", "lat", "row", "pulldown", "pullup", "pull-up"],
    "shoulders": ["shoulder", "delt", "ohp", "overhead press", "lateral raise", "face pull"],
    "biceps": ["bicep", "curl"],
    "triceps": ["tricep", "pushdown", "extension", "dip"],
    "quads": ["quad", "squat", "leg press", "leg extension", "lunge"],
    "hamstrings": ["hamstring", "rdl", "leg curl", "deadlift"],
    "glutes": ["glute", "hip thrust", "hip abduction", "hip adduction"],
    "calves": ["calf", "calf raise"],
    "abs": ["ab", "core", "crunch", "leg raise", "plank"],
}

# Optimal volume ranges (sets per week) based on research
VOLUME_RECOMMENDATIONS = {
    "chest": {"min": 10, "max": 20, "optimal": 12},
    "back": {"min": 10, "max": 20, "optimal": 14},
    "shoulders": {"min": 8, "max": 16, "optimal": 10},
    "biceps": {"min": 6, "max": 14, "optimal": 8},
    "triceps": {"min": 6, "max": 14, "optimal": 8},
    "quads": {"min": 10, "max": 20, "optimal": 12},
    "hamstrings": {"min": 8, "max": 16, "optimal": 10},
    "glutes": {"min": 8, "max": 16, "optimal": 10},
    "calves": {"min": 8, "max": 16, "optimal": 10},
    "abs": {"min": 6, "max": 12, "optimal": 8},
}


def categorize_muscle_group(exercise_name: str, muscle_group: str) -> list[str]:
    """
    Categorize an exercise into muscle groups.
    Returns list of muscle groups this exercise targets.
    """
    name_lower = exercise_name.lower()
    group_lower = muscle_group.lower() if muscle_group else ""
    
    matched_groups = []
    
    for group, keywords in MUSCLE_GROUP_MAP.items():
        for keyword in keywords:
            if keyword in name_lower or keyword in group_lower:
                if group not in matched_groups:
                    matched_groups.append(group)
                break
    
    # Fallback: use the muscle_group directly if no match
    if not matched_groups and muscle_group:
        normalized = muscle_group.lower().strip()
        if normalized in VOLUME_RECOMMENDATIONS:
            matched_groups.append(normalized)
    
    return matched_groups if matched_groups else ["other"]


class MuscleVolumeData(BaseModel):
    """Volume data for a single muscle group."""
    muscle_group: str
    sets_this_week: int
    sets_last_week: int
    weekly_change: int
    min_recommended: int
    max_recommended: int
    optimal: int
    status: str  # "low", "optimal", "high"
    exercises_hit: list[str]


class WeeklyVolumeAnalytics(BaseModel):
    """Weekly volume analytics response."""
    week_start: str
    week_end: str
    total_sets: int
    muscle_volumes: list[MuscleVolumeData]
    frequency_by_muscle: dict  # How many times each muscle was trained
    science_note: str


@router.get("/volume/weekly", response_model=WeeklyVolumeAnalytics)
async def get_weekly_volume(
    user_id: str = Depends(get_user_id_from_token),
) -> WeeklyVolumeAnalytics:
    """
    Get weekly training volume per muscle group.
    
    Based on Schoenfeld et al. (2017) meta-analysis showing:
    - 10+ sets/week/muscle significantly better for hypertrophy
    - Optimal range: 10-20 sets per muscle group per week
    - Diminishing returns above 20 sets
    
    PubMed Reference: https://pubmed.ncbi.nlm.nih.gov/27433992/
    """
    try:
        today = date.today()
        # Current week (Monday to Sunday)
        week_start = today - timedelta(days=today.weekday())
        week_end = week_start + timedelta(days=6)
        
        # Last week
        last_week_start = week_start - timedelta(days=7)
        last_week_end = week_start - timedelta(days=1)
        
        # Get all workout sets from current week with exercise info
        current_week_result = (
            SupabaseService.query("workout_sets")
            .select("exercise_name, is_warmup, workouts!inner(user_id, started_at), exercises(muscle_group)")
            .eq("workouts.user_id", user_id)
            .eq("is_warmup", False)  # Only count working sets
            .gte("workouts.started_at", f"{week_start}T00:00:00")
            .lte("workouts.started_at", f"{week_end}T23:59:59")
            .execute()
        )
        
        # Get last week for comparison
        last_week_result = (
            SupabaseService.query("workout_sets")
            .select("exercise_name, is_warmup, workouts!inner(user_id, started_at), exercises(muscle_group)")
            .eq("workouts.user_id", user_id)
            .eq("is_warmup", False)
            .gte("workouts.started_at", f"{last_week_start}T00:00:00")
            .lte("workouts.started_at", f"{last_week_end}T23:59:59")
            .execute()
        )
        
        # Count sets by muscle group
        def count_volume(sets_data):
            volume = {group: {"sets": 0, "exercises": set(), "days": set()} 
                     for group in VOLUME_RECOMMENDATIONS.keys()}
            volume["other"] = {"sets": 0, "exercises": set(), "days": set()}
            
            for s in sets_data:
                exercise_name = s.get("exercise_name", "")
                muscle_group = s.get("exercises", {}).get("muscle_group", "") if s.get("exercises") else ""
                workout_date = s.get("workouts", {}).get("started_at", "")[:10]
                
                matched_groups = categorize_muscle_group(exercise_name, muscle_group)
                
                for group in matched_groups:
                    if group in volume:
                        volume[group]["sets"] += 1
                        volume[group]["exercises"].add(exercise_name)
                        volume[group]["days"].add(workout_date)
            
            return volume
        
        current_volume = count_volume(current_week_result.data)
        last_volume = count_volume(last_week_result.data)
        
        # Build response
        muscle_volumes = []
        frequency_by_muscle = {}
        total_sets = 0
        
        for group, rec in VOLUME_RECOMMENDATIONS.items():
            current_sets = current_volume[group]["sets"]
            last_sets = last_volume[group]["sets"]
            total_sets += current_sets
            
            # Determine status
            if current_sets < rec["min"]:
                status = "low"
            elif current_sets > rec["max"]:
                status = "high"
            else:
                status = "optimal"
            
            muscle_volumes.append(MuscleVolumeData(
                muscle_group=group.title(),
                sets_this_week=current_sets,
                sets_last_week=last_sets,
                weekly_change=current_sets - last_sets,
                min_recommended=rec["min"],
                max_recommended=rec["max"],
                optimal=rec["optimal"],
                status=status,
                exercises_hit=list(current_volume[group]["exercises"]),
            ))
            
            # Frequency = number of unique days trained
            frequency_by_muscle[group] = len(current_volume[group]["days"])
        
        # Sort by sets descending
        muscle_volumes.sort(key=lambda x: x.sets_this_week, reverse=True)
        
        return WeeklyVolumeAnalytics(
            week_start=week_start.isoformat(),
            week_end=week_end.isoformat(),
            total_sets=total_sets,
            muscle_volumes=muscle_volumes,
            frequency_by_muscle=frequency_by_muscle,
            science_note="Based on Schoenfeld et al. (2017): 10-20 sets/week per muscle group optimal for hypertrophy. PubMed: 27433992",
        )
    except Exception as e:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=str(e),
        )


@router.get("/volume/history")
async def get_volume_history(
    weeks: int = Query(8, ge=1, le=52),
    muscle_group: Optional[str] = Query(None, description="Filter by muscle group"),
    user_id: str = Depends(get_user_id_from_token),
) -> dict:
    """
    Get historical weekly volume data for trend analysis.
    Useful for tracking progressive overload via volume increases.
    """
    try:
        today = date.today()
        week_start = today - timedelta(days=today.weekday())
        
        history = []
        
        for i in range(weeks):
            current_week_start = week_start - timedelta(weeks=i)
            current_week_end = current_week_start + timedelta(days=6)
            
            # Get sets for this week
            result = (
                SupabaseService.query("workout_sets")
                .select("exercise_name, is_warmup, workouts!inner(user_id, started_at), exercises(muscle_group)")
                .eq("workouts.user_id", user_id)
                .eq("is_warmup", False)
                .gte("workouts.started_at", f"{current_week_start}T00:00:00")
                .lte("workouts.started_at", f"{current_week_end}T23:59:59")
                .execute()
            )
            
            # Count by muscle group
            week_volume = {group: 0 for group in VOLUME_RECOMMENDATIONS.keys()}
            total = 0
            
            for s in result.data:
                exercise_name = s.get("exercise_name", "")
                ex_muscle_group = s.get("exercises", {}).get("muscle_group", "") if s.get("exercises") else ""
                
                matched_groups = categorize_muscle_group(exercise_name, ex_muscle_group)
                
                for group in matched_groups:
                    if group in week_volume:
                        week_volume[group] += 1
                        total += 1
            
            week_data = {
                "week_start": current_week_start.isoformat(),
                "week_number": weeks - i,
                "total_sets": total,
            }
            
            if muscle_group:
                week_data["sets"] = week_volume.get(muscle_group.lower(), 0)
            else:
                week_data["by_muscle"] = week_volume
            
            history.append(week_data)
        
        # Reverse to chronological order
        history.reverse()
        
        return {
            "weeks": weeks,
            "muscle_group": muscle_group,
            "history": history,
            "recommendations": VOLUME_RECOMMENDATIONS.get(muscle_group.lower()) if muscle_group else VOLUME_RECOMMENDATIONS,
        }
    except Exception as e:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=str(e),
        )


# =============================================================================
# EXERCISE HISTORY & e1RM TRENDS
# =============================================================================

@router.get("/exercise/{exercise_id}/history")
async def get_exercise_history(
    exercise_id: str,
    days: int = Query(180, ge=7, le=730),
    user_id: str = Depends(get_user_id_from_token),
) -> dict:
    """
    Get complete exercise history with e1RM trends.
    
    Uses average of Brzycki and Epley formulas for accuracy
    (validated in LeSuer et al. 1997, PubMed: 9018517)
    """
    try:
        end_date = date.today()
        start_date = end_date - timedelta(days=days)
        
        # Get exercise info
        exercise_result = (
            SupabaseService.query("exercises")
            .select("name, muscle_group, is_compound")
            .eq("id", exercise_id)
            .single()
            .execute()
        )
        
        exercise_info = exercise_result.data if exercise_result.data else {}
        
        # Get all sets
        result = (
            SupabaseService.query("workout_sets")
            .select("weight_kg, reps, rpe, is_warmup, created_at, workouts!inner(user_id, started_at)")
            .eq("exercise_id", exercise_id)
            .eq("workouts.user_id", user_id)
            .eq("is_warmup", False)
            .gte("workouts.started_at", start_date.isoformat())
            .order("created_at")
            .execute()
        )
        
        sets = result.data
        
        # Process into daily summaries with e1RM
        daily_data = {}
        all_e1rms = []
        
        for s in sets:
            if not s.get("weight_kg") or not s.get("reps"):
                continue
            
            weight = float(s["weight_kg"])
            reps = int(s["reps"])
            workout_date = s["workouts"]["started_at"][:10]
            
            # Calculate e1RM using average of Brzycki and Epley
            if reps == 1:
                e1rm = weight
            elif reps < 37:
                brzycki = weight * (36 / (37 - reps))
                epley = weight * (1 + 0.0333 * reps)
                e1rm = (brzycki + epley) / 2
            else:
                e1rm = weight
            
            e1rm = round(e1rm, 1)
            all_e1rms.append({"date": workout_date, "e1rm": e1rm})
            
            if workout_date not in daily_data:
                daily_data[workout_date] = {
                    "date": workout_date,
                    "sets": 0,
                    "total_reps": 0,
                    "total_volume": 0,
                    "best_weight": 0,
                    "best_e1rm": 0,
                    "best_set": None,
                }
            
            daily = daily_data[workout_date]
            daily["sets"] += 1
            daily["total_reps"] += reps
            daily["total_volume"] += weight * reps
            
            if e1rm > daily["best_e1rm"]:
                daily["best_e1rm"] = e1rm
                daily["best_weight"] = weight
                daily["best_set"] = {"weight": weight, "reps": reps, "e1rm": e1rm}
        
        # Sort chronologically
        history = list(daily_data.values())
        history.sort(key=lambda x: x["date"])
        
        # Calculate trends
        e1rm_trend = []
        for d in history:
            e1rm_trend.append({
                "date": d["date"],
                "e1rm": d["best_e1rm"],
            })
        
        # PR detection
        current_pr = None
        pr_history = []
        
        for entry in e1rm_trend:
            if current_pr is None or entry["e1rm"] > current_pr["e1rm"]:
                current_pr = entry
                pr_history.append(entry)
        
        return {
            "exercise": exercise_info,
            "history": history,
            "e1rm_trend": e1rm_trend,
            "current_best_e1rm": max(all_e1rms, key=lambda x: x["e1rm"])["e1rm"] if all_e1rms else None,
            "pr_history": pr_history,
            "total_sessions": len(history),
            "total_sets": sum(d["sets"] for d in history),
            "formulas_note": "e1RM calculated using average of Brzycki & Epley formulas (LeSuer et al. 1997)",
        }
    except Exception as e:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=str(e),
        )


@router.get("/fatigue-score")
async def get_fatigue_score(
    user_id: str = Depends(get_user_id_from_token),
) -> dict:
    """
    Calculate a fatigue/recovery score based on:
    - Recent training volume vs average
    - RPE trends
    - Training frequency
    
    Based on autoregulation research (Zourdos et al. 2016, PubMed: 26439782)
    """
    try:
        today = date.today()
        week_start = today - timedelta(days=today.weekday())
        last_4_weeks_start = today - timedelta(days=28)
        
        # Get this week's data
        this_week = (
            SupabaseService.query("workout_sets")
            .select("rpe, is_warmup, workouts!inner(user_id, started_at)")
            .eq("workouts.user_id", user_id)
            .eq("is_warmup", False)
            .gte("workouts.started_at", f"{week_start}T00:00:00")
            .execute()
        )
        
        # Get last 4 weeks average
        last_4_weeks = (
            SupabaseService.query("workout_sets")
            .select("rpe, is_warmup, workouts!inner(user_id, started_at)")
            .eq("workouts.user_id", user_id)
            .eq("is_warmup", False)
            .gte("workouts.started_at", f"{last_4_weeks_start}T00:00:00")
            .lt("workouts.started_at", f"{week_start}T00:00:00")
            .execute()
        )
        
        # Calculate metrics
        this_week_sets = len(this_week.data)
        this_week_rpe = [s["rpe"] for s in this_week.data if s.get("rpe")]
        avg_rpe_this_week = sum(this_week_rpe) / len(this_week_rpe) if this_week_rpe else None
        
        last_4_sets = len(last_4_weeks.data)
        avg_weekly_sets = last_4_sets / 4 if last_4_sets > 0 else this_week_sets
        last_4_rpe = [s["rpe"] for s in last_4_weeks.data if s.get("rpe")]
        avg_rpe_baseline = sum(last_4_rpe) / len(last_4_rpe) if last_4_rpe else None
        
        # Calculate fatigue score (0-100)
        # Higher = more fatigued
        fatigue_factors = []
        
        # Volume factor: are we above average?
        if avg_weekly_sets > 0:
            volume_ratio = this_week_sets / avg_weekly_sets
            volume_factor = min(100, max(0, (volume_ratio - 0.5) * 100))
            fatigue_factors.append(volume_factor)
        
        # RPE factor: is average RPE climbing?
        if avg_rpe_this_week and avg_rpe_baseline:
            rpe_increase = avg_rpe_this_week - avg_rpe_baseline
            rpe_factor = min(100, max(0, 50 + rpe_increase * 10))
            fatigue_factors.append(rpe_factor)
        elif avg_rpe_this_week:
            rpe_factor = min(100, max(0, avg_rpe_this_week * 10))
            fatigue_factors.append(rpe_factor)
        
        fatigue_score = round(sum(fatigue_factors) / len(fatigue_factors)) if fatigue_factors else 50
        
        # Recommendation
        if fatigue_score > 75:
            recommendation = "Consider a deload week. High fatigue detected."
            status = "high"
        elif fatigue_score > 50:
            recommendation = "Moderate fatigue. Monitor RPE and sleep quality."
            status = "moderate"
        else:
            recommendation = "Recovery looks good. Ready to push harder."
            status = "low"
        
        return {
            "fatigue_score": fatigue_score,
            "status": status,
            "recommendation": recommendation,
            "metrics": {
                "sets_this_week": this_week_sets,
                "avg_weekly_sets": round(avg_weekly_sets, 1),
                "avg_rpe_this_week": round(avg_rpe_this_week, 1) if avg_rpe_this_week else None,
                "avg_rpe_baseline": round(avg_rpe_baseline, 1) if avg_rpe_baseline else None,
            },
            "science_note": "Based on RPE autoregulation research (Zourdos et al. 2016, PubMed: 26439782)",
        }
    except Exception as e:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=str(e),
        )

