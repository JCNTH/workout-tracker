from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import BaseModel
from typing import Optional
from utils.auth import get_user_id_from_token
from services.supabase_service import SupabaseService

router = APIRouter()


class ProfileResponse(BaseModel):
    """User profile response."""
    id: str
    email: Optional[str] = None
    display_name: Optional[str] = None
    avatar_url: Optional[str] = None
    height_cm: Optional[float] = None
    birth_date: Optional[str] = None
    sex: Optional[str] = None
    units: str = "metric"  # metric or imperial
    timezone: str = "UTC"
    created_at: Optional[str] = None


class ProfileUpdate(BaseModel):
    """Profile update request."""
    display_name: Optional[str] = None
    height_cm: Optional[float] = None
    birth_date: Optional[str] = None
    sex: Optional[str] = None
    units: Optional[str] = None
    timezone: Optional[str] = None


@router.get("", response_model=ProfileResponse)
async def get_profile(
    user_id: str = Depends(get_user_id_from_token),
) -> ProfileResponse:
    """Get the current user's profile."""
    try:
        result = SupabaseService.query("profiles").select("*").eq("id", user_id).single().execute()
        
        if not result.data:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Profile not found",
            )
        
        return ProfileResponse(**result.data)
    except Exception as e:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=str(e),
        )


@router.put("", response_model=ProfileResponse)
async def update_profile(
    update: ProfileUpdate,
    user_id: str = Depends(get_user_id_from_token),
) -> ProfileResponse:
    """Update the current user's profile."""
    try:
        # Filter out None values
        update_data = {k: v for k, v in update.model_dump().items() if v is not None}
        
        if not update_data:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="No fields to update",
            )
        
        result = (
            SupabaseService.query("profiles")
            .update(update_data)
            .eq("id", user_id)
            .execute()
        )
        
        if not result.data:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Profile not found",
            )
        
        return ProfileResponse(**result.data[0])
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=str(e),
        )

