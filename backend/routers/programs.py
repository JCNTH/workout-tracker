"""
Training Programs API Router

Handles multi-week training programs (mesocycles/training blocks) with:
- Program CRUD operations
- Program history and statistics
- Progress photos
- Weekly summaries
"""

from fastapi import APIRouter, Depends, HTTPException, status, Query, UploadFile, File, Form
from pydantic import BaseModel, Field
from typing import Optional, List
from datetime import date, datetime, timedelta
from utils.auth import get_user_id_from_token
from services.supabase_service import SupabaseService
import uuid

router = APIRouter()


# =============================================================================
# Pydantic Models
# =============================================================================

class CustomGoal(BaseModel):
    """Custom goal for a program."""
    name: str
    target_value: float
    unit: str = ""
    current_value: Optional[float] = None


class ProgramCreate(BaseModel):
    """Create a new training program."""
    name: str
    description: Optional[str] = None
    start_date: date
    target_duration_weeks: int = Field(default=8, ge=1, le=52)
    
    # Goals
    goal_bench_kg: Optional[float] = None
    goal_squat_kg: Optional[float] = None
    goal_deadlift_kg: Optional[float] = None
    goal_ohp_kg: Optional[float] = None
    custom_goals: Optional[List[CustomGoal]] = None
    
    # Starting metrics
    starting_weight_kg: Optional[float] = None
    starting_body_fat: Optional[float] = None
    starting_bench_kg: Optional[float] = None
    starting_squat_kg: Optional[float] = None
    starting_deadlift_kg: Optional[float] = None
    starting_ohp_kg: Optional[float] = None
    
    # Configuration
    split_id: Optional[str] = None
    calorie_target: Optional[int] = None
    step_target: int = 10000


class ProgramUpdate(BaseModel):
    """Update a training program."""
    name: Optional[str] = None
    description: Optional[str] = None
    end_date: Optional[date] = None
    target_duration_weeks: Optional[int] = None
    
    # Goals
    goal_bench_kg: Optional[float] = None
    goal_squat_kg: Optional[float] = None
    goal_deadlift_kg: Optional[float] = None
    goal_ohp_kg: Optional[float] = None
    custom_goals: Optional[List[CustomGoal]] = None
    
    # Configuration
    split_id: Optional[str] = None
    calorie_target: Optional[int] = None
    step_target: Optional[int] = None
    
    # Status
    status: Optional[str] = None


class Program(BaseModel):
    """Training program response model."""
    id: str
    user_id: str
    name: str
    description: Optional[str] = None
    start_date: date
    end_date: Optional[date] = None
    target_duration_weeks: int
    
    # Goals
    goal_bench_kg: Optional[float] = None
    goal_squat_kg: Optional[float] = None
    goal_deadlift_kg: Optional[float] = None
    goal_ohp_kg: Optional[float] = None
    custom_goals: Optional[List[dict]] = None
    
    # Starting metrics
    starting_weight_kg: Optional[float] = None
    starting_body_fat: Optional[float] = None
    starting_bench_kg: Optional[float] = None
    starting_squat_kg: Optional[float] = None
    starting_deadlift_kg: Optional[float] = None
    starting_ohp_kg: Optional[float] = None
    
    # Configuration
    split_id: Optional[str] = None
    calorie_target: Optional[int] = None
    step_target: int
    
    # Status
    status: str
    completed_at: Optional[datetime] = None
    
    # Metadata
    created_at: datetime
    updated_at: datetime


class ProgressPhotoCreate(BaseModel):
    """Create a progress photo."""
    photo_url: str
    photo_type: str = "front"
    date: date
    weight_kg: Optional[float] = None
    body_fat_percent: Optional[float] = None
    notes: Optional[str] = None
    program_id: Optional[str] = None


class ProgressPhoto(BaseModel):
    """Progress photo response model."""
    id: str
    user_id: str
    program_id: Optional[str] = None
    photo_url: str
    photo_type: str
    date: date
    weight_kg: Optional[float] = None
    body_fat_percent: Optional[float] = None
    notes: Optional[str] = None
    created_at: datetime


class WeeklySummary(BaseModel):
    """Weekly summary response model."""
    id: str
    program_id: str
    user_id: str
    week_number: int
    week_start_date: date
    week_end_date: date
    workouts_completed: int
    workouts_planned: int
    total_volume_kg: float
    total_sets: int
    total_reps: int
    avg_workout_duration_min: Optional[int] = None
    avg_rpe: Optional[float] = None
    prs_hit: int
    avg_calories: Optional[float] = None
    avg_protein_g: Optional[float] = None
    avg_steps: Optional[int] = None
    weight_at_week_start: Optional[float] = None
    weight_at_week_end: Optional[float] = None
    notes: Optional[str] = None
    created_at: datetime


class ProgramStats(BaseModel):
    """Program statistics."""
    total_workouts: int
    total_volume_kg: float
    total_sets: int
    total_prs: int
    avg_workouts_per_week: float
    current_week: int
    weight_change_kg: Optional[float] = None
    
    # Progress towards goals
    bench_progress_percent: Optional[float] = None
    squat_progress_percent: Optional[float] = None
    deadlift_progress_percent: Optional[float] = None
    ohp_progress_percent: Optional[float] = None


# =============================================================================
# Program Endpoints
# =============================================================================

@router.get("", response_model=List[Program])
async def get_programs(
    status: Optional[str] = Query(None, description="Filter by status"),
    include_completed: bool = Query(True, description="Include completed programs"),
    user_id: str = Depends(get_user_id_from_token),
) -> List[Program]:
    """Get all training programs for the user."""
    try:
        query = (
            SupabaseService.query("training_programs")
            .select("*")
            .eq("user_id", user_id)
            .order("start_date", desc=True)
        )
        
        if status:
            query = query.eq("status", status)
        elif not include_completed:
            query = query.neq("status", "completed")
        
        result = query.execute()
        return [Program(**p) for p in result.data]
    except Exception as e:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=str(e),
        )


@router.get("/active", response_model=Optional[Program])
async def get_active_program(
    user_id: str = Depends(get_user_id_from_token),
) -> Optional[Program]:
    """Get the currently active training program."""
    try:
        result = (
            SupabaseService.query("training_programs")
            .select("*")
            .eq("user_id", user_id)
            .eq("status", "active")
            .order("start_date", desc=True)
            .limit(1)
            .execute()
        )
        
        if not result.data:
            return None
        
        return Program(**result.data[0])
    except Exception:
        return None


@router.get("/history", response_model=List[Program])
async def get_program_history(
    limit: int = Query(10, ge=1, le=50),
    offset: int = Query(0, ge=0),
    user_id: str = Depends(get_user_id_from_token),
) -> List[Program]:
    """Get completed/past training programs with pagination."""
    try:
        result = (
            SupabaseService.query("training_programs")
            .select("*")
            .eq("user_id", user_id)
            .in_("status", ["completed", "abandoned"])
            .order("end_date", desc=True)
            .range(offset, offset + limit - 1)
            .execute()
        )
        
        return [Program(**p) for p in result.data]
    except Exception as e:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=str(e),
        )


@router.get("/{program_id}", response_model=Program)
async def get_program(
    program_id: str,
    user_id: str = Depends(get_user_id_from_token),
) -> Program:
    """Get a specific training program."""
    try:
        result = (
            SupabaseService.query("training_programs")
            .select("*")
            .eq("id", program_id)
            .eq("user_id", user_id)
            .single()
            .execute()
        )
        
        if not result.data:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Program not found",
            )
        
        return Program(**result.data)
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=str(e),
        )


@router.get("/{program_id}/stats", response_model=ProgramStats)
async def get_program_stats(
    program_id: str,
    user_id: str = Depends(get_user_id_from_token),
) -> ProgramStats:
    """Get statistics for a specific program."""
    try:
        # Get the program
        program_result = (
            SupabaseService.query("training_programs")
            .select("*")
            .eq("id", program_id)
            .eq("user_id", user_id)
            .single()
            .execute()
        )
        
        if not program_result.data:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Program not found",
            )
        
        program = program_result.data
        start_date = program["start_date"]
        end_date = program.get("end_date") or date.today().isoformat()
        
        # Get workouts in program period
        workouts_result = (
            SupabaseService.query("workouts")
            .select("id, duration_minutes, started_at")
            .eq("user_id", user_id)
            .gte("started_at", f"{start_date}T00:00:00")
            .lte("started_at", f"{end_date}T23:59:59")
            .execute()
        )
        
        workout_ids = [w["id"] for w in workouts_result.data]
        total_workouts = len(workout_ids)
        
        # Get sets from those workouts
        total_volume = 0
        total_sets = 0
        total_reps = 0
        
        if workout_ids:
            sets_result = (
                SupabaseService.query("workout_sets")
                .select("weight_kg, reps, is_warmup")
                .in_("workout_id", workout_ids)
                .eq("is_warmup", False)
                .execute()
            )
            
            for s in sets_result.data:
                total_sets += 1
                reps = s.get("reps") or 0
                weight = s.get("weight_kg") or 0
                total_reps += reps
                total_volume += reps * weight
        
        # Get PRs in this period
        prs_result = (
            SupabaseService.query("personal_records")
            .select("id")
            .eq("user_id", user_id)
            .gte("date", start_date)
            .lte("date", end_date)
            .execute()
        )
        total_prs = len(prs_result.data)
        
        # Calculate current week
        start = datetime.strptime(start_date, "%Y-%m-%d").date() if isinstance(start_date, str) else start_date
        today = date.today()
        days_elapsed = (today - start).days
        current_week = max(1, (days_elapsed // 7) + 1)
        
        # Calculate weeks for average
        weeks_elapsed = max(1, days_elapsed / 7)
        avg_workouts_per_week = total_workouts / weeks_elapsed
        
        # Weight change
        weight_change = None
        if program.get("starting_weight_kg"):
            latest_weight = (
                SupabaseService.query("weight_entries")
                .select("weight_kg")
                .eq("user_id", user_id)
                .order("date", desc=True)
                .limit(1)
                .execute()
            )
            if latest_weight.data:
                weight_change = latest_weight.data[0]["weight_kg"] - program["starting_weight_kg"]
        
        # Goal progress
        def calc_progress(starting, goal, exercise_name):
            if not starting or not goal:
                return None
            # Get current best for this exercise
            pr_result = (
                SupabaseService.query("personal_records")
                .select("weight_kg, exercises!inner(name)")
                .eq("user_id", user_id)
                .ilike("exercises.name", f"%{exercise_name}%")
                .order("weight_kg", desc=True)
                .limit(1)
                .execute()
            )
            if pr_result.data:
                current = pr_result.data[0]["weight_kg"]
                if goal > starting:
                    progress = ((current - starting) / (goal - starting)) * 100
                    return min(100, max(0, progress))
            return 0
        
        return ProgramStats(
            total_workouts=total_workouts,
            total_volume_kg=round(total_volume, 1),
            total_sets=total_sets,
            total_prs=total_prs,
            avg_workouts_per_week=round(avg_workouts_per_week, 1),
            current_week=current_week,
            weight_change_kg=round(weight_change, 2) if weight_change else None,
            bench_progress_percent=calc_progress(
                program.get("starting_bench_kg"),
                program.get("goal_bench_kg"),
                "bench"
            ),
            squat_progress_percent=calc_progress(
                program.get("starting_squat_kg"),
                program.get("goal_squat_kg"),
                "squat"
            ),
            deadlift_progress_percent=calc_progress(
                program.get("starting_deadlift_kg"),
                program.get("goal_deadlift_kg"),
                "deadlift"
            ),
            ohp_progress_percent=calc_progress(
                program.get("starting_ohp_kg"),
                program.get("goal_ohp_kg"),
                "overhead"
            ),
        )
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=str(e),
        )


@router.post("", response_model=Program, status_code=status.HTTP_201_CREATED)
async def create_program(
    program: ProgramCreate,
    user_id: str = Depends(get_user_id_from_token),
) -> Program:
    """Create a new training program."""
    try:
        # Calculate end date based on duration
        end_date = program.start_date + timedelta(weeks=program.target_duration_weeks)
        
        insert_data = {
            "user_id": user_id,
            "name": program.name,
            "description": program.description,
            "start_date": program.start_date.isoformat(),
            "end_date": end_date.isoformat(),
            "target_duration_weeks": program.target_duration_weeks,
            "goal_bench_kg": program.goal_bench_kg,
            "goal_squat_kg": program.goal_squat_kg,
            "goal_deadlift_kg": program.goal_deadlift_kg,
            "goal_ohp_kg": program.goal_ohp_kg,
            "custom_goals": [g.model_dump() for g in program.custom_goals] if program.custom_goals else [],
            "starting_weight_kg": program.starting_weight_kg,
            "starting_body_fat": program.starting_body_fat,
            "starting_bench_kg": program.starting_bench_kg,
            "starting_squat_kg": program.starting_squat_kg,
            "starting_deadlift_kg": program.starting_deadlift_kg,
            "starting_ohp_kg": program.starting_ohp_kg,
            "split_id": program.split_id,
            "calorie_target": program.calorie_target,
            "step_target": program.step_target,
            "status": "active",
        }
        
        result = (
            SupabaseService.query("training_programs")
            .insert(insert_data)
            .execute()
        )
        
        return Program(**result.data[0])
    except Exception as e:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=str(e),
        )


@router.put("/{program_id}", response_model=Program)
async def update_program(
    program_id: str,
    update: ProgramUpdate,
    user_id: str = Depends(get_user_id_from_token),
) -> Program:
    """Update a training program."""
    try:
        update_data = {}
        
        if update.name is not None:
            update_data["name"] = update.name
        if update.description is not None:
            update_data["description"] = update.description
        if update.end_date is not None:
            update_data["end_date"] = update.end_date.isoformat()
        if update.target_duration_weeks is not None:
            update_data["target_duration_weeks"] = update.target_duration_weeks
        if update.goal_bench_kg is not None:
            update_data["goal_bench_kg"] = update.goal_bench_kg
        if update.goal_squat_kg is not None:
            update_data["goal_squat_kg"] = update.goal_squat_kg
        if update.goal_deadlift_kg is not None:
            update_data["goal_deadlift_kg"] = update.goal_deadlift_kg
        if update.goal_ohp_kg is not None:
            update_data["goal_ohp_kg"] = update.goal_ohp_kg
        if update.custom_goals is not None:
            update_data["custom_goals"] = [g.model_dump() for g in update.custom_goals]
        if update.split_id is not None:
            update_data["split_id"] = update.split_id
        if update.calorie_target is not None:
            update_data["calorie_target"] = update.calorie_target
        if update.step_target is not None:
            update_data["step_target"] = update.step_target
        if update.status is not None:
            update_data["status"] = update.status
            if update.status == "completed":
                update_data["completed_at"] = datetime.utcnow().isoformat()
        
        if not update_data:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="No fields to update",
            )
        
        update_data["updated_at"] = datetime.utcnow().isoformat()
        
        result = (
            SupabaseService.query("training_programs")
            .update(update_data)
            .eq("id", program_id)
            .eq("user_id", user_id)
            .execute()
        )
        
        if not result.data:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Program not found",
            )
        
        return Program(**result.data[0])
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=str(e),
        )


@router.post("/{program_id}/complete", response_model=Program)
async def complete_program(
    program_id: str,
    user_id: str = Depends(get_user_id_from_token),
) -> Program:
    """Mark a program as completed."""
    try:
        result = (
            SupabaseService.query("training_programs")
            .update({
                "status": "completed",
                "completed_at": datetime.utcnow().isoformat(),
                "end_date": date.today().isoformat(),
                "updated_at": datetime.utcnow().isoformat(),
            })
            .eq("id", program_id)
            .eq("user_id", user_id)
            .execute()
        )
        
        if not result.data:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Program not found",
            )
        
        return Program(**result.data[0])
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=str(e),
        )


@router.delete("/{program_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_program(
    program_id: str,
    user_id: str = Depends(get_user_id_from_token),
) -> None:
    """Delete a training program."""
    try:
        result = (
            SupabaseService.query("training_programs")
            .delete()
            .eq("id", program_id)
            .eq("user_id", user_id)
            .execute()
        )
        
        if not result.data:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Program not found",
            )
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=str(e),
        )


# =============================================================================
# Progress Photo Endpoints
# =============================================================================

@router.get("/photos/all", response_model=List[ProgressPhoto])
async def get_all_photos(
    limit: int = Query(50, ge=1, le=100),
    user_id: str = Depends(get_user_id_from_token),
) -> List[ProgressPhoto]:
    """Get all progress photos for the user."""
    try:
        result = (
            SupabaseService.query("progress_photos")
            .select("*")
            .eq("user_id", user_id)
            .order("date", desc=True)
            .limit(limit)
            .execute()
        )
        
        return [ProgressPhoto(**p) for p in result.data]
    except Exception as e:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=str(e),
        )


@router.get("/{program_id}/photos", response_model=List[ProgressPhoto])
async def get_program_photos(
    program_id: str,
    user_id: str = Depends(get_user_id_from_token),
) -> List[ProgressPhoto]:
    """Get progress photos for a specific program."""
    try:
        result = (
            SupabaseService.query("progress_photos")
            .select("*")
            .eq("program_id", program_id)
            .eq("user_id", user_id)
            .order("date", desc=True)
            .execute()
        )
        
        return [ProgressPhoto(**p) for p in result.data]
    except Exception as e:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=str(e),
        )


@router.post("/photos", response_model=ProgressPhoto, status_code=status.HTTP_201_CREATED)
async def create_progress_photo(
    photo: ProgressPhotoCreate,
    user_id: str = Depends(get_user_id_from_token),
) -> ProgressPhoto:
    """Create a new progress photo."""
    try:
        insert_data = {
            "user_id": user_id,
            "program_id": photo.program_id,
            "photo_url": photo.photo_url,
            "photo_type": photo.photo_type,
            "date": photo.date.isoformat(),
            "weight_kg": photo.weight_kg,
            "body_fat_percent": photo.body_fat_percent,
            "notes": photo.notes,
        }
        
        result = (
            SupabaseService.query("progress_photos")
            .insert(insert_data)
            .execute()
        )
        
        return ProgressPhoto(**result.data[0])
    except Exception as e:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=str(e),
        )


@router.delete("/photos/{photo_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_progress_photo(
    photo_id: str,
    user_id: str = Depends(get_user_id_from_token),
) -> None:
    """Delete a progress photo."""
    try:
        result = (
            SupabaseService.query("progress_photos")
            .delete()
            .eq("id", photo_id)
            .eq("user_id", user_id)
            .execute()
        )
        
        if not result.data:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Photo not found",
            )
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=str(e),
        )


# =============================================================================
# Weekly Summary Endpoints
# =============================================================================

@router.get("/{program_id}/weeks", response_model=List[WeeklySummary])
async def get_program_weeks(
    program_id: str,
    user_id: str = Depends(get_user_id_from_token),
) -> List[WeeklySummary]:
    """Get weekly summaries for a program."""
    try:
        result = (
            SupabaseService.query("program_weekly_summaries")
            .select("*")
            .eq("program_id", program_id)
            .eq("user_id", user_id)
            .order("week_number")
            .execute()
        )
        
        return [WeeklySummary(**w) for w in result.data]
    except Exception as e:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=str(e),
        )


@router.post("/{program_id}/generate-summary")
async def generate_weekly_summary(
    program_id: str,
    week_number: int = Query(..., ge=1),
    user_id: str = Depends(get_user_id_from_token),
) -> WeeklySummary:
    """Generate/update weekly summary for a specific week."""
    try:
        # Get program
        program_result = (
            SupabaseService.query("training_programs")
            .select("*")
            .eq("id", program_id)
            .eq("user_id", user_id)
            .single()
            .execute()
        )
        
        if not program_result.data:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Program not found",
            )
        
        program = program_result.data
        start_date = datetime.strptime(program["start_date"], "%Y-%m-%d").date()
        
        # Calculate week dates
        week_start = start_date + timedelta(weeks=week_number - 1)
        week_end = week_start + timedelta(days=6)
        
        # Get workouts in this week
        workouts_result = (
            SupabaseService.query("workouts")
            .select("id, duration_minutes")
            .eq("user_id", user_id)
            .gte("started_at", f"{week_start}T00:00:00")
            .lte("started_at", f"{week_end}T23:59:59")
            .execute()
        )
        
        workout_ids = [w["id"] for w in workouts_result.data]
        workouts_completed = len(workout_ids)
        
        # Calculate stats
        total_volume = 0
        total_sets = 0
        total_reps = 0
        total_duration = 0
        rpe_sum = 0
        rpe_count = 0
        
        if workout_ids:
            sets_result = (
                SupabaseService.query("workout_sets")
                .select("weight_kg, reps, rpe, is_warmup")
                .in_("workout_id", workout_ids)
                .eq("is_warmup", False)
                .execute()
            )
            
            for s in sets_result.data:
                total_sets += 1
                reps = s.get("reps") or 0
                weight = s.get("weight_kg") or 0
                total_reps += reps
                total_volume += reps * weight
                if s.get("rpe"):
                    rpe_sum += s["rpe"]
                    rpe_count += 1
            
            for w in workouts_result.data:
                if w.get("duration_minutes"):
                    total_duration += w["duration_minutes"]
        
        avg_duration = total_duration // max(1, workouts_completed) if workouts_completed else None
        avg_rpe = round(rpe_sum / max(1, rpe_count), 1) if rpe_count else None
        
        # Get PRs this week
        prs_result = (
            SupabaseService.query("personal_records")
            .select("id")
            .eq("user_id", user_id)
            .gte("date", week_start.isoformat())
            .lte("date", week_end.isoformat())
            .execute()
        )
        prs_hit = len(prs_result.data)
        
        # Get nutrition averages
        food_result = (
            SupabaseService.query("food_entries")
            .select("calories, protein, date")
            .eq("user_id", user_id)
            .gte("date", week_start.isoformat())
            .lte("date", week_end.isoformat())
            .execute()
        )
        
        if food_result.data:
            # Group by date and sum
            daily_totals = {}
            for f in food_result.data:
                d = f["date"]
                if d not in daily_totals:
                    daily_totals[d] = {"calories": 0, "protein": 0}
                daily_totals[d]["calories"] += float(f.get("calories") or 0)
                daily_totals[d]["protein"] += float(f.get("protein") or 0)
            
            if daily_totals:
                avg_calories = sum(d["calories"] for d in daily_totals.values()) / len(daily_totals)
                avg_protein = sum(d["protein"] for d in daily_totals.values()) / len(daily_totals)
            else:
                avg_calories = None
                avg_protein = None
        else:
            avg_calories = None
            avg_protein = None
        
        # Get weight at start and end of week
        weight_start = (
            SupabaseService.query("weight_entries")
            .select("weight_kg")
            .eq("user_id", user_id)
            .gte("date", week_start.isoformat())
            .order("date")
            .limit(1)
            .execute()
        )
        
        weight_end = (
            SupabaseService.query("weight_entries")
            .select("weight_kg")
            .eq("user_id", user_id)
            .lte("date", week_end.isoformat())
            .order("date", desc=True)
            .limit(1)
            .execute()
        )
        
        weight_at_start = weight_start.data[0]["weight_kg"] if weight_start.data else None
        weight_at_end = weight_end.data[0]["weight_kg"] if weight_end.data else None
        
        # Upsert the summary
        summary_data = {
            "program_id": program_id,
            "user_id": user_id,
            "week_number": week_number,
            "week_start_date": week_start.isoformat(),
            "week_end_date": week_end.isoformat(),
            "workouts_completed": workouts_completed,
            "workouts_planned": 6,  # Based on active split
            "total_volume_kg": round(total_volume, 1),
            "total_sets": total_sets,
            "total_reps": total_reps,
            "avg_workout_duration_min": avg_duration,
            "avg_rpe": avg_rpe,
            "prs_hit": prs_hit,
            "avg_calories": round(avg_calories, 0) if avg_calories else None,
            "avg_protein_g": round(avg_protein, 0) if avg_protein else None,
            "weight_at_week_start": weight_at_start,
            "weight_at_week_end": weight_at_end,
        }
        
        # Check if exists
        existing = (
            SupabaseService.query("program_weekly_summaries")
            .select("id")
            .eq("program_id", program_id)
            .eq("week_number", week_number)
            .execute()
        )
        
        if existing.data:
            result = (
                SupabaseService.query("program_weekly_summaries")
                .update(summary_data)
                .eq("id", existing.data[0]["id"])
                .execute()
            )
        else:
            result = (
                SupabaseService.query("program_weekly_summaries")
                .insert(summary_data)
                .execute()
            )
        
        return WeeklySummary(**result.data[0])
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=str(e),
        )


# =============================================================================
# Comparison Endpoints
# =============================================================================

@router.get("/compare/{program_id_1}/{program_id_2}")
async def compare_programs(
    program_id_1: str,
    program_id_2: str,
    user_id: str = Depends(get_user_id_from_token),
) -> dict:
    """Compare two programs side by side."""
    try:
        # Get both programs
        p1_result = (
            SupabaseService.query("training_programs")
            .select("*")
            .eq("id", program_id_1)
            .eq("user_id", user_id)
            .single()
            .execute()
        )
        
        p2_result = (
            SupabaseService.query("training_programs")
            .select("*")
            .eq("id", program_id_2)
            .eq("user_id", user_id)
            .single()
            .execute()
        )
        
        if not p1_result.data or not p2_result.data:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="One or both programs not found",
            )
        
        # Get stats for both
        stats1 = await get_program_stats(program_id_1, user_id)
        stats2 = await get_program_stats(program_id_2, user_id)
        
        return {
            "program_1": {
                "program": Program(**p1_result.data),
                "stats": stats1,
            },
            "program_2": {
                "program": Program(**p2_result.data),
                "stats": stats2,
            },
            "comparison": {
                "workouts_diff": stats2.total_workouts - stats1.total_workouts,
                "volume_diff_kg": round(stats2.total_volume_kg - stats1.total_volume_kg, 1),
                "prs_diff": stats2.total_prs - stats1.total_prs,
            }
        }
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=str(e),
        )

