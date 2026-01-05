import httpx
from typing import Optional
from config import get_settings

USDA_BASE_URL = "https://api.nal.usda.gov/fdc/v1"


class USDAFood:
    """Parsed USDA food item."""
    
    def __init__(
        self,
        fdc_id: int,
        description: str,
        brand_owner: Optional[str] = None,
        serving_size: Optional[float] = None,
        serving_size_unit: Optional[str] = None,
        calories: float = 0,
        protein: float = 0,
        carbs: float = 0,
        fat: float = 0,
        fiber: float = 0,
    ):
        self.fdc_id = fdc_id
        self.description = description
        self.brand_owner = brand_owner
        self.serving_size = serving_size
        self.serving_size_unit = serving_size_unit
        self.calories = calories
        self.protein = protein
        self.carbs = carbs
        self.fat = fat
        self.fiber = fiber
    
    def to_dict(self) -> dict:
        return {
            "source": "usda",
            "external_id": str(self.fdc_id),
            "name": self.description,
            "brand": self.brand_owner,
            "serving_size": self.serving_size,
            "serving_unit": self.serving_size_unit or "g",
            "calories": self.calories,
            "protein": self.protein,
            "carbs": self.carbs,
            "fat": self.fat,
            "fiber": self.fiber,
        }


def _extract_nutrient(nutrients: list, nutrient_id: int) -> float:
    """Extract a specific nutrient value from the nutrients list."""
    for nutrient in nutrients:
        if nutrient.get("nutrientId") == nutrient_id:
            return nutrient.get("value", 0) or 0
    return 0


def _parse_usda_food(food: dict) -> USDAFood:
    """Parse a USDA API food response into USDAFood."""
    nutrients = food.get("foodNutrients", [])
    
    return USDAFood(
        fdc_id=food.get("fdcId"),
        description=food.get("description", ""),
        brand_owner=food.get("brandOwner"),
        serving_size=food.get("servingSize"),
        serving_size_unit=food.get("servingSizeUnit"),
        # Nutrient IDs: 1008=Energy(kcal), 1003=Protein, 1005=Carbs, 1004=Fat, 1079=Fiber
        calories=_extract_nutrient(nutrients, 1008),
        protein=_extract_nutrient(nutrients, 1003),
        carbs=_extract_nutrient(nutrients, 1005),
        fat=_extract_nutrient(nutrients, 1004),
        fiber=_extract_nutrient(nutrients, 1079),
    )


class USDAService:
    """Service for USDA FoodData Central API."""
    
    @staticmethod
    async def search_foods(
        query: str,
        page_size: int = 25,
        page_number: int = 1,
        data_type: Optional[list[str]] = None,
    ) -> list[dict]:
        """
        Search for foods in USDA database.
        
        Args:
            query: Search query string
            page_size: Number of results per page (max 50)
            page_number: Page number (1-indexed)
            data_type: Filter by data type (e.g., ["Branded", "Foundation", "SR Legacy"])
        """
        settings = get_settings()
        
        if not settings.usda_api_key:
            return []
        
        params = {
            "query": query,
            "pageSize": min(page_size, 50),
            "pageNumber": page_number,
        }
        
        if data_type:
            params["dataType"] = data_type
        
        async with httpx.AsyncClient() as client:
            response = await client.get(
                f"{USDA_BASE_URL}/foods/search",
                params=params,
                headers={"X-Api-Key": settings.usda_api_key},
                timeout=10.0,
            )
            
            if response.status_code != 200:
                return []
            
            data = response.json()
            foods = data.get("foods", [])
            
            return [_parse_usda_food(food).to_dict() for food in foods]
    
    @staticmethod
    async def get_food(fdc_id: int) -> Optional[dict]:
        """Get detailed food information by FDC ID."""
        settings = get_settings()
        
        if not settings.usda_api_key:
            return None
        
        async with httpx.AsyncClient() as client:
            response = await client.get(
                f"{USDA_BASE_URL}/food/{fdc_id}",
                headers={"X-Api-Key": settings.usda_api_key},
                timeout=10.0,
            )
            
            if response.status_code != 200:
                return None
            
            food = response.json()
            return _parse_usda_food(food).to_dict()

