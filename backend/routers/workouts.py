from fastapi import APIRouter, Depends, HTTPException, status, Query
from pydantic import BaseModel
from typing import Optional
from datetime import datetime
from utils.auth import get_user_id_from_token
from services.supabase_service import SupabaseService

router = APIRouter()


class WorkoutSet(BaseModel):
    """Workout set model."""
    id: Optional[str] = None
    workout_id: Optional[str] = None
    exercise_id: str
    exercise_name: str
    set_number: int
    reps: Optional[int] = None
    weight_kg: Optional[float] = None
    duration_seconds: Optional[int] = None  # For timed exercises
    rpe: Optional[int] = None  # 1-10 scale
    is_warmup: bool = False
    is_pr: bool = False
    notes: Optional[str] = None
    created_at: Optional[str] = None


class WorkoutSetCreate(BaseModel):
    """Create workout set request."""
    exercise_id: str
    exercise_name: str
    set_number: int
    reps: Optional[int] = None
    weight_kg: Optional[float] = None
    duration_seconds: Optional[int] = None
    rpe: Optional[int] = None
    is_warmup: bool = False
    notes: Optional[str] = None


class Workout(BaseModel):
    """Workout model."""
    id: Optional[str] = None
    user_id: Optional[str] = None
    name: Optional[str] = None
    template_id: Optional[str] = None
    started_at: str
    ended_at: Optional[str] = None
    duration_minutes: Optional[int] = None
    notes: Optional[str] = None
    sets: list[WorkoutSet] = []
    created_at: Optional[str] = None


class WorkoutCreate(BaseModel):
    """Create workout request."""
    name: Optional[str] = None
    template_id: Optional[str] = None
    notes: Optional[str] = None


class WorkoutUpdate(BaseModel):
    """Update workout request."""
    name: Optional[str] = None
    notes: Optional[str] = None
    ended_at: Optional[str] = None


@router.get("", response_model=list[Workout])
async def get_workouts(
    limit: int = Query(20, ge=1, le=100),
    offset: int = Query(0, ge=0),
    start_date: Optional[str] = Query(None, description="Start date (YYYY-MM-DD)"),
    end_date: Optional[str] = Query(None, description="End date (YYYY-MM-DD)"),
    user_id: str = Depends(get_user_id_from_token),
) -> list[Workout]:
    """Get user's workout history with optional date filtering."""
    try:
        query = (
            SupabaseService.query("workouts")
            .select("*")
            .eq("user_id", user_id)
        )
        
        if start_date:
            query = query.gte("started_at", start_date)
        if end_date:
            query = query.lte("started_at", f"{end_date}T23:59:59")
        
        result = (
            query.order("started_at", desc=True)
            .range(offset, offset + limit - 1)
            .execute()
        )
        
        workouts = []
        for workout_data in result.data:
            # Get sets for this workout
            sets_result = (
                SupabaseService.query("workout_sets")
                .select("*")
                .eq("workout_id", workout_data["id"])
                .order("created_at")
                .execute()
            )
            
            workout = Workout(**workout_data)
            workout.sets = [WorkoutSet(**s) for s in sets_result.data]
            workouts.append(workout)
        
        return workouts
    except Exception as e:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=str(e),
        )


@router.get("/in-progress", response_model=Optional[Workout])
async def get_in_progress_workout(
    user_id: str = Depends(get_user_id_from_token),
) -> Optional[Workout]:
    """Get the user's current in-progress workout (started but not ended)."""
    try:
        result = (
            SupabaseService.query("workouts")
            .select("*")
            .eq("user_id", user_id)
            .is_("ended_at", "null")
            .order("started_at", desc=True)
            .limit(1)
            .execute()
        )
        
        if not result.data or len(result.data) == 0:
            return None
        
        workout_data = result.data[0]
        
        # Get sets for this workout
        sets_result = (
            SupabaseService.query("workout_sets")
            .select("*")
            .eq("workout_id", workout_data["id"])
            .order("created_at")
            .execute()
        )
        
        workout = Workout(**workout_data)
        workout.sets = [WorkoutSet(**s) for s in sets_result.data]
        return workout
    except Exception as e:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=str(e),
        )


@router.get("/sets")
async def get_workout_sets(
    user_id: str = Depends(get_user_id_from_token),
    start_date: Optional[str] = Query(None, description="Start date (YYYY-MM-DD)"),
    end_date: Optional[str] = Query(None, description="End date (YYYY-MM-DD)"),
    exercise_name: Optional[str] = Query(None, description="Filter by exercise name"),
    limit: int = Query(1000, ge=1, le=10000),
) -> list[dict]:
    """
    Get workout sets for a user with optional date and exercise filtering.
    Used for analytics and progress tracking.
    """
    try:
        query = (
            SupabaseService.query("workout_sets")
            .select("*, workouts!inner(user_id, started_at, ended_at)")
            .eq("workouts.user_id", user_id)
        )
        
        if start_date:
            query = query.gte("created_at", start_date)
        if end_date:
            query = query.lte("created_at", f"{end_date}T23:59:59")
        if exercise_name:
            query = query.eq("exercise_name", exercise_name)
        
        result = query.order("created_at", desc=False).limit(limit).execute()
        
        # Return flattened data
        return [
            {
                "id": s["id"],
                "workout_id": s["workout_id"],
                "exercise_id": s["exercise_id"],
                "exercise_name": s["exercise_name"],
                "set_number": s["set_number"],
                "reps": s["reps"],
                "weight_kg": s["weight_kg"],
                "duration_seconds": s["duration_seconds"],
                "rpe": s["rpe"],
                "is_warmup": s["is_warmup"],
                "is_pr": s["is_pr"],
                "notes": s["notes"],
                "created_at": s["created_at"],
            }
            for s in result.data
        ]
    except Exception as e:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=str(e),
        )


@router.get("/{workout_id}", response_model=Workout)
async def get_workout(
    workout_id: str,
    user_id: str = Depends(get_user_id_from_token),
) -> Workout:
    """Get a specific workout with all sets."""
    try:
        result = (
            SupabaseService.query("workouts")
            .select("*")
            .eq("id", workout_id)
            .eq("user_id", user_id)
            .single()
            .execute()
        )
        
        if not result.data:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Workout not found",
            )
        
        # Get sets
        sets_result = (
            SupabaseService.query("workout_sets")
            .select("*")
            .eq("workout_id", workout_id)
            .order("created_at")
            .execute()
        )
        
        workout = Workout(**result.data)
        workout.sets = [WorkoutSet(**s) for s in sets_result.data]
        
        return workout
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=str(e),
        )


@router.post("", response_model=Workout, status_code=status.HTTP_201_CREATED)
async def start_workout(
    workout: WorkoutCreate,
    user_id: str = Depends(get_user_id_from_token),
) -> Workout:
    """Start a new workout session."""
    try:
        result = (
            SupabaseService.query("workouts")
            .insert({
                "user_id": user_id,
                "started_at": datetime.utcnow().isoformat(),
                **workout.model_dump(exclude_none=True),
            })
            .execute()
        )
        
        return Workout(**result.data[0])
    except Exception as e:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=str(e),
        )


@router.put("/{workout_id}", response_model=Workout)
async def update_workout(
    workout_id: str,
    update: WorkoutUpdate,
    user_id: str = Depends(get_user_id_from_token),
) -> Workout:
    """Update workout details (name, notes, end time)."""
    try:
        update_data = {k: v for k, v in update.model_dump().items() if v is not None}
        
        # Calculate duration if ending workout
        if update.ended_at:
            workout_result = (
                SupabaseService.query("workouts")
                .select("started_at")
                .eq("id", workout_id)
                .single()
                .execute()
            )
            
            if workout_result.data:
                started = datetime.fromisoformat(workout_result.data["started_at"].replace("Z", "+00:00"))
                ended = datetime.fromisoformat(update.ended_at.replace("Z", "+00:00"))
                update_data["duration_minutes"] = int((ended - started).total_seconds() / 60)
        
        result = (
            SupabaseService.query("workouts")
            .update(update_data)
            .eq("id", workout_id)
            .eq("user_id", user_id)
            .execute()
        )
        
        if not result.data:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Workout not found",
            )
        
        return await get_workout(workout_id, user_id)
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=str(e),
        )


@router.post("/{workout_id}/sets", response_model=WorkoutSet, status_code=status.HTTP_201_CREATED)
async def add_set(
    workout_id: str,
    set_data: WorkoutSetCreate,
    user_id: str = Depends(get_user_id_from_token),
) -> WorkoutSet:
    """Add a set to a workout."""
    try:
        # Verify workout belongs to user (use limit(1) instead of single to avoid error on 0 rows)
        workout = (
            SupabaseService.query("workouts")
            .select("id")
            .eq("id", workout_id)
            .eq("user_id", user_id)
            .limit(1)
            .execute()
        )
        
        if not workout.data or len(workout.data) == 0:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Workout not found",
            )
        
        # Check for PR
        is_pr = False
        if set_data.weight_kg and set_data.reps and not set_data.is_warmup:
            # Get previous best for this exercise (use limit(1) to avoid error on 0 rows)
            pr_result = (
                SupabaseService.query("personal_records")
                .select("weight_kg, reps")
                .eq("user_id", user_id)
                .eq("exercise_id", set_data.exercise_id)
                .limit(1)
                .execute()
            )
            
            if pr_result.data and len(pr_result.data) > 0:
                # Simple PR check: higher weight at same or more reps
                if set_data.weight_kg > pr_result.data[0]["weight_kg"]:
                    is_pr = True
            else:
                # First recorded set for this exercise
                is_pr = True
            
            # Update PR if new
            if is_pr:
                existing_pr = (
                    SupabaseService.query("personal_records")
                    .select("id")
                    .eq("user_id", user_id)
                    .eq("exercise_id", set_data.exercise_id)
                    .execute()
                )
                
                pr_data = {
                    "user_id": user_id,
                    "exercise_id": set_data.exercise_id,
                    "weight_kg": set_data.weight_kg,
                    "reps": set_data.reps,
                    "date": datetime.utcnow().date().isoformat(),
                }
                
                if existing_pr.data:
                    SupabaseService.query("personal_records").update(pr_data).eq("id", existing_pr.data[0]["id"]).execute()
                else:
                    SupabaseService.query("personal_records").insert(pr_data).execute()
        
        # Add the set
        result = (
            SupabaseService.query("workout_sets")
            .insert({
                "workout_id": workout_id,
                "is_pr": is_pr,
                **set_data.model_dump(),
            })
            .execute()
        )
        
        return WorkoutSet(**result.data[0])
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=str(e),
        )


@router.delete("/{workout_id}/sets/{set_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_set(
    workout_id: str,
    set_id: str,
    user_id: str = Depends(get_user_id_from_token),
) -> None:
    """Delete a set from a workout."""
    try:
        # Verify workout belongs to user
        workout = (
            SupabaseService.query("workouts")
            .select("id")
            .eq("id", workout_id)
            .eq("user_id", user_id)
            .single()
            .execute()
        )
        
        if not workout.data:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Workout not found",
            )
        
        result = (
            SupabaseService.query("workout_sets")
            .delete()
            .eq("id", set_id)
            .eq("workout_id", workout_id)
            .execute()
        )
        
        if not result.data:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Set not found",
            )
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=str(e),
        )


@router.delete("/{workout_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_workout(
    workout_id: str,
    user_id: str = Depends(get_user_id_from_token),
) -> None:
    """Delete a workout and all its sets."""
    try:
        # Delete sets first
        SupabaseService.query("workout_sets").delete().eq("workout_id", workout_id).execute()
        
        # Delete workout
        result = (
            SupabaseService.query("workouts")
            .delete()
            .eq("id", workout_id)
            .eq("user_id", user_id)
            .execute()
        )
        
        if not result.data:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Workout not found",
            )
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=str(e),
        )


@router.get("/exercise/{exercise_name}/last-session")
async def get_last_session_for_exercise(
    exercise_name: str,
    user_id: str = Depends(get_user_id_from_token),
) -> list[dict]:
    """
    Get the sets from the last workout session where this exercise was performed.
    Returns an empty list if no previous session found.
    
    This is used to pre-fill the weight/reps inputs during a workout.
    """
    try:
        # Find workout sets for this exercise, ordered by most recent
        result = (
            SupabaseService.query("workout_sets")
            .select("workout_id, weight_kg, reps, set_number, is_warmup, created_at, workouts!inner(user_id, started_at)")
            .eq("exercise_name", exercise_name)
            .eq("workouts.user_id", user_id)
            .eq("is_warmup", False)  # Only working sets
            .order("created_at", desc=True)
            .limit(50)  # Get recent sets
            .execute()
        )
        
        if not result.data:
            return []
        
        # Group by workout_id and get the most recent workout's sets
        workouts_map = {}
        for s in result.data:
            wid = s["workout_id"]
            if wid not in workouts_map:
                workouts_map[wid] = {
                    "started_at": s["workouts"]["started_at"],
                    "sets": []
                }
            workouts_map[wid]["sets"].append({
                "weight_kg": s["weight_kg"],
                "reps": s["reps"],
                "set_number": s["set_number"],
            })
        
        # Sort workouts by started_at (most recent first)
        sorted_workouts = sorted(
            workouts_map.values(),
            key=lambda x: x["started_at"],
            reverse=True
        )
        
        if not sorted_workouts:
            return []
        
        # Return the sets from the most recent workout, sorted by set number
        last_workout_sets = sorted_workouts[0]["sets"]
        return sorted(last_workout_sets, key=lambda x: x["set_number"])
        
    except Exception as e:
        # Log error but return empty list (don't fail the workout)
        print(f"Error fetching exercise history: {e}")
        return []

