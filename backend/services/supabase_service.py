from supabase import create_client, Client
from config import get_settings


class SupabaseService:
    """Singleton service for Supabase operations."""
    
    _client: Client | None = None
    
    @classmethod
    def initialize(cls) -> None:
        """Initialize the Supabase client."""
        settings = get_settings()
        if settings.supabase_url and settings.supabase_key:
            cls._client = create_client(settings.supabase_url, settings.supabase_key)
        else:
            print("Warning: Supabase credentials not configured")
    
    @classmethod
    def get_client(cls) -> Client | None:
        """Get the Supabase client instance."""
        return cls._client
    
    @classmethod
    def query(cls, table: str):
        """Get a query builder for a table."""
        client = cls.get_client()
        if not client:
            raise RuntimeError("Supabase client not initialized")
        return client.table(table)
    
    @classmethod
    def execute_sql(cls, sql: str, params: dict | None = None):
        """Execute raw SQL (for complex queries)."""
        client = cls.get_client()
        if not client:
            raise RuntimeError("Supabase client not initialized")
        return client.rpc("exec_sql", {"query": sql, "params": params or {}})


def get_supabase() -> SupabaseService:
    """Dependency for getting Supabase service."""
    return SupabaseService

