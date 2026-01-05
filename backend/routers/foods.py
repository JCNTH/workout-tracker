from fastapi import APIRouter, Depends, HTTPException, status, Query
from pydantic import BaseModel
from typing import Optional
from utils.auth import get_user_id_from_token, get_optional_user_id
from services.supabase_service import SupabaseService
from services.usda_service import USDAService
from services.openfoodfacts_service import OpenFoodFactsService

router = APIRouter()


class Food(BaseModel):
    """Food model."""
    id: Optional[str] = None
    user_id: Optional[str] = None
    source: str = "custom"  # custom, usda, openfoodfacts
    external_id: Optional[str] = None
    name: str
    brand: Optional[str] = None
    serving_size: float = 100
    serving_unit: str = "g"
    calories: float = 0
    protein: float = 0
    carbs: float = 0
    fat: float = 0
    fiber: float = 0
    sugar: Optional[float] = None
    sodium: Optional[float] = None
    image_url: Optional[str] = None
    created_at: Optional[str] = None


class FoodCreate(BaseModel):
    """Create custom food request."""
    name: str
    brand: Optional[str] = None
    serving_size: float = 100
    serving_unit: str = "g"
    calories: float = 0
    protein: float = 0
    carbs: float = 0
    fat: float = 0
    fiber: float = 0
    sugar: Optional[float] = None
    sodium: Optional[float] = None


class FoodSearchResponse(BaseModel):
    """Food search response."""
    results: list[dict]
    source: str
    total: int


@router.get("/search")
async def search_foods(
    q: str = Query(..., min_length=2, description="Search query"),
    source: str = Query("all", description="Source: all, usda, openfoodfacts, custom"),
    limit: int = Query(25, ge=1, le=50),
    user_id: Optional[str] = Depends(get_optional_user_id),
) -> dict:
    """
    Search for foods across multiple sources.
    
    Sources:
    - usda: USDA FoodData Central (300k+ foods)
    - openfoodfacts: Open Food Facts (barcode-scanned products)
    - custom: User's custom foods
    - all: Search all sources
    """
    results = []
    
    # Search USDA
    if source in ["all", "usda"]:
        usda_results = await USDAService.search_foods(q, page_size=limit)
        results.extend(usda_results)
    
    # Search Open Food Facts
    if source in ["all", "openfoodfacts"]:
        off_results = await OpenFoodFactsService.search_foods(q, page_size=limit)
        results.extend(off_results)
    
    # Search custom foods (if authenticated)
    if source in ["all", "custom"] and user_id:
        try:
            custom_result = (
                SupabaseService.query("foods")
                .select("*")
                .eq("user_id", user_id)
                .ilike("name", f"%{q}%")
                .limit(limit)
                .execute()
            )
            for food in custom_result.data:
                food["source"] = "custom"
                results.append(food)
        except Exception:
            pass  # Continue without custom foods if error
    
    return {
        "results": results[:limit],
        "query": q,
        "total": len(results),
    }


@router.get("/barcode/{barcode}")
async def get_food_by_barcode(
    barcode: str,
) -> dict:
    """Get food information by barcode (UPC/EAN) from Open Food Facts."""
    result = await OpenFoodFactsService.get_by_barcode(barcode)
    
    if not result:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"No food found for barcode: {barcode}",
        )
    
    return result


@router.post("", response_model=Food, status_code=status.HTTP_201_CREATED)
async def create_custom_food(
    food: FoodCreate,
    user_id: str = Depends(get_user_id_from_token),
) -> Food:
    """Create a custom food item."""
    try:
        result = (
            SupabaseService.query("foods")
            .insert({
                "user_id": user_id,
                "source": "custom",
                **food.model_dump(),
            })
            .execute()
        )
        
        return Food(**result.data[0])
    except Exception as e:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=str(e),
        )


@router.get("/custom", response_model=list[Food])
async def get_custom_foods(
    user_id: str = Depends(get_user_id_from_token),
) -> list[Food]:
    """Get all custom foods for the current user."""
    try:
        result = (
            SupabaseService.query("foods")
            .select("*")
            .eq("user_id", user_id)
            .eq("source", "custom")
            .order("name")
            .execute()
        )
        
        return [Food(**food) for food in result.data]
    except Exception as e:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=str(e),
        )


@router.delete("/{food_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_custom_food(
    food_id: str,
    user_id: str = Depends(get_user_id_from_token),
) -> None:
    """Delete a custom food item."""
    try:
        result = (
            SupabaseService.query("foods")
            .delete()
            .eq("id", food_id)
            .eq("user_id", user_id)
            .eq("source", "custom")
            .execute()
        )
        
        if not result.data:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Food not found or cannot be deleted",
            )
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=str(e),
        )

