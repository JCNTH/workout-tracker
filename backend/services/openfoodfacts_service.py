import httpx
from typing import Optional

OFF_BASE_URL = "https://world.openfoodfacts.org/api/v2"


class OpenFoodFactsFood:
    """Parsed Open Food Facts item."""
    
    def __init__(
        self,
        barcode: str,
        name: str,
        brand: Optional[str] = None,
        serving_size: Optional[float] = None,
        serving_unit: str = "g",
        calories: float = 0,
        protein: float = 0,
        carbs: float = 0,
        fat: float = 0,
        fiber: float = 0,
        image_url: Optional[str] = None,
    ):
        self.barcode = barcode
        self.name = name
        self.brand = brand
        self.serving_size = serving_size
        self.serving_unit = serving_unit
        self.calories = calories
        self.protein = protein
        self.carbs = carbs
        self.fat = fat
        self.fiber = fiber
        self.image_url = image_url
    
    def to_dict(self) -> dict:
        return {
            "source": "openfoodfacts",
            "external_id": self.barcode,
            "name": self.name,
            "brand": self.brand,
            "serving_size": self.serving_size or 100,
            "serving_unit": self.serving_unit,
            "calories": self.calories,
            "protein": self.protein,
            "carbs": self.carbs,
            "fat": self.fat,
            "fiber": self.fiber,
            "image_url": self.image_url,
        }


def _parse_serving_size(serving: str) -> tuple[Optional[float], str]:
    """Parse serving size string like '100g' or '1 cup (240ml)'."""
    if not serving:
        return None, "g"
    
    # Try to extract number and unit
    import re
    match = re.match(r"([\d.]+)\s*(\w+)?", serving.strip())
    if match:
        size = float(match.group(1))
        unit = match.group(2) or "g"
        return size, unit
    
    return None, "g"


def _parse_off_product(product: dict) -> OpenFoodFactsFood:
    """Parse Open Food Facts product response."""
    nutriments = product.get("nutriments", {})
    
    # Get serving size
    serving_str = product.get("serving_size", "")
    serving_size, serving_unit = _parse_serving_size(serving_str)
    
    # Use per-serving values if available, otherwise per 100g
    suffix = "_serving" if serving_size else "_100g"
    
    return OpenFoodFactsFood(
        barcode=product.get("code", ""),
        name=product.get("product_name", product.get("product_name_en", "Unknown")),
        brand=product.get("brands"),
        serving_size=serving_size or 100,
        serving_unit=serving_unit,
        calories=nutriments.get(f"energy-kcal{suffix}", nutriments.get("energy-kcal_100g", 0)) or 0,
        protein=nutriments.get(f"proteins{suffix}", nutriments.get("proteins_100g", 0)) or 0,
        carbs=nutriments.get(f"carbohydrates{suffix}", nutriments.get("carbohydrates_100g", 0)) or 0,
        fat=nutriments.get(f"fat{suffix}", nutriments.get("fat_100g", 0)) or 0,
        fiber=nutriments.get(f"fiber{suffix}", nutriments.get("fiber_100g", 0)) or 0,
        image_url=product.get("image_url"),
    )


class OpenFoodFactsService:
    """Service for Open Food Facts API."""
    
    @staticmethod
    async def get_by_barcode(barcode: str) -> Optional[dict]:
        """
        Get food information by barcode (UPC/EAN).
        
        Args:
            barcode: The product barcode
        """
        async with httpx.AsyncClient() as client:
            response = await client.get(
                f"{OFF_BASE_URL}/product/{barcode}.json",
                timeout=10.0,
                headers={"User-Agent": "Pulse/1.0 (https://pulse.app)"},
            )
            
            if response.status_code != 200:
                return None
            
            data = response.json()
            
            if data.get("status") != 1:
                return None
            
            product = data.get("product", {})
            return _parse_off_product(product).to_dict()
    
    @staticmethod
    async def search_foods(
        query: str,
        page_size: int = 25,
        page: int = 1,
    ) -> list[dict]:
        """
        Search for foods in Open Food Facts.
        
        Args:
            query: Search query string
            page_size: Number of results per page
            page: Page number (1-indexed)
        """
        async with httpx.AsyncClient() as client:
            response = await client.get(
                f"{OFF_BASE_URL}/search",
                params={
                    "search_terms": query,
                    "page_size": page_size,
                    "page": page,
                    "fields": "code,product_name,product_name_en,brands,serving_size,nutriments,image_url",
                },
                timeout=10.0,
                headers={"User-Agent": "Pulse/1.0 (https://pulse.app)"},
            )
            
            if response.status_code != 200:
                return []
            
            data = response.json()
            products = data.get("products", [])
            
            return [_parse_off_product(p).to_dict() for p in products if p.get("product_name")]

