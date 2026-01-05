from fastapi import APIRouter, Depends, HTTPException, status, Query
from pydantic import BaseModel
from typing import Optional
from utils.auth import get_user_id_from_token, get_optional_user_id
from services.supabase_service import SupabaseService

router = APIRouter()


class Exercise(BaseModel):
    """Exercise model."""
    id: Optional[str] = None
    user_id: Optional[str] = None
    name: str
    muscle_group: str  # chest, back, shoulders, biceps, triceps, legs, core, cardio
    equipment: Optional[str] = None  # barbell, dumbbell, cable, machine, bodyweight
    description: Optional[str] = None
    instructions: Optional[str] = None
    is_compound: bool = False
    is_custom: bool = False
    created_at: Optional[str] = None


class ExerciseCreate(BaseModel):
    """Create exercise request."""
    name: str
    muscle_group: str
    equipment: Optional[str] = None
    description: Optional[str] = None
    instructions: Optional[str] = None
    is_compound: bool = False


# Default exercises to seed the database
DEFAULT_EXERCISES = [
    # Chest
    {"name": "Bench Press", "muscle_group": "chest", "equipment": "barbell", "is_compound": True},
    {"name": "Incline Bench Press", "muscle_group": "chest", "equipment": "barbell", "is_compound": True},
    {"name": "Dumbbell Bench Press", "muscle_group": "chest", "equipment": "dumbbell", "is_compound": True},
    {"name": "Dumbbell Fly", "muscle_group": "chest", "equipment": "dumbbell", "is_compound": False},
    {"name": "Cable Fly", "muscle_group": "chest", "equipment": "cable", "is_compound": False},
    {"name": "Push-Up", "muscle_group": "chest", "equipment": "bodyweight", "is_compound": True},
    
    # Back
    {"name": "Deadlift", "muscle_group": "back", "equipment": "barbell", "is_compound": True},
    {"name": "Barbell Row", "muscle_group": "back", "equipment": "barbell", "is_compound": True},
    {"name": "Pull-Up", "muscle_group": "back", "equipment": "bodyweight", "is_compound": True},
    {"name": "Lat Pulldown", "muscle_group": "back", "equipment": "cable", "is_compound": True},
    {"name": "Seated Cable Row", "muscle_group": "back", "equipment": "cable", "is_compound": True},
    {"name": "Dumbbell Row", "muscle_group": "back", "equipment": "dumbbell", "is_compound": True},
    
    # Shoulders
    {"name": "Overhead Press", "muscle_group": "shoulders", "equipment": "barbell", "is_compound": True},
    {"name": "Dumbbell Shoulder Press", "muscle_group": "shoulders", "equipment": "dumbbell", "is_compound": True},
    {"name": "Lateral Raise", "muscle_group": "shoulders", "equipment": "dumbbell", "is_compound": False},
    {"name": "Front Raise", "muscle_group": "shoulders", "equipment": "dumbbell", "is_compound": False},
    {"name": "Face Pull", "muscle_group": "shoulders", "equipment": "cable", "is_compound": False},
    {"name": "Reverse Fly", "muscle_group": "shoulders", "equipment": "dumbbell", "is_compound": False},
    
    # Biceps
    {"name": "Barbell Curl", "muscle_group": "biceps", "equipment": "barbell", "is_compound": False},
    {"name": "Dumbbell Curl", "muscle_group": "biceps", "equipment": "dumbbell", "is_compound": False},
    {"name": "Hammer Curl", "muscle_group": "biceps", "equipment": "dumbbell", "is_compound": False},
    {"name": "Preacher Curl", "muscle_group": "biceps", "equipment": "barbell", "is_compound": False},
    {"name": "Cable Curl", "muscle_group": "biceps", "equipment": "cable", "is_compound": False},
    
    # Triceps
    {"name": "Close Grip Bench Press", "muscle_group": "triceps", "equipment": "barbell", "is_compound": True},
    {"name": "Tricep Pushdown", "muscle_group": "triceps", "equipment": "cable", "is_compound": False},
    {"name": "Skull Crusher", "muscle_group": "triceps", "equipment": "barbell", "is_compound": False},
    {"name": "Overhead Tricep Extension", "muscle_group": "triceps", "equipment": "dumbbell", "is_compound": False},
    {"name": "Dips", "muscle_group": "triceps", "equipment": "bodyweight", "is_compound": True},
    
    # Legs
    {"name": "Squat", "muscle_group": "legs", "equipment": "barbell", "is_compound": True},
    {"name": "Front Squat", "muscle_group": "legs", "equipment": "barbell", "is_compound": True},
    {"name": "Leg Press", "muscle_group": "legs", "equipment": "machine", "is_compound": True},
    {"name": "Romanian Deadlift", "muscle_group": "legs", "equipment": "barbell", "is_compound": True},
    {"name": "Leg Curl", "muscle_group": "legs", "equipment": "machine", "is_compound": False},
    {"name": "Leg Extension", "muscle_group": "legs", "equipment": "machine", "is_compound": False},
    {"name": "Lunges", "muscle_group": "legs", "equipment": "dumbbell", "is_compound": True},
    {"name": "Calf Raise", "muscle_group": "legs", "equipment": "machine", "is_compound": False},
    
    # Core
    {"name": "Plank", "muscle_group": "core", "equipment": "bodyweight", "is_compound": False},
    {"name": "Crunch", "muscle_group": "core", "equipment": "bodyweight", "is_compound": False},
    {"name": "Hanging Leg Raise", "muscle_group": "core", "equipment": "bodyweight", "is_compound": False},
    {"name": "Ab Wheel Rollout", "muscle_group": "core", "equipment": "bodyweight", "is_compound": False},
    {"name": "Cable Crunch", "muscle_group": "core", "equipment": "cable", "is_compound": False},
]


@router.get("", response_model=list[Exercise])
async def get_exercises(
    muscle_group: Optional[str] = Query(None, description="Filter by muscle group"),
    equipment: Optional[str] = Query(None, description="Filter by equipment"),
    search: Optional[str] = Query(None, description="Search by name"),
    user_id: Optional[str] = Depends(get_optional_user_id),
) -> list[Exercise]:
    """Get all available exercises."""
    try:
        query = SupabaseService.query("exercises").select("*")
        
        if muscle_group:
            query = query.eq("muscle_group", muscle_group)
        
        if equipment:
            query = query.eq("equipment", equipment)
        
        if search:
            query = query.ilike("name", f"%{search}%")
        
        # Get default exercises (no user_id) and user's custom exercises
        if user_id:
            query = query.or_(f"user_id.is.null,user_id.eq.{user_id}")
        else:
            query = query.is_("user_id", "null")
        
        result = query.order("name").execute()
        
        return [Exercise(**ex) for ex in result.data]
    except Exception as e:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=str(e),
        )


@router.post("", response_model=Exercise, status_code=status.HTTP_201_CREATED)
async def create_exercise(
    exercise: ExerciseCreate,
    user_id: str = Depends(get_user_id_from_token),
) -> Exercise:
    """Create a custom exercise."""
    try:
        result = (
            SupabaseService.query("exercises")
            .insert({
                "user_id": user_id,
                "is_custom": True,
                **exercise.model_dump(),
            })
            .execute()
        )
        
        return Exercise(**result.data[0])
    except Exception as e:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=str(e),
        )


@router.delete("/{exercise_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_exercise(
    exercise_id: str,
    user_id: str = Depends(get_user_id_from_token),
) -> None:
    """Delete a custom exercise."""
    try:
        result = (
            SupabaseService.query("exercises")
            .delete()
            .eq("id", exercise_id)
            .eq("user_id", user_id)
            .eq("is_custom", True)
            .execute()
        )
        
        if not result.data:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Exercise not found or cannot be deleted",
            )
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=str(e),
        )


@router.get("/muscle-groups")
async def get_muscle_groups() -> list[str]:
    """Get list of available muscle groups."""
    return ["chest", "back", "shoulders", "biceps", "triceps", "legs", "core", "cardio"]


@router.get("/equipment")
async def get_equipment() -> list[str]:
    """Get list of available equipment types."""
    return ["barbell", "dumbbell", "cable", "machine", "bodyweight", "kettlebell", "bands"]

