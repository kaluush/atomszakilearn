import json
import logging
from typing import List, Optional

from datetime import datetime, date

from fastapi import APIRouter, Body, Depends, HTTPException, Query
from pydantic import BaseModel
from sqlalchemy.ext.asyncio import AsyncSession

from core.database import get_db
from dependencies.auth import get_current_user
from dependencies.permissions import PROTECTED_FIELDS, is_admin, require_admin
from schemas.auth import UserResponse
from services.account_profiles import Account_profilesService

# Set up logging
logger = logging.getLogger(__name__)

router = APIRouter(prefix="/api/v1/entities/account_profiles", tags=["account_profiles"])


# ---------- Pydantic Schemas ----------
class Account_profilesData(BaseModel):
    """Entity data schema (for create/update)"""
    display_name: str
    email: str = None
    role: str
    account_status: str = None
    teacher_verified: bool = None
    interface_language: str = None
    acquisition_channel: str = None
    campaign: str = None
    region: str = None
    signup_day: str = None
    last_active_day: str = None
    linked_student_id: int = None
    status_reason: str = None


class Account_profilesUpdateData(BaseModel):
    """Update entity data (partial updates allowed)"""
    display_name: Optional[str] = None
    email: Optional[str] = None
    role: Optional[str] = None
    account_status: Optional[str] = None
    teacher_verified: Optional[bool] = None
    interface_language: Optional[str] = None
    acquisition_channel: Optional[str] = None
    campaign: Optional[str] = None
    region: Optional[str] = None
    signup_day: Optional[str] = None
    last_active_day: Optional[str] = None
    linked_student_id: Optional[int] = None
    status_reason: Optional[str] = None


class Account_profilesResponse(BaseModel):
    """Entity response schema"""
    id: int
    display_name: str
    email: Optional[str] = None
    role: str
    account_status: Optional[str] = None
    teacher_verified: Optional[bool] = None
    interface_language: Optional[str] = None
    acquisition_channel: Optional[str] = None
    campaign: Optional[str] = None
    region: Optional[str] = None
    signup_day: Optional[str] = None
    last_active_day: Optional[str] = None
    linked_student_id: Optional[int] = None
    status_reason: Optional[str] = None
    created_at: Optional[datetime] = None
    updated_at: Optional[datetime] = None

    class Config:
        from_attributes = True


class Account_profilesListResponse(BaseModel):
    """List response schema"""
    items: List[Account_profilesResponse]
    total: int
    skip: int
    limit: int


class Account_profilesBatchCreateRequest(BaseModel):
    """Batch create request"""
    items: List[Account_profilesData]


class Account_profilesBatchUpdateItem(BaseModel):
    """Batch update item"""
    id: int
    updates: Account_profilesUpdateData


class Account_profilesBatchUpdateRequest(BaseModel):
    """Batch update request"""
    items: List[Account_profilesBatchUpdateItem]


class Account_profilesBatchDeleteRequest(BaseModel):
    """Batch delete request"""
    ids: List[int]


# ---------- Routes ----------
@router.get("", response_model=Account_profilesListResponse)
async def query_account_profiless(
    query: str = Query(None, description='Query conditions as JSON, e.g. {"id":2} or {"id":{"$gte":2}}'),
    sort: str = Query(None, description="Sort field (prefix with '-' for descending)"),
    skip: int = Query(0, ge=0, description="Number of records to skip"),
    limit: int = Query(20, ge=1, le=2000, description="Max number of records to return"),
    fields: str = Query(None, description="Comma-separated list of fields to return"),
    current_user: UserResponse = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Query account_profiless with filtering, sorting, and pagination"""
    logger.debug(f"Querying account_profiless: query={query}, sort={sort}, skip={skip}, limit={limit}, fields={fields}")
    
    service = Account_profilesService(db)
    try:
        # Parse query JSON if provided
        query_dict = None
        if query:
            try:
                query_dict = json.loads(query)
            except json.JSONDecodeError:
                raise HTTPException(status_code=400, detail="Invalid query JSON format")
        
        if not await is_admin(current_user, db):
            query_dict = dict(query_dict or {})
            query_dict["email"] = current_user.email or "__none__"
        result = await service.get_list(
            skip=skip, 
            limit=limit,
            query_dict=query_dict,
            sort=sort,
        )
        logger.debug(f"Found {result['total']} account_profiless")
        return result
    except HTTPException:
        raise
    except ValueError as e:
        logger.warning(f"Invalid account_profiles query: {str(e)}")
        raise HTTPException(status_code=400, detail=str(e))
    except Exception as e:
        logger.error(f"Error querying account_profiless: {str(e)}", exc_info=True)
        raise HTTPException(status_code=500, detail=f"Internal server error: {str(e)}")


@router.get("/all", response_model=Account_profilesListResponse)
async def query_account_profiless_all(
    query: str = Query(None, description='Query conditions as JSON, e.g. {"id":2} or {"id":{"$gte":2}}'),
    sort: str = Query(None, description="Sort field (prefix with '-' for descending)"),
    skip: int = Query(0, ge=0, description="Number of records to skip"),
    limit: int = Query(20, ge=1, le=2000, description="Max number of records to return"),
    fields: str = Query(None, description="Comma-separated list of fields to return"),
    current_user: UserResponse = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    # Query account_profiless with filtering, sorting, and pagination without user limitation
    logger.debug(f"Querying account_profiless: query={query}, sort={sort}, skip={skip}, limit={limit}, fields={fields}")

    service = Account_profilesService(db)
    try:
        # Parse query JSON if provided
        query_dict = None
        if query:
            try:
                query_dict = json.loads(query)
            except json.JSONDecodeError:
                raise HTTPException(status_code=400, detail="Invalid query JSON format")

        if not await is_admin(current_user, db):
            query_dict = dict(query_dict or {})
            query_dict["email"] = current_user.email or "__none__"
        result = await service.get_list(
            skip=skip,
            limit=limit,
            query_dict=query_dict,
            sort=sort
        )
        logger.debug(f"Found {result['total']} account_profiless")
        return result
    except HTTPException:
        raise
    except ValueError as e:
        logger.warning(f"Invalid account_profiles query: {str(e)}")
        raise HTTPException(status_code=400, detail=str(e))
    except Exception as e:
        logger.error(f"Error querying account_profiless: {str(e)}", exc_info=True)
        raise HTTPException(status_code=500, detail=f"Internal server error: {str(e)}")


@router.get("/{id}", response_model=Account_profilesResponse)
async def get_account_profiles(
    id: int,
    fields: str = Query(None, description="Comma-separated list of fields to return"),
    current_user: UserResponse = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Get a single account_profiles by ID"""
    logger.debug(f"Fetching account_profiles with id: {id}, fields={fields}")
    
    service = Account_profilesService(db)
    try:
        result = await service.get_by_id(id)
        if not result:
            logger.warning(f"Account_profiles with id {id} not found")
            raise HTTPException(status_code=404, detail="Account_profiles not found")
        if not await is_admin(current_user, db) and (result.email or "").lower() != (current_user.email or "").lower():
            raise HTTPException(status_code=404, detail="Account_profiles not found")
        return result
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Error fetching account_profiles {id}: {str(e)}", exc_info=True)
        raise HTTPException(status_code=500, detail=f"Internal server error: {str(e)}")


@router.post("", response_model=Account_profilesResponse, status_code=201)
async def create_account_profiles(
    data: Account_profilesData,
    current_user: UserResponse = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Create a new account_profiles"""
    logger.debug(f"Creating new account_profiles with data: {data}")
    
    service = Account_profilesService(db)
    try:
        payload = data.model_dump()
        if not await is_admin(current_user, db):
            if (payload.get("email") or "").lower() != (current_user.email or "").lower() or not current_user.email:
                raise HTTPException(status_code=403, detail="You can only create your own profile")
            if payload.get("role") != "self":
                raise HTTPException(status_code=403, detail="Only adult self-learner accounts can self-register")
            existing = await service.get_list(skip=0, limit=1, query_dict={"email": current_user.email})
            if existing["total"]:
                raise HTTPException(status_code=409, detail="A profile already exists for this account")
            payload.update(teacher_verified=False, account_status="active", linked_student_id=None, status_reason=None)
        result = await service.create(payload)
        if not result:
            raise HTTPException(status_code=400, detail="Failed to create account_profiles")
        
        logger.info(f"Account_profiles created successfully with id: {result.id}")
        return result
    except HTTPException:
        raise
    except ValueError as e:
        logger.error(f"Validation error creating account_profiles: {str(e)}")
        raise HTTPException(status_code=400, detail=str(e))
    except Exception as e:
        logger.error(f"Error creating account_profiles: {str(e)}", exc_info=True)
        raise HTTPException(status_code=500, detail=f"Internal server error: {str(e)}")


@router.post("/batch", response_model=List[Account_profilesResponse], status_code=201)
async def create_account_profiless_batch(
    request: Account_profilesBatchCreateRequest,
    current_user: UserResponse = Depends(require_admin),
    db: AsyncSession = Depends(get_db),
):
    """Create multiple account_profiless in a single request"""
    logger.debug(f"Batch creating {len(request.items)} account_profiless")
    
    service = Account_profilesService(db)
    results = []
    
    try:
        for item_data in request.items:
            result = await service.create(item_data.model_dump())
            if result:
                results.append(result)
        
        logger.info(f"Batch created {len(results)} account_profiless successfully")
        return results
    except Exception as e:
        await db.rollback()
        logger.error(f"Error in batch create: {str(e)}", exc_info=True)
        raise HTTPException(status_code=500, detail=f"Batch create failed: {str(e)}")


@router.put("/batch", response_model=List[Account_profilesResponse])
async def update_account_profiless_batch(
    request: Account_profilesBatchUpdateRequest,
    current_user: UserResponse = Depends(require_admin),
    db: AsyncSession = Depends(get_db),
):
    """Update multiple account_profiless in a single request"""
    logger.debug(f"Batch updating {len(request.items)} account_profiless")
    
    service = Account_profilesService(db)
    results = []
    
    try:
        for item in request.items:
            # Only include non-None values for partial updates
            update_dict = {k: v for k, v in item.updates.model_dump().items() if v is not None}
            result = await service.update(item.id, update_dict)
            if result:
                results.append(result)
        
        logger.info(f"Batch updated {len(results)} account_profiless successfully")
        return results
    except Exception as e:
        await db.rollback()
        logger.error(f"Error in batch update: {str(e)}", exc_info=True)
        raise HTTPException(status_code=500, detail=f"Batch update failed: {str(e)}")


@router.put("/{id}", response_model=Account_profilesResponse)
async def update_account_profiles(
    id: int,
    data: Account_profilesUpdateData,
    current_user: UserResponse = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Update an existing account_profiles"""
    logger.debug(f"Updating account_profiles {id} with data: {data}")

    service = Account_profilesService(db)
    try:
        # Only include non-None values for partial updates
        update_dict = {k: v for k, v in data.model_dump().items() if v is not None}
        if not await is_admin(current_user, db):
            target = await service.get_by_id(id)
            if not target or (target.email or "").lower() != (current_user.email or "").lower():
                raise HTTPException(status_code=404, detail="Account_profiles not found")
            for field in PROTECTED_FIELDS + ("email",):
                if field in update_dict and update_dict[field] != getattr(target, field):
                    raise HTTPException(status_code=403, detail=f"You cannot change {field}")
        result = await service.update(id, update_dict)
        if not result:
            logger.warning(f"Account_profiles with id {id} not found for update")
            raise HTTPException(status_code=404, detail="Account_profiles not found")
        
        logger.info(f"Account_profiles {id} updated successfully")
        return result
    except HTTPException:
        raise
    except ValueError as e:
        logger.error(f"Validation error updating account_profiles {id}: {str(e)}")
        raise HTTPException(status_code=400, detail=str(e))
    except Exception as e:
        logger.error(f"Error updating account_profiles {id}: {str(e)}", exc_info=True)
        raise HTTPException(status_code=500, detail=f"Internal server error: {str(e)}")


@router.delete("/batch")
async def delete_account_profiless_batch(
    request: Account_profilesBatchDeleteRequest,
    current_user: UserResponse = Depends(require_admin),
    db: AsyncSession = Depends(get_db),
):
    """Delete multiple account_profiless by their IDs"""
    logger.debug(f"Batch deleting {len(request.ids)} account_profiless")
    
    service = Account_profilesService(db)
    deleted_count = 0
    
    try:
        for item_id in request.ids:
            success = await service.delete(item_id)
            if success:
                deleted_count += 1
        
        logger.info(f"Batch deleted {deleted_count} account_profiless successfully")
        return {"message": f"Successfully deleted {deleted_count} account_profiless", "deleted_count": deleted_count}
    except Exception as e:
        await db.rollback()
        logger.error(f"Error in batch delete: {str(e)}", exc_info=True)
        raise HTTPException(status_code=500, detail=f"Batch delete failed: {str(e)}")


@router.delete("/{id}")
async def delete_account_profiles(
    id: int,
    current_user: UserResponse = Depends(require_admin),
    db: AsyncSession = Depends(get_db),
):
    """Delete a single account_profiles by ID"""
    logger.debug(f"Deleting account_profiles with id: {id}")
    
    service = Account_profilesService(db)
    try:
        success = await service.delete(id)
        if not success:
            logger.warning(f"Account_profiles with id {id} not found for deletion")
            raise HTTPException(status_code=404, detail="Account_profiles not found")
        
        logger.info(f"Account_profiles {id} deleted successfully")
        return {"message": "Account_profiles deleted successfully", "id": id}
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Error deleting account_profiles {id}: {str(e)}", exc_info=True)
        raise HTTPException(status_code=500, detail=f"Internal server error: {str(e)}")