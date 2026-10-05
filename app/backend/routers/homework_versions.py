import json
import logging
from typing import List, Optional

from datetime import datetime, date

from fastapi import APIRouter, Body, Depends, HTTPException, Query
from pydantic import BaseModel
from sqlalchemy.ext.asyncio import AsyncSession

from core.database import get_db
from dependencies.auth import get_current_user
from services.homework_versions import Homework_versionsService

# Set up logging
logger = logging.getLogger(__name__)

router = APIRouter(prefix="/api/v1/entities/homework_versions", tags=["homework_versions"], dependencies=[Depends(get_current_user)])


# ---------- Pydantic Schemas ----------
class Homework_versionsData(BaseModel):
    """Entity data schema (for create/update)"""
    homework_id: int
    student_id: int
    questions: str = None
    status: str = None
    answers: str = None
    score: int = None
    total: int = None
    attempt_no: int = None
    session_count: int = None
    active_minutes: int = None
    revision_count: int = None
    teacher_feedback: str = None
    entered_on_paper: bool = None
    submitted_at: str = None
    gen_error: str = None


class Homework_versionsUpdateData(BaseModel):
    """Update entity data (partial updates allowed)"""
    homework_id: Optional[int] = None
    student_id: Optional[int] = None
    questions: Optional[str] = None
    status: Optional[str] = None
    answers: Optional[str] = None
    score: Optional[int] = None
    total: Optional[int] = None
    attempt_no: Optional[int] = None
    session_count: Optional[int] = None
    active_minutes: Optional[int] = None
    revision_count: Optional[int] = None
    teacher_feedback: Optional[str] = None
    entered_on_paper: Optional[bool] = None
    submitted_at: Optional[str] = None
    gen_error: Optional[str] = None


class Homework_versionsResponse(BaseModel):
    """Entity response schema"""
    id: int
    homework_id: int
    student_id: int
    questions: Optional[str] = None
    status: Optional[str] = None
    answers: Optional[str] = None
    score: Optional[int] = None
    total: Optional[int] = None
    attempt_no: Optional[int] = None
    session_count: Optional[int] = None
    active_minutes: Optional[int] = None
    revision_count: Optional[int] = None
    teacher_feedback: Optional[str] = None
    entered_on_paper: Optional[bool] = None
    submitted_at: Optional[str] = None
    gen_error: Optional[str] = None
    created_at: Optional[datetime] = None
    updated_at: Optional[datetime] = None

    class Config:
        from_attributes = True


class Homework_versionsListResponse(BaseModel):
    """List response schema"""
    items: List[Homework_versionsResponse]
    total: int
    skip: int
    limit: int


class Homework_versionsBatchCreateRequest(BaseModel):
    """Batch create request"""
    items: List[Homework_versionsData]


class Homework_versionsBatchUpdateItem(BaseModel):
    """Batch update item"""
    id: int
    updates: Homework_versionsUpdateData


class Homework_versionsBatchUpdateRequest(BaseModel):
    """Batch update request"""
    items: List[Homework_versionsBatchUpdateItem]


class Homework_versionsBatchDeleteRequest(BaseModel):
    """Batch delete request"""
    ids: List[int]


# ---------- Routes ----------
@router.get("", response_model=Homework_versionsListResponse)
async def query_homework_versionss(
    query: str = Query(None, description='Query conditions as JSON, e.g. {"id":2} or {"id":{"$gte":2}}'),
    sort: str = Query(None, description="Sort field (prefix with '-' for descending)"),
    skip: int = Query(0, ge=0, description="Number of records to skip"),
    limit: int = Query(20, ge=1, le=2000, description="Max number of records to return"),
    fields: str = Query(None, description="Comma-separated list of fields to return"),
    db: AsyncSession = Depends(get_db),
):
    """Query homework_versionss with filtering, sorting, and pagination"""
    logger.debug(f"Querying homework_versionss: query={query}, sort={sort}, skip={skip}, limit={limit}, fields={fields}")
    
    service = Homework_versionsService(db)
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
        )
        logger.debug(f"Found {result['total']} homework_versionss")
        return result
    except HTTPException:
        raise
    except ValueError as e:
        logger.warning(f"Invalid homework_versions query: {str(e)}")
        raise HTTPException(status_code=400, detail=str(e))
    except Exception as e:
        logger.error(f"Error querying homework_versionss: {str(e)}", exc_info=True)
        raise HTTPException(status_code=500, detail=f"Internal server error: {str(e)}")


@router.get("/all", response_model=Homework_versionsListResponse)
async def query_homework_versionss_all(
    query: str = Query(None, description='Query conditions as JSON, e.g. {"id":2} or {"id":{"$gte":2}}'),
    sort: str = Query(None, description="Sort field (prefix with '-' for descending)"),
    skip: int = Query(0, ge=0, description="Number of records to skip"),
    limit: int = Query(20, ge=1, le=2000, description="Max number of records to return"),
    fields: str = Query(None, description="Comma-separated list of fields to return"),
    db: AsyncSession = Depends(get_db),
):
    # Query homework_versionss with filtering, sorting, and pagination without user limitation
    logger.debug(f"Querying homework_versionss: query={query}, sort={sort}, skip={skip}, limit={limit}, fields={fields}")

    service = Homework_versionsService(db)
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
        logger.debug(f"Found {result['total']} homework_versionss")
        return result
    except HTTPException:
        raise
    except ValueError as e:
        logger.warning(f"Invalid homework_versions query: {str(e)}")
        raise HTTPException(status_code=400, detail=str(e))
    except Exception as e:
        logger.error(f"Error querying homework_versionss: {str(e)}", exc_info=True)
        raise HTTPException(status_code=500, detail=f"Internal server error: {str(e)}")


@router.get("/{id}", response_model=Homework_versionsResponse)
async def get_homework_versions(
    id: int,
    fields: str = Query(None, description="Comma-separated list of fields to return"),
    db: AsyncSession = Depends(get_db),
):
    """Get a single homework_versions by ID"""
    logger.debug(f"Fetching homework_versions with id: {id}, fields={fields}")
    
    service = Homework_versionsService(db)
    try:
        result = await service.get_by_id(id)
        if not result:
            logger.warning(f"Homework_versions with id {id} not found")
            raise HTTPException(status_code=404, detail="Homework_versions not found")
        
        return result
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Error fetching homework_versions {id}: {str(e)}", exc_info=True)
        raise HTTPException(status_code=500, detail=f"Internal server error: {str(e)}")


@router.post("", response_model=Homework_versionsResponse, status_code=201)
async def create_homework_versions(
    data: Homework_versionsData,
    db: AsyncSession = Depends(get_db),
):
    """Create a new homework_versions"""
    logger.debug(f"Creating new homework_versions with data: {data}")
    
    service = Homework_versionsService(db)
    try:
        result = await service.create(data.model_dump())
        if not result:
            raise HTTPException(status_code=400, detail="Failed to create homework_versions")
        
        logger.info(f"Homework_versions created successfully with id: {result.id}")
        return result
    except ValueError as e:
        logger.error(f"Validation error creating homework_versions: {str(e)}")
        raise HTTPException(status_code=400, detail=str(e))
    except Exception as e:
        logger.error(f"Error creating homework_versions: {str(e)}", exc_info=True)
        raise HTTPException(status_code=500, detail=f"Internal server error: {str(e)}")


@router.post("/batch", response_model=List[Homework_versionsResponse], status_code=201)
async def create_homework_versionss_batch(
    request: Homework_versionsBatchCreateRequest,
    db: AsyncSession = Depends(get_db),
):
    """Create multiple homework_versionss in a single request"""
    logger.debug(f"Batch creating {len(request.items)} homework_versionss")
    
    service = Homework_versionsService(db)
    results = []
    
    try:
        for item_data in request.items:
            result = await service.create(item_data.model_dump())
            if result:
                results.append(result)
        
        logger.info(f"Batch created {len(results)} homework_versionss successfully")
        return results
    except Exception as e:
        await db.rollback()
        logger.error(f"Error in batch create: {str(e)}", exc_info=True)
        raise HTTPException(status_code=500, detail=f"Batch create failed: {str(e)}")


@router.put("/batch", response_model=List[Homework_versionsResponse])
async def update_homework_versionss_batch(
    request: Homework_versionsBatchUpdateRequest,
    db: AsyncSession = Depends(get_db),
):
    """Update multiple homework_versionss in a single request"""
    logger.debug(f"Batch updating {len(request.items)} homework_versionss")
    
    service = Homework_versionsService(db)
    results = []
    
    try:
        for item in request.items:
            # Only include non-None values for partial updates
            update_dict = {k: v for k, v in item.updates.model_dump().items() if v is not None}
            result = await service.update(item.id, update_dict)
            if result:
                results.append(result)
        
        logger.info(f"Batch updated {len(results)} homework_versionss successfully")
        return results
    except Exception as e:
        await db.rollback()
        logger.error(f"Error in batch update: {str(e)}", exc_info=True)
        raise HTTPException(status_code=500, detail=f"Batch update failed: {str(e)}")


@router.put("/{id}", response_model=Homework_versionsResponse)
async def update_homework_versions(
    id: int,
    data: Homework_versionsUpdateData,
    db: AsyncSession = Depends(get_db),
):
    """Update an existing homework_versions"""
    logger.debug(f"Updating homework_versions {id} with data: {data}")

    service = Homework_versionsService(db)
    try:
        # Only include non-None values for partial updates
        update_dict = {k: v for k, v in data.model_dump().items() if v is not None}
        result = await service.update(id, update_dict)
        if not result:
            logger.warning(f"Homework_versions with id {id} not found for update")
            raise HTTPException(status_code=404, detail="Homework_versions not found")
        
        logger.info(f"Homework_versions {id} updated successfully")
        return result
    except HTTPException:
        raise
    except ValueError as e:
        logger.error(f"Validation error updating homework_versions {id}: {str(e)}")
        raise HTTPException(status_code=400, detail=str(e))
    except Exception as e:
        logger.error(f"Error updating homework_versions {id}: {str(e)}", exc_info=True)
        raise HTTPException(status_code=500, detail=f"Internal server error: {str(e)}")


@router.delete("/batch")
async def delete_homework_versionss_batch(
    request: Homework_versionsBatchDeleteRequest,
    db: AsyncSession = Depends(get_db),
):
    """Delete multiple homework_versionss by their IDs"""
    logger.debug(f"Batch deleting {len(request.ids)} homework_versionss")
    
    service = Homework_versionsService(db)
    deleted_count = 0
    
    try:
        for item_id in request.ids:
            success = await service.delete(item_id)
            if success:
                deleted_count += 1
        
        logger.info(f"Batch deleted {deleted_count} homework_versionss successfully")
        return {"message": f"Successfully deleted {deleted_count} homework_versionss", "deleted_count": deleted_count}
    except Exception as e:
        await db.rollback()
        logger.error(f"Error in batch delete: {str(e)}", exc_info=True)
        raise HTTPException(status_code=500, detail=f"Batch delete failed: {str(e)}")


@router.delete("/{id}")
async def delete_homework_versions(
    id: int,
    db: AsyncSession = Depends(get_db),
):
    """Delete a single homework_versions by ID"""
    logger.debug(f"Deleting homework_versions with id: {id}")
    
    service = Homework_versionsService(db)
    try:
        success = await service.delete(id)
        if not success:
            logger.warning(f"Homework_versions with id {id} not found for deletion")
            raise HTTPException(status_code=404, detail="Homework_versions not found")
        
        logger.info(f"Homework_versions {id} deleted successfully")
        return {"message": "Homework_versions deleted successfully", "id": id}
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Error deleting homework_versions {id}: {str(e)}", exc_info=True)
        raise HTTPException(status_code=500, detail=f"Internal server error: {str(e)}")