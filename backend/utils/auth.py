from fastapi import Header, HTTPException, status
import jwt
from config import get_settings


async def get_user_id_from_token(
    authorization: str = Header(None, description="Bearer token")
) -> str:
    """
    Extract and validate user ID from JWT token.
    
    In single-user mode (default for personal use), returns the default user ID
    if no valid token is provided. This eliminates auth timing issues while
    maintaining data isolation in the database.
    
    Args:
        authorization: Authorization header with Bearer token (optional in single-user mode)
        
    Returns:
        User ID from the token, or default user ID in single-user mode
        
    Raises:
        HTTPException: If token is invalid and not in single-user mode
    """
    settings = get_settings()
    
    # If no authorization header provided
    if not authorization:
        if settings.single_user_mode:
            return settings.default_user_id
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Authorization header required",
        )
    
    # Check for Bearer prefix
    if not authorization.startswith("Bearer "):
        if settings.single_user_mode:
            return settings.default_user_id
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid authorization header format. Expected 'Bearer <token>'",
        )
    
    token = authorization[7:]  # Remove "Bearer " prefix
    
    if not token:
        if settings.single_user_mode:
            return settings.default_user_id
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Token is required",
        )
    
    try:
        # Decode JWT token
        # Supabase uses HS256 by default
        payload = jwt.decode(
            token,
            settings.supabase_jwt_secret,
            algorithms=["HS256"],
            audience="authenticated",
        )
        
        user_id = payload.get("sub")
        
        if not user_id:
            if settings.single_user_mode:
                return settings.default_user_id
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Invalid token: missing user ID",
            )
        
        return user_id
        
    except jwt.ExpiredSignatureError:
        if settings.single_user_mode:
            return settings.default_user_id
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Token has expired",
        )
    except jwt.InvalidTokenError as e:
        if settings.single_user_mode:
            return settings.default_user_id
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail=f"Invalid token: {str(e)}",
        )


async def get_optional_user_id(
    authorization: str = Header(None, description="Bearer token")
) -> str | None:
    """
    Extract user ID from token if provided, otherwise return None.
    
    In single-user mode, always returns the default user ID.
    Useful for endpoints that work both authenticated and unauthenticated.
    """
    settings = get_settings()
    
    if not authorization:
        if settings.single_user_mode:
            return settings.default_user_id
        return None
    
    try:
        return await get_user_id_from_token(authorization)
    except HTTPException:
        if settings.single_user_mode:
            return settings.default_user_id
        return None

