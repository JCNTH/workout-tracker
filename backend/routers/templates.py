from fastapi import APIRouter, Depends, HTTPException, status, Query
from pydantic import BaseModel
from typing import Optional
from utils.auth import get_user_id_from_token
from services.supabase_service import SupabaseService

router = APIRouter()


class TemplateExercise(BaseModel):
    """Exercise within a template."""
    exercise_id: str
    exercise_name: str
    sets: int = 3
    reps_min: Optional[int] = None
    reps_max: Optional[int] = None
    rest_seconds: int = 90
    notes: Optional[str] = None


class WorkoutTemplate(BaseModel):
    """Workout template model."""
    id: Optional[str] = None
    user_id: Optional[str] = None
    name: str
    description: Optional[str] = None
    exercises: list[TemplateExercise] = []
    is_preset: bool = False
    created_at: Optional[str] = None


class TemplateCreate(BaseModel):
    """Create template request."""
    name: str
    description: Optional[str] = None
    exercises: list[TemplateExercise] = []


class TemplateUpdate(BaseModel):
    """Update template request."""
    name: Optional[str] = None
    description: Optional[str] = None
    exercises: Optional[list[TemplateExercise]] = None


@router.get("", response_model=list[WorkoutTemplate])
async def get_templates(
    include_presets: bool = Query(True, description="Include preset templates"),
    user_id: str = Depends(get_user_id_from_token),
) -> list[WorkoutTemplate]:
    """Get user's workout templates and optionally preset templates."""
    try:
        templates = []
        
        # Get user's custom templates
        user_result = (
            SupabaseService.query("workout_templates")
            .select("*")
            .eq("user_id", user_id)
            .order("name")
            .execute()
        )
        
        for t in user_result.data:
            templates.append(WorkoutTemplate(**t))
        
        # Add preset templates if requested
        if include_presets:
            preset_result = (
                SupabaseService.query("workout_templates")
                .select("*")
                .eq("is_preset", True)
                .is_("user_id", "null")
                .order("name")
                .execute()
            )
            
            for t in preset_result.data:
                templates.append(WorkoutTemplate(**t))
        
        return templates
    except Exception as e:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=str(e),
        )


@router.get("/{template_id}", response_model=WorkoutTemplate)
async def get_template(
    template_id: str,
    user_id: str = Depends(get_user_id_from_token),
) -> WorkoutTemplate:
    """Get a specific template."""
    try:
        result = (
            SupabaseService.query("workout_templates")
            .select("*")
            .eq("id", template_id)
            .single()
            .execute()
        )
        
        if not result.data:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Template not found",
            )
        
        # Verify access
        template = result.data
        if template.get("user_id") and template["user_id"] != user_id and not template.get("is_preset"):
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Access denied",
            )
        
        return WorkoutTemplate(**template)
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=str(e),
        )


@router.post("", response_model=WorkoutTemplate, status_code=status.HTTP_201_CREATED)
async def create_template(
    template: TemplateCreate,
    user_id: str = Depends(get_user_id_from_token),
) -> WorkoutTemplate:
    """Create a new workout template."""
    try:
        # Convert exercises to dict for JSON storage
        exercises_data = [e.model_dump() for e in template.exercises]
        
        result = (
            SupabaseService.query("workout_templates")
            .insert({
                "user_id": user_id,
                "name": template.name,
                "description": template.description,
                "exercises": exercises_data,
                "is_preset": False,
            })
            .execute()
        )
        
        return WorkoutTemplate(**result.data[0])
    except Exception as e:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=str(e),
        )


@router.put("/{template_id}", response_model=WorkoutTemplate)
async def update_template(
    template_id: str,
    update: TemplateUpdate,
    user_id: str = Depends(get_user_id_from_token),
) -> WorkoutTemplate:
    """Update a workout template."""
    try:
        update_data = {}
        
        if update.name is not None:
            update_data["name"] = update.name
        if update.description is not None:
            update_data["description"] = update.description
        if update.exercises is not None:
            update_data["exercises"] = [e.model_dump() for e in update.exercises]
        
        if not update_data:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="No fields to update",
            )
        
        result = (
            SupabaseService.query("workout_templates")
            .update(update_data)
            .eq("id", template_id)
            .eq("user_id", user_id)
            .eq("is_preset", False)
            .execute()
        )
        
        if not result.data:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Template not found or cannot be modified",
            )
        
        return WorkoutTemplate(**result.data[0])
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=str(e),
        )


@router.delete("/{template_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_template(
    template_id: str,
    user_id: str = Depends(get_user_id_from_token),
) -> None:
    """Delete a workout template."""
    try:
        result = (
            SupabaseService.query("workout_templates")
            .delete()
            .eq("id", template_id)
            .eq("user_id", user_id)
            .eq("is_preset", False)
            .execute()
        )
        
        if not result.data:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Template not found or cannot be deleted",
            )
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=str(e),
        )


@router.post("/{template_id}/duplicate", response_model=WorkoutTemplate)
async def duplicate_template(
    template_id: str,
    new_name: str = Query(..., description="Name for the duplicated template"),
    user_id: str = Depends(get_user_id_from_token),
) -> WorkoutTemplate:
    """Duplicate a template (including presets) to user's templates."""
    try:
        # Get original template
        original = await get_template(template_id, user_id)
        
        # Create duplicate
        exercises_data = [e.model_dump() for e in original.exercises]
        
        result = (
            SupabaseService.query("workout_templates")
            .insert({
                "user_id": user_id,
                "name": new_name,
                "description": original.description,
                "exercises": exercises_data,
                "is_preset": False,
            })
            .execute()
        )
        
        return WorkoutTemplate(**result.data[0])
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=str(e),
        )

