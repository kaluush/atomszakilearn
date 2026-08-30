import json
import logging
from typing import List, Optional

from datetime import datetime, date

from fastapi import APIRouter, Body, Depends, HTTPException, Query
from pydantic import BaseModel
from sqlalchemy.ext.asyncio import AsyncSession

from core.database import get_db
from services.mastery_records import Mastery_recordsService
from dependencies.auth import get_current_user
from schemas.auth import UserResponse

# Set up logging
logger = logging.getLogger(__name__)

router = APIRouter(prefix="/api/v1/entities/mastery_records", tags=["mastery_records"])


# ---------- Pydantic Schemas ----------
class Mastery_recordsData(BaseModel):
    """Entity data schema (for create/update)"""
    student_id: int
    subject: str = None
    topic: str
    status: str = None
    correct_count: int = None
    attempt_count: int = None
    best_streak: int = None
    mastered_via_self_practice: bool = None
    counts_toward_official: bool = None
    last_concept_missed: str = None


class Mastery_recordsUpdateData(BaseModel):
    """Update entity data (partial updates allowed)"""
    student_id: Optional[int] = None
    subject: Optional[str] = None
    topic: Optional[str] = None
    status: Optional[str] = None
    correct_count: Optional[int] = None
    attempt_count: Optional[int] = None
    best_streak: Optional[int] = None
    mastered_via_self_practice: Optional[bool] = None
    counts_toward_official: Optional[bool] = None
    last_concept_missed: Optional[str] = None


class Mastery_recordsResponse(BaseModel):
    """Entity response schema"""
    id: int
    user_id: str
    student_id: int
    subject: Optional[str] = None
    topic: str
    status: Optional[str] = None
    correct_count: Optional[int] = None
    attempt_count: Optional[int] = None
    best_streak: Optional[int] = None
    mastered_via_self_practice: Optional[bool] = None
    counts_toward_official: Optional[bool] = None
    last_concept_missed: Optional[str] = None
    created_at: Optional[datetime] = None
    updated_at: Optional[datetime] = None

    class Config:
        from_attributes = True


class Mastery_recordsListResponse(BaseModel):
    """List response schema"""
    items: List[Mastery_recordsResponse]
    total: int
    skip: int
    limit: int


class Mastery_recordsBatchCreateRequest(BaseModel):
    """Batch create request"""
    items: List[Mastery_recordsData]


class Mastery_recordsBatchUpdateItem(BaseModel):
    """Batch update item"""
    id: int
    updates: Mastery_recordsUpdateData


class Mastery_recordsBatchUpdateRequest(BaseModel):
    """Batch update request"""
    items: List[Mastery_recordsBatchUpdateItem]


class Mastery_recordsBatchDeleteRequest(BaseModel):
    """Batch delete request"""
    ids: List[int]


# ---------- Routes ----------
@router.get("", response_model=Mastery_recordsListResponse)
async def query_mastery_recordss(
    query: str = Query(None, description='Query conditions as JSON, e.g. {"id":2} or {"id":{"$gte":2}}'),
    sort: str = Query(None, description="Sort field (prefix with '-' for descending)"),
    skip: int = Query(0, ge=0, description="Number of records to skip"),
    limit: int = Query(20, ge=1, le=2000, description="Max number of records to return"),
    fields: str = Query(None, description="Comma-separated list of fields to return"),
    current_user: UserResponse = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Query mastery_recordss with filtering, sorting, and pagination (user can only see their own records)"""
    logger.debug(f"Querying mastery_recordss: query={query}, sort={sort}, skip={skip}, limit={limit}, fields={fields}")
    
    service = Mastery_recordsService(db)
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
        logger.debug(f"Found {result['total']} mastery_recordss")
        return result
    except HTTPException:
        raise
    except ValueError as e:
        logger.warning(f"Invalid mastery_records query: {str(e)}")
        raise HTTPException(status_code=400, detail=str(e))
    except Exception as e:
        logger.error(f"Error querying mastery_recordss: {str(e)}", exc_info=True)
        raise HTTPException(status_code=500, detail=f"Internal server error: {str(e)}")


@router.get("/all", response_model=Mastery_recordsListResponse)
async def query_mastery_recordss_all(
    query: str = Query(None, description='Query conditions as JSON, e.g. {"id":2} or {"id":{"$gte":2}}'),
    sort: str = Query(None, description="Sort field (prefix with '-' for descending)"),
    skip: int = Query(0, ge=0, description="Number of records to skip"),
    limit: int = Query(20, ge=1, le=2000, description="Max number of records to return"),
    fields: str = Query(None, description="Comma-separated list of fields to return"),
    db: AsyncSession = Depends(get_db),
):
    # Query mastery_recordss with filtering, sorting, and pagination without user limitation
    logger.debug(f"Querying mastery_recordss: query={query}, sort={sort}, skip={skip}, limit={limit}, fields={fields}")

    service = Mastery_recordsService(db)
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
        logger.debug(f"Found {result['total']} mastery_recordss")
        return result
    except HTTPException:
        raise
    except ValueError as e:
        logger.warning(f"Invalid mastery_records query: {str(e)}")
        raise HTTPException(status_code=400, detail=str(e))
    except Exception as e:
        logger.error(f"Error querying mastery_recordss: {str(e)}", exc_info=True)
        raise HTTPException(status_code=500, detail=f"Internal server error: {str(e)}")


@router.get("/{id}", response_model=Mastery_recordsResponse)
async def get_mastery_records(
    id: int,
    fields: str = Query(None, description="Comma-separated list of fields to return"),
    current_user: UserResponse = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Get a single mastery_records by ID (user can only see their own records)"""
    logger.debug(f"Fetching mastery_records with id: {id}, fields={fields}")
    
    service = Mastery_recordsService(db)
    try:
        result = await service.get_by_id(id, user_id=str(current_user.id))
        if not result:
            logger.warning(f"Mastery_records with id {id} not found")
            raise HTTPException(status_code=404, detail="Mastery_records not found")
        
        return result
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Error fetching mastery_records {id}: {str(e)}", exc_info=True)
        raise HTTPException(status_code=500, detail=f"Internal server error: {str(e)}")


@router.post("", response_model=Mastery_recordsResponse, status_code=201)
async def create_mastery_records(
    data: Mastery_recordsData,
    current_user: UserResponse = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Create a new mastery_records"""
    logger.debug(f"Creating new mastery_records with data: {data}")
    
    service = Mastery_recordsService(db)
    try:
        result = await service.create(data.model_dump(), user_id=str(current_user.id))
        if not result:
            raise HTTPException(status_code=400, detail="Failed to create mastery_records")
        
        logger.info(f"Mastery_records created successfully with id: {result.id}")
        return result
    except ValueError as e:
        logger.error(f"Validation error creating mastery_records: {str(e)}")
        raise HTTPException(status_code=400, detail=str(e))
    except Exception as e:
        logger.error(f"Error creating mastery_records: {str(e)}", exc_info=True)
        raise HTTPException(status_code=500, detail=f"Internal server error: {str(e)}")


@router.post("/batch", response_model=List[Mastery_recordsResponse], status_code=201)
async def create_mastery_recordss_batch(
    request: Mastery_recordsBatchCreateRequest,
    current_user: UserResponse = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Create multiple mastery_recordss in a single request"""
    logger.debug(f"Batch creating {len(request.items)} mastery_recordss")
    
    service = Mastery_recordsService(db)
    results = []
    
    try:
        for item_data in request.items:
            result = await service.create(item_data.model_dump(), user_id=str(current_user.id))
            if result:
                results.append(result)
        
        logger.info(f"Batch created {len(results)} mastery_recordss successfully")
        return results
    except Exception as e:
        await db.rollback()
        logger.error(f"Error in batch create: {str(e)}", exc_info=True)
        raise HTTPException(status_code=500, detail=f"Batch create failed: {str(e)}")


@router.put("/batch", response_model=List[Mastery_recordsResponse])
async def update_mastery_recordss_batch(
    request: Mastery_recordsBatchUpdateRequest,
    current_user: UserResponse = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Update multiple mastery_recordss in a single request (requires ownership)"""
    logger.debug(f"Batch updating {len(request.items)} mastery_recordss")
    
    service = Mastery_recordsService(db)
    results = []
    
    try:
        for item in request.items:
            # Only include non-None values for partial updates
            update_dict = {k: v for k, v in item.updates.model_dump().items() if v is not None}
            result = await service.update(item.id, update_dict, user_id=str(current_user.id))
            if result:
                results.append(result)
        
        logger.info(f"Batch updated {len(results)} mastery_recordss successfully")
        return results
    except Exception as e:
        await db.rollback()
        logger.error(f"Error in batch update: {str(e)}", exc_info=True)
        raise HTTPException(status_code=500, detail=f"Batch update failed: {str(e)}")


@router.put("/{id}", response_model=Mastery_recordsResponse)
async def update_mastery_records(
    id: int,
    data: Mastery_recordsUpdateData,
    current_user: UserResponse = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Update an existing mastery_records (requires ownership)"""
    logger.debug(f"Updating mastery_records {id} with data: {data}")

    service = Mastery_recordsService(db)
    try:
        # Only include non-None values for partial updates
        update_dict = {k: v for k, v in data.model_dump().items() if v is not None}
        result = await service.update(id, update_dict, user_id=str(current_user.id))
        if not result:
            logger.warning(f"Mastery_records with id {id} not found for update")
            raise HTTPException(status_code=404, detail="Mastery_records not found")
        
        logger.info(f"Mastery_records {id} updated successfully")
        return result
    except HTTPException:
        raise
    except ValueError as e:
        logger.error(f"Validation error updating mastery_records {id}: {str(e)}")
        raise HTTPException(status_code=400, detail=str(e))
    except Exception as e:
        logger.error(f"Error updating mastery_records {id}: {str(e)}", exc_info=True)
        raise HTTPException(status_code=500, detail=f"Internal server error: {str(e)}")


@router.delete("/batch")
async def delete_mastery_recordss_batch(
    request: Mastery_recordsBatchDeleteRequest,
    current_user: UserResponse = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Delete multiple mastery_recordss by their IDs (requires ownership)"""
    logger.debug(f"Batch deleting {len(request.ids)} mastery_recordss")
    
    service = Mastery_recordsService(db)
    deleted_count = 0
    
    try:
        for item_id in request.ids:
            success = await service.delete(item_id, user_id=str(current_user.id))
            if success:
                deleted_count += 1
        
        logger.info(f"Batch deleted {deleted_count} mastery_recordss successfully")
        return {"message": f"Successfully deleted {deleted_count} mastery_recordss", "deleted_count": deleted_count}
    except Exception as e:
        await db.rollback()
        logger.error(f"Error in batch delete: {str(e)}", exc_info=True)
        raise HTTPException(status_code=500, detail=f"Batch delete failed: {str(e)}")


@router.delete("/{id}")
async def delete_mastery_records(
    id: int,
    current_user: UserResponse = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Delete a single mastery_records by ID (requires ownership)"""
    logger.debug(f"Deleting mastery_records with id: {id}")
    
    service = Mastery_recordsService(db)
    try:
        success = await service.delete(id, user_id=str(current_user.id))
        if not success:
            logger.warning(f"Mastery_records with id {id} not found for deletion")
            raise HTTPException(status_code=404, detail="Mastery_records not found")
        
        logger.info(f"Mastery_records {id} deleted successfully")
        return {"message": "Mastery_records deleted successfully", "id": id}
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Error deleting mastery_records {id}: {str(e)}", exc_info=True)
        raise HTTPException(status_code=500, detail=f"Internal server error: {str(e)}")