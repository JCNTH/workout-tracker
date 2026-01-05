from fastapi import APIRouter, Depends, HTTPException, status, Query
from pydantic import BaseModel
from typing import Optional
from utils.auth import get_user_id_from_token
from services.supabase_service import SupabaseService

router = APIRouter()


class SplitDay(BaseModel):
    """A day in the gym split."""
    day: int  # 0 = Monday, 6 = Sunday
    name: str  # e.g., "Push", "Pull", "Legs", "Rest"
    template_id: Optional[str] = None
    is_rest: bool = False
    exercises: Optional[list[str]] = None  # List of exercise names for this day


class GymSplit(BaseModel):
    """Gym split model."""
    id: Optional[str] = None
    user_id: Optional[str] = None
    name: str
    description: Optional[str] = None
    days: list[SplitDay]
    is_active: bool = False
    is_preset: bool = False
    created_at: Optional[str] = None
    activated_at: Optional[str] = None
    deactivated_at: Optional[str] = None
    starting_weight_kg: Optional[float] = None
    ending_weight_kg: Optional[float] = None


class SplitCreate(BaseModel):
    """Create split request."""
    name: str
    description: Optional[str] = None
    days: list[SplitDay]


class SplitUpdate(BaseModel):
    """Update split request."""
    name: Optional[str] = None
    description: Optional[str] = None
    days: Optional[list[SplitDay]] = None


# Preset split templates
PRESET_SPLITS = [
    {
        "name": "Julian's PPL/Arnold Hybrid (6-day)",
        "description": "Advanced 6-day hybrid split combining PPL with Arnold-style chest/back and arms days. Strength focus Mon/Wed, hypertrophy focus Thu-Sat. Comprehensive volume for all muscle groups.",
        "is_preset": True,
        "days": [
            {"day": 0, "name": "Chest/Back", "is_rest": False, "exercises": [
                "Bench Press (Paused)", "Chest Supported Rows", "Incline Dumbbell Press",
                "Lat Pulldowns", "Chest Flies", "Lat Pullovers"
            ]},
            {"day": 1, "name": "Arms", "is_rest": False, "exercises": [
                "Overhead Press", "Cable Lateral Raise", "Face Pulls",
                "Incline Curls", "Overhead Cable Triceps", "Hammer Curl", "Tricep Pushdown"
            ]},
            {"day": 2, "name": "Lower (Strength)", "is_rest": False, "exercises": [
                "Squat", "Standing Calf Raise", "Barbell RDL",
                "Leg Curl", "Leg Extension", "Cable Crunches", "Hanging Leg Raise"
            ]},
            {"day": 3, "name": "Pull (Hypertrophy)", "is_rest": False, "exercises": [
                "Lat Pulldown", "Chest Supported Machine Row", "Lat Pullovers",
                "Face Pulls", "Shrugs", "Incline DB Curl", "Machine Preacher Curl"
            ]},
            {"day": 4, "name": "Push (Hypertrophy)", "is_rest": False, "exercises": [
                "Incline DB Press", "Shoulder Press", "Weighted Dips", "Chest Flies",
                "Cable Lateral Raise", "Overhead Cable Extension", "Tricep Pushdown"
            ]},
            {"day": 5, "name": "Legs (Hypertrophy)", "is_rest": False, "exercises": [
                "Deadlift", "Calf Raises", "Seated Leg Curl", "Leg Extension",
                "Cable Crunches", "Hanging Leg Raise"
            ]},
            {"day": 6, "name": "Rest", "is_rest": True, "exercises": []},
        ],
    },
    {
        "name": "Push/Pull/Legs (PPL)",
        "description": "Classic 6-day split: Push, Pull, Legs, Push, Pull, Legs, Rest",
        "is_preset": True,
        "days": [
            {"day": 0, "name": "Push", "is_rest": False, "exercises": ["Bench Press", "Overhead Press", "Incline DB Press", "Lateral Raise", "Tricep Pushdown"]},
            {"day": 1, "name": "Pull", "is_rest": False, "exercises": ["Deadlift", "Barbell Rows", "Lat Pulldowns", "Face Pulls", "Barbell Curls"]},
            {"day": 2, "name": "Legs", "is_rest": False, "exercises": ["Squat", "Romanian Deadlift", "Leg Press", "Leg Curl", "Calf Raises"]},
            {"day": 3, "name": "Push", "is_rest": False, "exercises": ["Overhead Press", "Incline Bench", "Cable Flies", "Lateral Raise", "Skull Crushers"]},
            {"day": 4, "name": "Pull", "is_rest": False, "exercises": ["Barbell Rows", "Pull Ups", "Cable Rows", "Rear Delt Flies", "Hammer Curls"]},
            {"day": 5, "name": "Legs", "is_rest": False, "exercises": ["Front Squat", "Romanian Deadlift", "Leg Extension", "Leg Curl", "Calf Raises"]},
            {"day": 6, "name": "Rest", "is_rest": True, "exercises": []},
        ],
    },
    {
        "name": "Upper/Lower (4-day)",
        "description": "4-day split: Upper, Lower, Rest, Upper, Lower, Rest, Rest",
        "is_preset": True,
        "days": [
            {"day": 0, "name": "Upper A", "is_rest": False, "exercises": ["Bench Press", "Barbell Rows", "Overhead Press", "Pull Ups", "Tricep Pushdown", "Barbell Curls"]},
            {"day": 1, "name": "Lower A", "is_rest": False, "exercises": ["Squat", "Romanian Deadlift", "Leg Press", "Leg Curl", "Calf Raises"]},
            {"day": 2, "name": "Rest", "is_rest": True, "exercises": []},
            {"day": 3, "name": "Upper B", "is_rest": False, "exercises": ["Incline DB Press", "Cable Rows", "Dumbbell Shoulder Press", "Lat Pulldowns", "Skull Crushers", "Hammer Curls"]},
            {"day": 4, "name": "Lower B", "is_rest": False, "exercises": ["Deadlift", "Front Squat", "Leg Extension", "Leg Curl", "Calf Raises"]},
            {"day": 5, "name": "Rest", "is_rest": True, "exercises": []},
            {"day": 6, "name": "Rest", "is_rest": True, "exercises": []},
        ],
    },
    {
        "name": "Bro Split (5-day)",
        "description": "Classic bodybuilding split: Chest, Back, Shoulders, Legs, Arms",
        "is_preset": True,
        "days": [
            {"day": 0, "name": "Chest", "is_rest": False, "exercises": ["Bench Press", "Incline DB Press", "Cable Flies", "Chest Dips", "Pec Deck"]},
            {"day": 1, "name": "Back", "is_rest": False, "exercises": ["Deadlift", "Lat Pulldowns", "Barbell Rows", "Cable Rows", "Face Pulls"]},
            {"day": 2, "name": "Shoulders", "is_rest": False, "exercises": ["Overhead Press", "Lateral Raise", "Rear Delt Flies", "Front Raises", "Shrugs"]},
            {"day": 3, "name": "Legs", "is_rest": False, "exercises": ["Squat", "Leg Press", "Romanian Deadlift", "Leg Curl", "Leg Extension", "Calf Raises"]},
            {"day": 4, "name": "Arms", "is_rest": False, "exercises": ["Barbell Curls", "Skull Crushers", "Hammer Curls", "Tricep Pushdown", "Preacher Curls", "Overhead Tricep Extension"]},
            {"day": 5, "name": "Rest", "is_rest": True, "exercises": []},
            {"day": 6, "name": "Rest", "is_rest": True, "exercises": []},
        ],
    },
    {
        "name": "Full Body (3-day)",
        "description": "3-day full body workout with rest days between",
        "is_preset": True,
        "days": [
            {"day": 0, "name": "Full Body A", "is_rest": False, "exercises": ["Squat", "Bench Press", "Barbell Rows", "Overhead Press", "Barbell Curls"]},
            {"day": 1, "name": "Rest", "is_rest": True, "exercises": []},
            {"day": 2, "name": "Full Body B", "is_rest": False, "exercises": ["Deadlift", "Incline DB Press", "Pull Ups", "Lateral Raise", "Skull Crushers"]},
            {"day": 3, "name": "Rest", "is_rest": True, "exercises": []},
            {"day": 4, "name": "Full Body C", "is_rest": False, "exercises": ["Front Squat", "Dips", "Cable Rows", "Face Pulls", "Hammer Curls"]},
            {"day": 5, "name": "Rest", "is_rest": True, "exercises": []},
            {"day": 6, "name": "Rest", "is_rest": True, "exercises": []},
        ],
    },
    {
        "name": "Arnold Split",
        "description": "6-day split: Chest/Back, Shoulders/Arms, Legs (2x)",
        "is_preset": True,
        "days": [
            {"day": 0, "name": "Chest & Back", "is_rest": False, "exercises": ["Bench Press", "Lat Pulldowns", "Incline DB Press", "Barbell Rows", "Cable Flies", "Pull Ups"]},
            {"day": 1, "name": "Shoulders & Arms", "is_rest": False, "exercises": ["Overhead Press", "Barbell Curls", "Lateral Raise", "Skull Crushers", "Shrugs", "Hammer Curls"]},
            {"day": 2, "name": "Legs", "is_rest": False, "exercises": ["Squat", "Romanian Deadlift", "Leg Press", "Leg Curl", "Leg Extension", "Calf Raises"]},
            {"day": 3, "name": "Chest & Back", "is_rest": False, "exercises": ["Incline Bench", "Cable Rows", "Dumbbell Flies", "T-Bar Rows", "Pec Deck", "Face Pulls"]},
            {"day": 4, "name": "Shoulders & Arms", "is_rest": False, "exercises": ["Dumbbell Shoulder Press", "Preacher Curls", "Rear Delt Flies", "Tricep Pushdown", "Front Raises", "Concentration Curls"]},
            {"day": 5, "name": "Legs", "is_rest": False, "exercises": ["Front Squat", "Stiff Leg Deadlift", "Hack Squat", "Lying Leg Curl", "Leg Extension", "Seated Calf Raises"]},
            {"day": 6, "name": "Rest", "is_rest": True, "exercises": []},
        ],
    },
]


@router.get("/presets")
async def get_preset_splits() -> list[dict]:
    """Get preset split templates from database. No authentication required."""
    try:
        # First, ensure presets are seeded
        await _ensure_presets_seeded()
        
        # Return presets from database (which have IDs)
        result = (
            SupabaseService.query("gym_splits")
            .select("*")
            .eq("is_preset", True)
            .is_("user_id", "null")
            .order("name")
            .execute()
        )
        
        return result.data if result.data else []
    except Exception as e:
        # Fallback to static presets if database fails
        return PRESET_SPLITS


async def _ensure_presets_seeded():
    """Ensure preset splits exist in database and remove outdated ones."""
    try:
        existing = (
            SupabaseService.query("gym_splits")
            .select("id, name")
            .eq("is_preset", True)
            .is_("user_id", "null")
            .execute()
        )
        
        existing_names = {p["name"] for p in existing.data} if existing.data else set()
        preset_names = {p["name"] for p in PRESET_SPLITS}
        
        # Remove outdated presets (not in current PRESET_SPLITS)
        for preset in existing.data or []:
            if preset["name"] not in preset_names:
                SupabaseService.query("gym_splits").delete().eq("id", preset["id"]).execute()
        
        # Add new presets
        for preset in PRESET_SPLITS:
            if preset["name"] not in existing_names:
                SupabaseService.query("gym_splits").insert({
                    "name": preset["name"],
                    "description": preset["description"],
                    "days": preset["days"],
                    "is_preset": True,
                    "is_active": False,
                    "user_id": None,
                }).execute()
    except Exception:
        pass  # Silently fail - static presets will be used as fallback


@router.post("/seed-presets", status_code=status.HTTP_201_CREATED)
async def seed_presets() -> dict:
    """
    Seed preset splits into database. 
    This is an admin operation - in production, protect with admin auth.
    """
    try:
        # Check if presets already exist
        existing = (
            SupabaseService.query("gym_splits")
            .select("name")
            .eq("is_preset", True)
            .is_("user_id", "null")
            .execute()
        )
        
        existing_names = {p["name"] for p in existing.data} if existing.data else set()
        
        inserted = 0
        for preset in PRESET_SPLITS:
            if preset["name"] not in existing_names:
                SupabaseService.query("gym_splits").insert({
                    "name": preset["name"],
                    "description": preset["description"],
                    "days": preset["days"],
                    "is_preset": True,
                    "is_active": False,
                    "user_id": None,
                }).execute()
                inserted += 1
        
        return {"message": f"Seeded {inserted} preset splits", "total_presets": len(PRESET_SPLITS)}
    except Exception as e:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=str(e),
        )


@router.get("")
async def get_splits(
    include_presets: bool = Query(True, description="Include preset splits"),
    user_id: str = Depends(get_user_id_from_token),
) -> list[dict]:
    """Get user's gym splits and optionally preset splits."""
    try:
        splits = []
        
        # Get user's custom splits
        user_result = (
            SupabaseService.query("gym_splits")
            .select("*")
            .eq("user_id", user_id)
            .order("is_active", desc=True)
            .order("name")
            .execute()
        )
        
        if user_result.data:
            splits.extend(user_result.data)
        
        # Add preset splits if requested
        if include_presets:
            preset_result = (
                SupabaseService.query("gym_splits")
                .select("*")
                .eq("is_preset", True)
                .is_("user_id", "null")
                .order("name")
                .execute()
            )
            
            if preset_result.data:
                splits.extend(preset_result.data)
        
        return splits
    except Exception as e:
        print(f"Error fetching splits: {e}")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=str(e),
        )


@router.get("/active", response_model=Optional[GymSplit])
async def get_active_split(
    user_id: str = Depends(get_user_id_from_token),
) -> Optional[GymSplit]:
    """Get the user's currently active split."""
    try:
        result = (
            SupabaseService.query("gym_splits")
            .select("*")
            .eq("user_id", user_id)
            .eq("is_active", True)
            .single()
            .execute()
        )
        
        if not result.data:
            return None
        
        return GymSplit(**result.data)
    except Exception:
        return None


@router.get("/today")
async def get_today(
    user_id: str = Depends(get_user_id_from_token),
) -> dict:
    """Get today's workout based on active split."""
    from datetime import date
    
    try:
        # Get active split
        active_split = await get_active_split(user_id)
        
        if not active_split:
            return {
                "day_name": None,
                "is_rest": True,
                "template_id": None,
                "message": "No active split set",
            }
        
        # Get today's day of week (0 = Monday)
        today = date.today().weekday()
        
        # Find today in split
        today_day = None
        for day in active_split.days:
            if day.day == today:
                today_day = day
                break
        
        if not today_day:
            return {
                "day_name": None,
                "is_rest": True,
                "template_id": None,
                "message": "Day not configured in split",
            }
        
        return {
            "day_name": today_day.name,
            "is_rest": today_day.is_rest,
            "template_id": today_day.template_id,
            "split_name": active_split.name,
        }
    except Exception as e:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=str(e),
        )


@router.post("", response_model=GymSplit, status_code=status.HTTP_201_CREATED)
async def create_split(
    split: SplitCreate,
    user_id: str = Depends(get_user_id_from_token),
) -> GymSplit:
    """Create a new gym split."""
    try:
        days_data = [d.model_dump() for d in split.days]
        
        result = (
            SupabaseService.query("gym_splits")
            .insert({
                "user_id": user_id,
                "name": split.name,
                "description": split.description,
                "days": days_data,
                "is_preset": False,
                "is_active": False,
            })
            .execute()
        )
        
        return GymSplit(**result.data[0])
    except Exception as e:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=str(e),
        )


@router.put("/{split_id}", response_model=GymSplit)
async def update_split(
    split_id: str,
    update: SplitUpdate,
    user_id: str = Depends(get_user_id_from_token),
) -> GymSplit:
    """Update a gym split."""
    try:
        update_data = {}
        
        if update.name is not None:
            update_data["name"] = update.name
        if update.description is not None:
            update_data["description"] = update.description
        if update.days is not None:
            update_data["days"] = [d.model_dump() for d in update.days]
        
        if not update_data:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="No fields to update",
            )
        
        result = (
            SupabaseService.query("gym_splits")
            .update(update_data)
            .eq("id", split_id)
            .eq("user_id", user_id)
            .eq("is_preset", False)
            .execute()
        )
        
        if not result.data:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Split not found or cannot be modified",
            )
        
        return GymSplit(**result.data[0])
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=str(e),
        )


@router.post("/{split_id}/activate", response_model=GymSplit)
async def activate_split(
    split_id: str,
    user_id: str = Depends(get_user_id_from_token),
) -> GymSplit:
    """Set a split as the active split with activation tracking."""
    from datetime import datetime
    
    try:
        now = datetime.utcnow().isoformat()
        
        # Get current weight for tracking
        weight_result = (
            SupabaseService.query("weight_entries")
            .select("weight_kg")
            .eq("user_id", user_id)
            .order("date", desc=True)
            .limit(1)
            .execute()
        )
        current_weight = weight_result.data[0]["weight_kg"] if weight_result.data else None
        
        # Deactivate all currently active splits and record deactivation
        SupabaseService.query("gym_splits").update({
            "is_active": False,
            "deactivated_at": now,
            "ending_weight_kg": current_weight,
        }).eq("user_id", user_id).eq("is_active", True).execute()
        
        # Check if it's a preset - if so, duplicate it first
        split_result = (
            SupabaseService.query("gym_splits")
            .select("*")
            .eq("id", split_id)
            .single()
            .execute()
        )
        
        if not split_result.data:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Split not found",
            )
        
        if split_result.data.get("is_preset"):
            # Duplicate preset to user's splits with activation tracking
            new_split = (
                SupabaseService.query("gym_splits")
                .insert({
                    "user_id": user_id,
                    "name": split_result.data["name"],
                    "description": split_result.data["description"],
                    "days": split_result.data["days"],
                    "is_preset": False,
                    "is_active": True,
                    "activated_at": now,
                    "starting_weight_kg": current_weight,
                })
                .execute()
            )
            return GymSplit(**new_split.data[0])
        
        # Activate the split with tracking
        result = (
            SupabaseService.query("gym_splits")
            .update({
                "is_active": True,
                "activated_at": now,
                "deactivated_at": None,
                "starting_weight_kg": current_weight,
            })
            .eq("id", split_id)
            .eq("user_id", user_id)
            .execute()
        )
        
        if not result.data:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Split not found",
            )
        
        return GymSplit(**result.data[0])
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=str(e),
        )


@router.delete("/{split_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_split(
    split_id: str,
    user_id: str = Depends(get_user_id_from_token),
) -> None:
    """Delete a gym split."""
    try:
        result = (
            SupabaseService.query("gym_splits")
            .delete()
            .eq("id", split_id)
            .eq("user_id", user_id)
            .eq("is_preset", False)
            .execute()
        )
        
        if not result.data:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Split not found or cannot be deleted",
            )
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=str(e),
        )

