from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import BaseModel
from utils.auth import get_user_id_from_token

router = APIRouter()


class VerifyResponse(BaseModel):
    """Response for token verification."""
    user_id: str
    valid: bool


@router.post("/verify", response_model=VerifyResponse)
async def verify_token(
    user_id: str = Depends(get_user_id_from_token),
) -> VerifyResponse:
    """
    Verify that the provided JWT token is valid.
    Returns the user ID if valid.
    """
    return VerifyResponse(user_id=user_id, valid=True)

