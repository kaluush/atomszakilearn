import json
import logging
from typing import List, Optional

from datetime import datetime, date

from fastapi import APIRouter, Body, Depends, HTTPException, Query
from pydantic import BaseModel
from sqlalchemy.ext.asyncio import AsyncSession

from core.database import get_db
from dependencies.auth import get_current_user
from services.isbar_curriculum import Isbar_curriculumService

# Set up logging
logger = logging.getLogger(__name__)

router = APIRouter(prefix="/api/v1/entities/isbar_curriculum", tags=["isbar_curriculum"], dependencies=[Depends(get_current_user)])


# ---------- Pydantic Schemas ----------
class Isbar_curriculumData(BaseModel):
    """Entity data schema (for create/update)"""
    goal_key: str
    subject: str = None
    topic_id: str = None
    position: int = None
    level: int = None
    title: str
    concept: str = None
    minutes_estimate: int = None
    teacher_note: str = None
    status: str = None
    flagged: bool = None
    reviewed_by: str = None
    reviewed_day: str = None


class Isbar_curriculumUpdateData(BaseModel):
    """Update entity data (partial updates allowed)"""
    goal_key: Optional[str] = None
    subject: Optional[str] = None
    topic_id: Optional[str] = None
    position: Optional[int] = None
    level: Optional[int] = None
    title: Optional[str] = None
    concept: Optional[str] = None
    minutes_estimate: Optional[int] = None
    teacher_note: Optional[str] = None
    status: Optional[str] = None
    flagged: Optional[bool] = None
    reviewed_by: Optional[str] = None
    reviewed_day: Optional[str] = None


class Isbar_curriculumResponse(BaseModel):
    """Entity response schema"""
    id: int
    goal_key: str
    subject: Optional[str] = None
    topic_id: Optional[str] = None
    position: Optional[int] = None
    level: Optional[int] = None
    title: str
    concept: Optional[str] = None
    minutes_estimate: Optional[int] = None
    teacher_note: Optional[str] = None
    status: Optional[str] = None
    flagged: Optional[bool] = None
    reviewed_by: Optional[str] = None
    reviewed_day: Optional[str] = None
    created_at: Optional[datetime] = None
    updated_at: Optional[datetime] = None

    class Config:
        from_attributes = True


class Isbar_curriculumListResponse(BaseModel):
    """List response schema"""
    items: List[Isbar_curriculumResponse]
    total: int
    skip: int
    limit: int


class Isbar_curriculumBatchCreateRequest(BaseModel):
    """Batch create request"""
    items: List[Isbar_curriculumData]


class Isbar_curriculumBatchUpdateItem(BaseModel):
    """Batch update item"""
    id: int
    updates: Isbar_curriculumUpdateData


class Isbar_curriculumBatchUpdateRequest(BaseModel):
    """Batch update request"""
    items: List[Isbar_curriculumBatchUpdateItem]


class Isbar_curriculumBatchDeleteRequest(BaseModel):
    """Batch delete request"""
    ids: List[int]


# ---------- Routes ----------
@router.get("", response_model=Isbar_curriculumListResponse)
async def query_isbar_curriculums(
    query: str = Query(None, description='Query conditions as JSON, e.g. {"id":2} or {"id":{"$gte":2}}'),
    sort: str = Query(None, description="Sort field (prefix with '-' for descending)"),
    skip: int = Query(0, ge=0, description="Number of records to skip"),
    limit: int = Query(20, ge=1, le=2000, description="Max number of records to return"),
    fields: str = Query(None, description="Comma-separated list of fields to return"),
    db: AsyncSession = Depends(get_db),
):
    """Query isbar_curriculums with filtering, sorting, and pagination"""
    logger.debug(f"Querying isbar_curriculums: query={query}, sort={sort}, skip={skip}, limit={limit}, fields={fields}")
    
    service = Isbar_curriculumService(db)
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
        logger.debug(f"Found {result['total']} isbar_curriculums")
        return result
    except HTTPException:
        raise
    except ValueError as e:
        logger.warning(f"Invalid isbar_curriculum query: {str(e)}")
        raise HTTPException(status_code=400, detail=str(e))
    except Exception as e:
        logger.error(f"Error querying isbar_curriculums: {str(e)}", exc_info=True)
        raise HTTPException(status_code=500, detail=f"Internal server error: {str(e)}")


@router.get("/all", response_model=Isbar_curriculumListResponse)
async def query_isbar_curriculums_all(
    query: str = Query(None, description='Query conditions as JSON, e.g. {"id":2} or {"id":{"$gte":2}}'),
    sort: str = Query(None, description="Sort field (prefix with '-' for descending)"),
    skip: int = Query(0, ge=0, description="Number of records to skip"),
    limit: int = Query(20, ge=1, le=2000, description="Max number of records to return"),
    fields: str = Query(None, description="Comma-separated list of fields to return"),
    db: AsyncSession = Depends(get_db),
):
    # Query isbar_curriculums with filtering, sorting, and pagination without user limitation
    logger.debug(f"Querying isbar_curriculums: query={query}, sort={sort}, skip={skip}, limit={limit}, fields={fields}")

    service = Isbar_curriculumService(db)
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
        logger.debug(f"Found {result['total']} isbar_curriculums")
        return result
    except HTTPException:
        raise
    except ValueError as e:
        logger.warning(f"Invalid isbar_curriculum query: {str(e)}")
        raise HTTPException(status_code=400, detail=str(e))
    except Exception as e:
        logger.error(f"Error querying isbar_curriculums: {str(e)}", exc_info=True)
        raise HTTPException(status_code=500, detail=f"Internal server error: {str(e)}")


@router.get("/{id}", response_model=Isbar_curriculumResponse)
async def get_isbar_curriculum(
    id: int,
    fields: str = Query(None, description="Comma-separated list of fields to return"),
    db: AsyncSession = Depends(get_db),
):
    """Get a single isbar_curriculum by ID"""
    logger.debug(f"Fetching isbar_curriculum with id: {id}, fields={fields}")
    
    service = Isbar_curriculumService(db)
    try:
        result = await service.get_by_id(id)
        if not result:
            logger.warning(f"Isbar_curriculum with id {id} not found")
            raise HTTPException(status_code=404, detail="Isbar_curriculum not found")
        
        return result
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Error fetching isbar_curriculum {id}: {str(e)}", exc_info=True)
        raise HTTPException(status_code=500, detail=f"Internal server error: {str(e)}")


@router.post("", response_model=Isbar_curriculumResponse, status_code=201)
async def create_isbar_curriculum(
    data: Isbar_curriculumData,
    db: AsyncSession = Depends(get_db),
):
    """Create a new isbar_curriculum"""
    logger.debug(f"Creating new isbar_curriculum with data: {data}")
    
    service = Isbar_curriculumService(db)
    try:
        result = await service.create(data.model_dump())
        if not result:
            raise HTTPException(status_code=400, detail="Failed to create isbar_curriculum")
        
        logger.info(f"Isbar_curriculum created successfully with id: {result.id}")
        return result
    except ValueError as e:
        logger.error(f"Validation error creating isbar_curriculum: {str(e)}")
        raise HTTPException(status_code=400, detail=str(e))
    except Exception as e:
        logger.error(f"Error creating isbar_curriculum: {str(e)}", exc_info=True)
        raise HTTPException(status_code=500, detail=f"Internal server error: {str(e)}")


@router.post("/batch", response_model=List[Isbar_curriculumResponse], status_code=201)
async def create_isbar_curriculums_batch(
    request: Isbar_curriculumBatchCreateRequest,
    db: AsyncSession = Depends(get_db),
):
    """Create multiple isbar_curriculums in a single request"""
    logger.debug(f"Batch creating {len(request.items)} isbar_curriculums")
    
    service = Isbar_curriculumService(db)
    results = []
    
    try:
        for item_data in request.items:
            result = await service.create(item_data.model_dump())
            if result:
                results.append(result)
        
        logger.info(f"Batch created {len(results)} isbar_curriculums successfully")
        return results
    except Exception as e:
        await db.rollback()
        logger.error(f"Error in batch create: {str(e)}", exc_info=True)
        raise HTTPException(status_code=500, detail=f"Batch create failed: {str(e)}")


@router.put("/batch", response_model=List[Isbar_curriculumResponse])
async def update_isbar_curriculums_batch(
    request: Isbar_curriculumBatchUpdateRequest,
    db: AsyncSession = Depends(get_db),
):
    """Update multiple isbar_curriculums in a single request"""
    logger.debug(f"Batch updating {len(request.items)} isbar_curriculums")
    
    service = Isbar_curriculumService(db)
    results = []
    
    try:
        for item in request.items:
            # Only include non-None values for partial updates
            update_dict = {k: v for k, v in item.updates.model_dump().items() if v is not None}
            result = await service.update(item.id, update_dict)
            if result:
                results.append(result)
        
        logger.info(f"Batch updated {len(results)} isbar_curriculums successfully")
        return results
    except Exception as e:
        await db.rollback()
        logger.error(f"Error in batch update: {str(e)}", exc_info=True)
        raise HTTPException(status_code=500, detail=f"Batch update failed: {str(e)}")


@router.put("/{id}", response_model=Isbar_curriculumResponse)
async def update_isbar_curriculum(
    id: int,
    data: Isbar_curriculumUpdateData,
    db: AsyncSession = Depends(get_db),
):
    """Update an existing isbar_curriculum"""
    logger.debug(f"Updating isbar_curriculum {id} with data: {data}")

    service = Isbar_curriculumService(db)
    try:
        # Only include non-None values for partial updates
        update_dict = {k: v for k, v in data.model_dump().items() if v is not None}
        result = await service.update(id, update_dict)
        if not result:
            logger.warning(f"Isbar_curriculum with id {id} not found for update")
            raise HTTPException(status_code=404, detail="Isbar_curriculum not found")
        
        logger.info(f"Isbar_curriculum {id} updated successfully")
        return result
    except HTTPException:
        raise
    except ValueError as e:
        logger.error(f"Validation error updating isbar_curriculum {id}: {str(e)}")
        raise HTTPException(status_code=400, detail=str(e))
    except Exception as e:
        logger.error(f"Error updating isbar_curriculum {id}: {str(e)}", exc_info=True)
        raise HTTPException(status_code=500, detail=f"Internal server error: {str(e)}")


@router.delete("/batch")
async def delete_isbar_curriculums_batch(
    request: Isbar_curriculumBatchDeleteRequest,
    db: AsyncSession = Depends(get_db),
):
    """Delete multiple isbar_curriculums by their IDs"""
    logger.debug(f"Batch deleting {len(request.ids)} isbar_curriculums")
    
    service = Isbar_curriculumService(db)
    deleted_count = 0
    
    try:
        for item_id in request.ids:
            success = await service.delete(item_id)
            if success:
                deleted_count += 1
        
        logger.info(f"Batch deleted {deleted_count} isbar_curriculums successfully")
        return {"message": f"Successfully deleted {deleted_count} isbar_curriculums", "deleted_count": deleted_count}
    except Exception as e:
        await db.rollback()
        logger.error(f"Error in batch delete: {str(e)}", exc_info=True)
        raise HTTPException(status_code=500, detail=f"Batch delete failed: {str(e)}")


@router.delete("/{id}")
async def delete_isbar_curriculum(
    id: int,
    db: AsyncSession = Depends(get_db),
):
    """Delete a single isbar_curriculum by ID"""
    logger.debug(f"Deleting isbar_curriculum with id: {id}")
    
    service = Isbar_curriculumService(db)
    try:
        success = await service.delete(id)
        if not success:
            logger.warning(f"Isbar_curriculum with id {id} not found for deletion")
            raise HTTPException(status_code=404, detail="Isbar_curriculum not found")
        
        logger.info(f"Isbar_curriculum {id} deleted successfully")
        return {"message": "Isbar_curriculum deleted successfully", "id": id}
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Error deleting isbar_curriculum {id}: {str(e)}", exc_info=True)
        raise HTTPException(status_code=500, detail=f"Internal server error: {str(e)}")