import json
import logging
from typing import List, Optional

from datetime import datetime, date

from fastapi import APIRouter, Body, Depends, HTTPException, Query
from pydantic import BaseModel
from sqlalchemy.ext.asyncio import AsyncSession

from core.database import get_db
from services.incentives import IncentivesService
from dependencies.auth import get_current_user
from schemas.auth import UserResponse

# Set up logging
logger = logging.getLogger(__name__)

router = APIRouter(prefix="/api/v1/entities/incentives", tags=["incentives"])


# ---------- Pydantic Schemas ----------
class IncentivesData(BaseModel):
    """Entity data schema (for create/update)"""
    student_id: int = None
    owner_role: str = None
    kind: str = None
    goal: str
    incentive: str
    effort_based: bool = None
    active: bool = None


class IncentivesUpdateData(BaseModel):
    """Update entity data (partial updates allowed)"""
    student_id: Optional[int] = None
    owner_role: Optional[str] = None
    kind: Optional[str] = None
    goal: Optional[str] = None
    incentive: Optional[str] = None
    effort_based: Optional[bool] = None
    active: Optional[bool] = None


class IncentivesResponse(BaseModel):
    """Entity response schema"""
    id: int
    user_id: str
    student_id: Optional[int] = None
    owner_role: Optional[str] = None
    kind: Optional[str] = None
    goal: str
    incentive: str
    effort_based: Optional[bool] = None
    active: Optional[bool] = None
    created_at: Optional[datetime] = None
    updated_at: Optional[datetime] = None

    class Config:
        from_attributes = True


class IncentivesListResponse(BaseModel):
    """List response schema"""
    items: List[IncentivesResponse]
    total: int
    skip: int
    limit: int


class IncentivesBatchCreateRequest(BaseModel):
    """Batch create request"""
    items: List[IncentivesData]


class IncentivesBatchUpdateItem(BaseModel):
    """Batch update item"""
    id: int
    updates: IncentivesUpdateData


class IncentivesBatchUpdateRequest(BaseModel):
    """Batch update request"""
    items: List[IncentivesBatchUpdateItem]


class IncentivesBatchDeleteRequest(BaseModel):
    """Batch delete request"""
    ids: List[int]


# ---------- Routes ----------
@router.get("", response_model=IncentivesListResponse)
async def query_incentivess(
    query: str = Query(None, description='Query conditions as JSON, e.g. {"id":2} or {"id":{"$gte":2}}'),
    sort: str = Query(None, description="Sort field (prefix with '-' for descending)"),
    skip: int = Query(0, ge=0, description="Number of records to skip"),
    limit: int = Query(20, ge=1, le=2000, description="Max number of records to return"),
    fields: str = Query(None, description="Comma-separated list of fields to return"),
    current_user: UserResponse = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Query incentivess with filtering, sorting, and pagination (user can only see their own records)"""
    logger.debug(f"Querying incentivess: query={query}, sort={sort}, skip={skip}, limit={limit}, fields={fields}")
    
    service = IncentivesService(db)
    try:
        # Parse query JSON if provided
        query_dict = None
        if query:
            try:
                query_dict = json.loads(query)
            except json.JSONDecodeError:
                raise HTTPException(status_code=400, detail="Invalid query JSON format")
        
        result = await service.get_list(
            skip=skip, 
            limit=limit,
            query_dict=query_dict,
            sort=sort,
            user_id=str(current_user.id),
        )
        logger.debug(f"Found {result['total']} incentivess")
        return result
    except HTTPException:
        raise
    except ValueError as e:
        logger.warning(f"Invalid incentives query: {str(e)}")
        raise HTTPException(status_code=400, detail=str(e))
    except Exception as e:
        logger.error(f"Error querying incentivess: {str(e)}", exc_info=True)
        raise HTTPException(status_code=500, detail=f"Internal server error: {str(e)}")


@router.get("/all", response_model=IncentivesListResponse)
async def query_incentivess_all(
    query: str = Query(None, description='Query conditions as JSON, e.g. {"id":2} or {"id":{"$gte":2}}'),
    sort: str = Query(None, description="Sort field (prefix with '-' for descending)"),
    skip: int = Query(0, ge=0, description="Number of records to skip"),
    limit: int = Query(20, ge=1, le=2000, description="Max number of records to return"),
    fields: str = Query(None, description="Comma-separated list of fields to return"),
    db: AsyncSession = Depends(get_db),
):
    # Query incentivess with filtering, sorting, and pagination without user limitation
    logger.debug(f"Querying incentivess: query={query}, sort={sort}, skip={skip}, limit={limit}, fields={fields}")

    service = IncentivesService(db)
    try:
        # Parse query JSON if provided
        query_dict = None
        if query:
            try:
                query_dict = json.loads(query)
            except json.JSONDecodeError:
                raise HTTPException(status_code=400, detail="Invalid query JSON format")

        result = await service.get_list(
            skip=skip,
            limit=limit,
            query_dict=query_dict,
            sort=sort
        )
        logger.debug(f"Found {result['total']} incentivess")
        return result
    except HTTPException:
        raise
    except ValueError as e:
        logger.warning(f"Invalid incentives query: {str(e)}")
        raise HTTPException(status_code=400, detail=str(e))
    except Exception as e:
        logger.error(f"Error querying incentivess: {str(e)}", exc_info=True)
        raise HTTPException(status_code=500, detail=f"Internal server error: {str(e)}")


@router.get("/{id}", response_model=IncentivesResponse)
async def get_incentives(
    id: int,
    fields: str = Query(None, description="Comma-separated list of fields to return"),
    current_user: UserResponse = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Get a single incentives by ID (user can only see their own records)"""
    logger.debug(f"Fetching incentives with id: {id}, fields={fields}")
    
    service = IncentivesService(db)
    try:
        result = await service.get_by_id(id, user_id=str(current_user.id))
        if not result:
            logger.warning(f"Incentives with id {id} not found")
            raise HTTPException(status_code=404, detail="Incentives not found")
        
        return result
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Error fetching incentives {id}: {str(e)}", exc_info=True)
        raise HTTPException(status_code=500, detail=f"Internal server error: {str(e)}")


@router.post("", response_model=IncentivesResponse, status_code=201)
async def create_incentives(
    data: IncentivesData,
    current_user: UserResponse = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Create a new incentives"""
    logger.debug(f"Creating new incentives with data: {data}")
    
    service = IncentivesService(db)
    try:
        result = await service.create(data.model_dump(), user_id=str(current_user.id))
        if not result:
            raise HTTPException(status_code=400, detail="Failed to create incentives")
        
        logger.info(f"Incentives created successfully with id: {result.id}")
        return result
    except ValueError as e:
        logger.error(f"Validation error creating incentives: {str(e)}")
        raise HTTPException(status_code=400, detail=str(e))
    except Exception as e:
        logger.error(f"Error creating incentives: {str(e)}", exc_info=True)
        raise HTTPException(status_code=500, detail=f"Internal server error: {str(e)}")


@router.post("/batch", response_model=List[IncentivesResponse], status_code=201)
async def create_incentivess_batch(
    request: IncentivesBatchCreateRequest,
    current_user: UserResponse = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Create multiple incentivess in a single request"""
    logger.debug(f"Batch creating {len(request.items)} incentivess")
    
    service = IncentivesService(db)
    results = []
    
    try:
        for item_data in request.items:
            result = await service.create(item_data.model_dump(), user_id=str(current_user.id))
            if result:
                results.append(result)
        
        logger.info(f"Batch created {len(results)} incentivess successfully")
        return results
    except Exception as e:
        await db.rollback()
        logger.error(f"Error in batch create: {str(e)}", exc_info=True)
        raise HTTPException(status_code=500, detail=f"Batch create failed: {str(e)}")


@router.put("/batch", response_model=List[IncentivesResponse])
async def update_incentivess_batch(
    request: IncentivesBatchUpdateRequest,
    current_user: UserResponse = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Update multiple incentivess in a single request (requires ownership)"""
    logger.debug(f"Batch updating {len(request.items)} incentivess")
    
    service = IncentivesService(db)
    results = []
    
    try:
        for item in request.items:
            # Only include non-None values for partial updates
            update_dict = {k: v for k, v in item.updates.model_dump().items() if v is not None}
            result = await service.update(item.id, update_dict, user_id=str(current_user.id))
            if result:
                results.append(result)
        
        logger.info(f"Batch updated {len(results)} incentivess successfully")
        return results
    except Exception as e:
        await db.rollback()
        logger.error(f"Error in batch update: {str(e)}", exc_info=True)
        raise HTTPException(status_code=500, detail=f"Batch update failed: {str(e)}")


@router.put("/{id}", response_model=IncentivesResponse)
async def update_incentives(
    id: int,
    data: IncentivesUpdateData,
    current_user: UserResponse = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Update an existing incentives (requires ownership)"""
    logger.debug(f"Updating incentives {id} with data: {data}")

    service = IncentivesService(db)
    try:
        # Only include non-None values for partial updates
        update_dict = {k: v for k, v in data.model_dump().items() if v is not None}
        result = await service.update(id, update_dict, user_id=str(current_user.id))
        if not result:
            logger.warning(f"Incentives with id {id} not found for update")
            raise HTTPException(status_code=404, detail="Incentives not found")
        
        logger.info(f"Incentives {id} updated successfully")
        return result
    except HTTPException:
        raise
    except ValueError as e:
        logger.error(f"Validation error updating incentives {id}: {str(e)}")
        raise HTTPException(status_code=400, detail=str(e))
    except Exception as e:
        logger.error(f"Error updating incentives {id}: {str(e)}", exc_info=True)
        raise HTTPException(status_code=500, detail=f"Internal server error: {str(e)}")


@router.delete("/batch")
async def delete_incentivess_batch(
    request: IncentivesBatchDeleteRequest,
    current_user: UserResponse = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Delete multiple incentivess by their IDs (requires ownership)"""
    logger.debug(f"Batch deleting {len(request.ids)} incentivess")
    
    service = IncentivesService(db)
    deleted_count = 0
    
    try:
        for item_id in request.ids:
            success = await service.delete(item_id, user_id=str(current_user.id))
            if success:
                deleted_count += 1
        
        logger.info(f"Batch deleted {deleted_count} incentivess successfully")
        return {"message": f"Successfully deleted {deleted_count} incentivess", "deleted_count": deleted_count}
    except Exception as e:
        await db.rollback()
        logger.error(f"Error in batch delete: {str(e)}", exc_info=True)
        raise HTTPException(status_code=500, detail=f"Batch delete failed: {str(e)}")


@router.delete("/{id}")
async def delete_incentives(
    id: int,
    current_user: UserResponse = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Delete a single incentives by ID (requires ownership)"""
    logger.debug(f"Deleting incentives with id: {id}")
    
    service = IncentivesService(db)
    try:
        success = await service.delete(id, user_id=str(current_user.id))
        if not success:
            logger.warning(f"Incentives with id {id} not found for deletion")
            raise HTTPException(status_code=404, detail="Incentives not found")
        
        logger.info(f"Incentives {id} deleted successfully")
        return {"message": "Incentives deleted successfully", "id": id}
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Error deleting incentives {id}: {str(e)}", exc_info=True)
        raise HTTPException(status_code=500, detail=f"Internal server error: {str(e)}")