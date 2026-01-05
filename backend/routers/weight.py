from fastapi import APIRouter, Depends, HTTPException, status, Query
from pydantic import BaseModel
from typing import Optional
from datetime import date, datetime
from utils.auth import get_user_id_from_token
from services.supabase_service import SupabaseService

router = APIRouter()


class WeightEntry(BaseModel):
    """Weight entry model."""
    id: Optional[str] = None
    user_id: Optional[str] = None
    weight_kg: float
    date: str  # YYYY-MM-DD
    source: str = "manual"  # manual, healthkit
    notes: Optional[str] = None
    created_at: Optional[str] = None


class WeightEntryCreate(BaseModel):
    """Create weight entry request."""
    weight_kg: float
    date: str  # YYYY-MM-DD
    source: str = "manual"
    notes: Optional[str] = None


class WeightGoal(BaseModel):
    """Weight goal model."""
    id: Optional[str] = None
    user_id: Optional[str] = None
    target_weight_kg: float
    weekly_rate_kg: float  # Positive = gain, Negative = loss
    target_date: Optional[str] = None
    created_at: Optional[str] = None


class WeightGoalCreate(BaseModel):
    """Create weight goal request."""
    target_weight_kg: float
    weekly_rate_kg: float
    target_date: Optional[str] = None


class WeightTrendResponse(BaseModel):
    """Weight trend data response."""
    entries: list[dict]
    moving_average: list[dict]
    current_weight: Optional[float] = None
    weight_change_7d: Optional[float] = None
    weight_change_30d: Optional[float] = None


@router.get("", response_model=list[WeightEntry])
async def get_weight_entries(
    start_date: Optional[str] = Query(None, description="Start date (YYYY-MM-DD)"),
    end_date: Optional[str] = Query(None, description="End date (YYYY-MM-DD)"),
    limit: int = Query(100, ge=1, le=365),
    user_id: str = Depends(get_user_id_from_token),
) -> list[WeightEntry]:
    """Get weight entries for the current user."""
    try:
        query = (
            SupabaseService.query("weight_entries")
            .select("*")
            .eq("user_id", user_id)
            .order("date", desc=True)
            .limit(limit)
        )
        
        if start_date:
            query = query.gte("date", start_date)
        if end_date:
            query = query.lte("date", end_date)
        
        result = query.execute()
        return [WeightEntry(**entry) for entry in result.data]
    except Exception as e:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=str(e),
        )


@router.post("", response_model=WeightEntry, status_code=status.HTTP_201_CREATED)
async def create_weight_entry(
    entry: WeightEntryCreate,
    user_id: str = Depends(get_user_id_from_token),
) -> WeightEntry:
    """Create a new weight entry."""
    try:
        # Check if entry already exists for this date
        existing = (
            SupabaseService.query("weight_entries")
            .select("id")
            .eq("user_id", user_id)
            .eq("date", entry.date)
            .execute()
        )
        
        if existing.data:
            # Update existing entry instead
            result = (
                SupabaseService.query("weight_entries")
                .update(entry.model_dump())
                .eq("id", existing.data[0]["id"])
                .execute()
            )
        else:
            # Create new entry
            result = (
                SupabaseService.query("weight_entries")
                .insert({"user_id": user_id, **entry.model_dump()})
                .execute()
            )
        
        return WeightEntry(**result.data[0])
    except Exception as e:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=str(e),
        )


@router.delete("/{entry_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_weight_entry(
    entry_id: str,
    user_id: str = Depends(get_user_id_from_token),
) -> None:
    """Delete a weight entry."""
    try:
        result = (
            SupabaseService.query("weight_entries")
            .delete()
            .eq("id", entry_id)
            .eq("user_id", user_id)
            .execute()
        )
        
        if not result.data:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Weight entry not found",
            )
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=str(e),
        )


@router.get("/trend", response_model=WeightTrendResponse)
async def get_weight_trend(
    days: int = Query(30, ge=7, le=365),
    user_id: str = Depends(get_user_id_from_token),
) -> WeightTrendResponse:
    """Get weight trend data with moving average."""
    try:
        from datetime import timedelta
        
        end_date = date.today()
        start_date = end_date - timedelta(days=days)
        
        result = (
            SupabaseService.query("weight_entries")
            .select("date, weight_kg")
            .eq("user_id", user_id)
            .gte("date", start_date.isoformat())
            .lte("date", end_date.isoformat())
            .order("date", desc=False)
            .execute()
        )
        
        entries = result.data
        
        # Calculate 7-day moving average
        moving_average = []
        weights = [e["weight_kg"] for e in entries]
        
        for i, entry in enumerate(entries):
            window_start = max(0, i - 6)
            window = weights[window_start:i + 1]
            avg = sum(window) / len(window)
            moving_average.append({
                "date": entry["date"],
                "weight_kg": round(avg, 2),
            })
        
        # Calculate changes
        current_weight = weights[-1] if weights else None
        
        weight_change_7d = None
        weight_change_30d = None
        
        if len(weights) >= 7:
            weight_change_7d = round(weights[-1] - weights[-7], 2)
        
        if len(weights) >= 30:
            weight_change_30d = round(weights[-1] - weights[-30], 2)
        
        return WeightTrendResponse(
            entries=entries,
            moving_average=moving_average,
            current_weight=current_weight,
            weight_change_7d=weight_change_7d,
            weight_change_30d=weight_change_30d,
        )
    except Exception as e:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=str(e),
        )


@router.get("/goal", response_model=Optional[WeightGoal])
async def get_weight_goal(
    user_id: str = Depends(get_user_id_from_token),
) -> Optional[WeightGoal]:
    """Get the user's current weight goal."""
    try:
        result = (
            SupabaseService.query("weight_goals")
            .select("*")
            .eq("user_id", user_id)
            .order("created_at", desc=True)
            .limit(1)
            .execute()
        )
        
        if not result.data:
            return None
        
        return WeightGoal(**result.data[0])
    except Exception as e:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=str(e),
        )


@router.post("/goal", response_model=WeightGoal)
async def set_weight_goal(
    goal: WeightGoalCreate,
    user_id: str = Depends(get_user_id_from_token),
) -> WeightGoal:
    """Set or update weight goal."""
    try:
        # Delete existing goals
        SupabaseService.query("weight_goals").delete().eq("user_id", user_id).execute()
        
        # Create new goal
        result = (
            SupabaseService.query("weight_goals")
            .insert({"user_id": user_id, **goal.model_dump()})
            .execute()
        )
        
        return WeightGoal(**result.data[0])
    except Exception as e:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=str(e),
        )


@router.post("/sync", status_code=status.HTTP_200_OK)
async def sync_weight_from_healthkit(
    entries: list[WeightEntryCreate],
    user_id: str = Depends(get_user_id_from_token),
) -> dict:
    """Sync weight entries from HealthKit (iOS)."""
    try:
        synced = 0
        
        for entry in entries:
            entry_dict = entry.model_dump()
            entry_dict["source"] = "healthkit"
            
            # Upsert - insert or update if exists
            existing = (
                SupabaseService.query("weight_entries")
                .select("id")
                .eq("user_id", user_id)
                .eq("date", entry.date)
                .execute()
            )
            
            if existing.data:
                SupabaseService.query("weight_entries").update(entry_dict).eq("id", existing.data[0]["id"]).execute()
            else:
                SupabaseService.query("weight_entries").insert({"user_id": user_id, **entry_dict}).execute()
            
            synced += 1
        
        return {"synced": synced, "message": f"Successfully synced {synced} entries"}
    except Exception as e:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=str(e),
        )

