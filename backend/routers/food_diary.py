from fastapi import APIRouter, Depends, HTTPException, status, Query
from pydantic import BaseModel
from typing import Optional
from datetime import date
from utils.auth import get_user_id_from_token
from services.supabase_service import SupabaseService

router = APIRouter()


class FoodEntry(BaseModel):
    """Food diary entry model."""
    id: Optional[str] = None
    user_id: Optional[str] = None
    food_id: Optional[str] = None
    date: str  # YYYY-MM-DD
    time: Optional[str] = None  # HH:MM
    # Store food data inline for flexibility (external foods)
    food_name: str
    food_brand: Optional[str] = None
    serving_size: float
    serving_unit: str
    servings: float = 1
    calories: float
    protein: float
    carbs: float
    fat: float
    fiber: Optional[float] = None
    source: str = "custom"  # custom, usda, openfoodfacts
    external_id: Optional[str] = None
    created_at: Optional[str] = None


class FoodEntryCreate(BaseModel):
    """Create food diary entry request."""
    food_id: Optional[str] = None
    date: str
    time: Optional[str] = None
    food_name: str
    food_brand: Optional[str] = None
    serving_size: float
    serving_unit: str
    servings: float = 1
    calories: float
    protein: float
    carbs: float
    fat: float
    fiber: Optional[float] = None
    source: str = "custom"
    external_id: Optional[str] = None


class FoodEntryUpdate(BaseModel):
    """Update food diary entry request."""
    servings: Optional[float] = None
    time: Optional[str] = None


class DailyNutritionResponse(BaseModel):
    """Daily nutrition summary response."""
    date: str
    total_calories: float
    total_protein: float
    total_carbs: float
    total_fat: float
    total_fiber: float
    entries: list[FoodEntry]


class NutritionGoal(BaseModel):
    """Nutrition goal model."""
    id: Optional[str] = None
    user_id: Optional[str] = None
    calories: float = 2000
    protein: float = 150
    carbs: float = 200
    fat: float = 65
    fiber: float = 30
    created_at: Optional[str] = None


@router.get("", response_model=list[FoodEntry])
async def get_food_entries(
    date_str: str = Query(..., alias="date", description="Date (YYYY-MM-DD)"),
    user_id: str = Depends(get_user_id_from_token),
) -> list[FoodEntry]:
    """Get food diary entries for a specific date."""
    try:
        result = (
            SupabaseService.query("food_entries")
            .select("*")
            .eq("user_id", user_id)
            .eq("date", date_str)
            .order("time")
            .execute()
        )
        
        return [FoodEntry(**entry) for entry in result.data]
    except Exception as e:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=str(e),
        )


@router.get("/summary", response_model=DailyNutritionResponse)
async def get_daily_summary(
    date_str: str = Query(..., alias="date", description="Date (YYYY-MM-DD)"),
    user_id: str = Depends(get_user_id_from_token),
) -> DailyNutritionResponse:
    """Get daily nutrition summary with totals."""
    try:
        result = (
            SupabaseService.query("food_entries")
            .select("*")
            .eq("user_id", user_id)
            .eq("date", date_str)
            .order("time")
            .execute()
        )
        
        entries = [FoodEntry(**entry) for entry in result.data]
        
        # Calculate totals (accounting for servings)
        total_calories = sum(e.calories * e.servings for e in entries)
        total_protein = sum(e.protein * e.servings for e in entries)
        total_carbs = sum(e.carbs * e.servings for e in entries)
        total_fat = sum(e.fat * e.servings for e in entries)
        total_fiber = sum((e.fiber or 0) * e.servings for e in entries)
        
        return DailyNutritionResponse(
            date=date_str,
            total_calories=round(total_calories, 1),
            total_protein=round(total_protein, 1),
            total_carbs=round(total_carbs, 1),
            total_fat=round(total_fat, 1),
            total_fiber=round(total_fiber, 1),
            entries=entries,
        )
    except Exception as e:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=str(e),
        )


@router.post("", response_model=FoodEntry, status_code=status.HTTP_201_CREATED)
async def create_food_entry(
    entry: FoodEntryCreate,
    user_id: str = Depends(get_user_id_from_token),
) -> FoodEntry:
    """Add a food entry to the diary."""
    try:
        result = (
            SupabaseService.query("food_entries")
            .insert({"user_id": user_id, **entry.model_dump()})
            .execute()
        )
        
        return FoodEntry(**result.data[0])
    except Exception as e:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=str(e),
        )


@router.put("/{entry_id}", response_model=FoodEntry)
async def update_food_entry(
    entry_id: str,
    update: FoodEntryUpdate,
    user_id: str = Depends(get_user_id_from_token),
) -> FoodEntry:
    """Update a food diary entry (servings, time)."""
    try:
        update_data = {k: v for k, v in update.model_dump().items() if v is not None}
        
        if not update_data:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="No fields to update",
            )
        
        result = (
            SupabaseService.query("food_entries")
            .update(update_data)
            .eq("id", entry_id)
            .eq("user_id", user_id)
            .execute()
        )
        
        if not result.data:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Food entry not found",
            )
        
        return FoodEntry(**result.data[0])
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=str(e),
        )


@router.delete("/{entry_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_food_entry(
    entry_id: str,
    user_id: str = Depends(get_user_id_from_token),
) -> None:
    """Delete a food diary entry."""
    try:
        result = (
            SupabaseService.query("food_entries")
            .delete()
            .eq("id", entry_id)
            .eq("user_id", user_id)
            .execute()
        )
        
        if not result.data:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Food entry not found",
            )
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=str(e),
        )


@router.get("/goals", response_model=NutritionGoal)
async def get_nutrition_goals(
    user_id: str = Depends(get_user_id_from_token),
) -> NutritionGoal:
    """Get user's nutrition goals."""
    try:
        result = (
            SupabaseService.query("nutrition_goals")
            .select("*")
            .eq("user_id", user_id)
            .single()
            .execute()
        )
        
        if not result.data:
            # Return defaults
            return NutritionGoal()
        
        return NutritionGoal(**result.data)
    except Exception as e:
        # Return defaults on error
        return NutritionGoal()


@router.put("/goals", response_model=NutritionGoal)
async def update_nutrition_goals(
    goals: NutritionGoal,
    user_id: str = Depends(get_user_id_from_token),
) -> NutritionGoal:
    """Update user's nutrition goals."""
    try:
        goal_data = {
            "calories": goals.calories,
            "protein": goals.protein,
            "carbs": goals.carbs,
            "fat": goals.fat,
            "fiber": goals.fiber,
        }
        
        # Upsert
        existing = (
            SupabaseService.query("nutrition_goals")
            .select("id")
            .eq("user_id", user_id)
            .execute()
        )
        
        if existing.data:
            result = (
                SupabaseService.query("nutrition_goals")
                .update(goal_data)
                .eq("user_id", user_id)
                .execute()
            )
        else:
            result = (
                SupabaseService.query("nutrition_goals")
                .insert({"user_id": user_id, **goal_data})
                .execute()
            )
        
        return NutritionGoal(**result.data[0])
    except Exception as e:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=str(e),
        )


@router.post("/copy")
async def copy_from_date(
    from_date: str = Query(..., description="Source date (YYYY-MM-DD)"),
    to_date: str = Query(..., description="Target date (YYYY-MM-DD)"),
    user_id: str = Depends(get_user_id_from_token),
) -> dict:
    """Copy all food entries from one date to another."""
    try:
        # Get entries from source date
        source_result = (
            SupabaseService.query("food_entries")
            .select("*")
            .eq("user_id", user_id)
            .eq("date", from_date)
            .execute()
        )
        
        if not source_result.data:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail=f"No entries found for {from_date}",
            )
        
        # Copy entries to target date
        copied = 0
        for entry in source_result.data:
            new_entry = {k: v for k, v in entry.items() if k not in ["id", "created_at"]}
            new_entry["date"] = to_date
            
            SupabaseService.query("food_entries").insert(new_entry).execute()
            copied += 1
        
        return {"copied": copied, "message": f"Copied {copied} entries to {to_date}"}
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=str(e),
        )

