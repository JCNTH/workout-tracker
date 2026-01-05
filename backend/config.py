from pydantic_settings import BaseSettings
from functools import lru_cache


class Settings(BaseSettings):
    """Application settings."""
    
    # Supabase
    supabase_url: str = ""
    supabase_key: str = ""
    supabase_jwt_secret: str = ""
    
    # External APIs
    usda_api_key: str = ""
    
    # AI - Anthropic
    anthropic_api_key: str = ""
    
    # Environment
    environment: str = "development"
    debug: bool = True
    
    # Single-user mode: default user ID when auth is not available
    # This allows the app to work without strict auth for personal use
    default_user_id: str = "cba32a84-1903-4910-9ea1-f8ef3271a04a"
    single_user_mode: bool = True
    
    class Config:
        env_file = ".env"
        case_sensitive = False


@lru_cache
def get_settings() -> Settings:
    """Get cached settings instance."""
    return Settings()

