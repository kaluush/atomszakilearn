"""Server-side role checks built on the account_profiles directory.

The frontend hides buttons by role, but that is not security. These
dependencies enforce the same rules on the API itself.
"""

from typing import Optional

from fastapi import Depends, HTTPException, status
from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from core.database import get_db
from dependencies.auth import get_current_user
from models.account_profiles import Account_profiles
from schemas.auth import UserResponse

PROTECTED_FIELDS = ("role", "teacher_verified", "account_status", "linked_student_id", "status_reason")


async def profile_for(user: UserResponse, db: AsyncSession) -> Optional[Account_profiles]:
    """Return the directory row whose email matches the signed-in user."""
    if not user.email:
        return None
    result = await db.execute(
        select(Account_profiles)
        .where(func.lower(Account_profiles.email) == user.email.lower())
        .order_by(Account_profiles.id)
        .limit(1)
    )
    return result.scalars().first()


async def is_admin(user: UserResponse, db: AsyncSession) -> bool:
    if user.role == "admin":
        return True
    profile = await profile_for(user, db)
    return bool(profile and profile.role == "admin" and (profile.account_status or "active") == "active")


async def require_admin(
    current_user: UserResponse = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> UserResponse:
    if not await is_admin(current_user, db):
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Administrator access required")
    return current_user


async def require_staff(
    current_user: UserResponse = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> UserResponse:
    """Admins and teachers only."""
    if await is_admin(current_user, db):
        return current_user
    profile = await profile_for(current_user, db)
    if profile and profile.role == "teacher" and (profile.account_status or "active") == "active":
        return current_user
    raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Teacher or administrator access required")
