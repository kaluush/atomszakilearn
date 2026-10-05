import json
import logging
from typing import List, Optional

from datetime import datetime, date

from fastapi import APIRouter, Body, Depends, HTTPException, Query
from pydantic import BaseModel
from sqlalchemy.ext.asyncio import AsyncSession

from core.database import get_db
from dependencies.auth import get_current_user
from services.mistake_resolutions import Mistake_resolutionsService

# Set up logging
logger = logging.getLogger(__name__)

router = APIRouter(prefix="/api/v1/entities/mistake_resolutions", tags=["mistake_resolutions"], dependencies=[Depends(get_current_user)])


# ---------- Pydantic Schemas ----------
class Mistake_resolutionsData(BaseModel):
    """Entity data schema (for create/update)"""
    student_id: int
    concept: str
    subject: str = None
    misses_at_resolution: int = None
    occurrence: int = None
    note: str = None


class Mistake_resolutionsUpdateData(BaseModel):
    """Update entity data (partial updates allowed)"""
    student_id: Optional[int] = None
    concept: Optional[str] = None
    subject: Optional[str] = None
    misses_at_resolution: Optional[int] = None
    occurrence: Optional[int] = None
    note: Optional[str] = None


class Mistake_resolutionsResponse(BaseModel):
    """Entity response schema"""
    id: int
    student_id: int
    concept: str
    subject: Optional[str] = None
    misses_at_resolution: Optional[int] = None
    occurrence: Optional[int] = None
    note: Optional[str] = None
    created_at: Optional[datetime] = None
    updated_at: Optional[datetime] = None

    class Config:
        from_attributes = True


class Mistake_resolutionsListResponse(BaseModel):
    """List response schema"""
    items: List[Mistake_resolutionsResponse]
    total: int
    skip: int
    limit: int


class Mistake_resolutionsBatchCreateRequest(BaseModel):
    """Batch create request"""
    items: List[Mistake_resolutionsData]


class Mistake_resolutionsBatchUpdateItem(BaseModel):
    """Batch update item"""
    id: int
    updates: Mistake_resolutionsUpdateData


class Mistake_resolutionsBatchUpdateRequest(BaseModel):
    """Batch update request"""
    items: List[Mistake_resolutionsBatchUpdateItem]


class Mistake_resolutionsBatchDeleteRequest(BaseModel):
    """Batch delete request"""
    ids: List[int]


# ---------- Routes ----------
@router.get("", response_model=Mistake_resolutionsListResponse)
async def query_mistake_resolutionss(
    query: str = Query(None, description='Query conditions as JSON, e.g. {"id":2} or {"id":{"$gte":2}}'),
    sort: str = Query(None, description="Sort field (prefix with '-' for descending)"),
    skip: int = Query(0, ge=0, description="Number of records to skip"),
    limit: int = Query(20, ge=1, le=2000, description="Max number of records to return"),
    fields: str = Query(None, description="Comma-separated list of fields to return"),
    db: AsyncSession = Depends(get_db),
):
    """Query mistake_resolutionss with filtering, sorting, and pagination"""
    logger.debug(f"Querying mistake_resolutionss: query={query}, sort={sort}, skip={skip}, limit={limit}, fields={fields}")
    
    service = Mistake_resolutionsService(db)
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
        logger.debug(f"Found {result['total']} mistake_resolutionss")
        return result
    except HTTPException:
        raise
    except ValueError as e:
        logger.warning(f"Invalid mistake_resolutions query: {str(e)}")
        raise HTTPException(status_code=400, detail=str(e))
    except Exception as e:
        logger.error(f"Error querying mistake_resolutionss: {str(e)}", exc_info=True)
        raise HTTPException(status_code=500, detail=f"Internal server error: {str(e)}")


@router.get("/all", response_model=Mistake_resolutionsListResponse)
async def query_mistake_resolutionss_all(
    query: str = Query(None, description='Query conditions as JSON, e.g. {"id":2} or {"id":{"$gte":2}}'),
    sort: str = Query(None, description="Sort field (prefix with '-' for descending)"),
    skip: int = Query(0, ge=0, description="Number of records to skip"),
    limit: int = Query(20, ge=1, le=2000, description="Max number of records to return"),
    fields: str = Query(None, description="Comma-separated list of fields to return"),
    db: AsyncSession = Depends(get_db),
):
    # Query mistake_resolutionss with filtering, sorting, and pagination without user limitation
    logger.debug(f"Querying mistake_resolutionss: query={query}, sort={sort}, skip={skip}, limit={limit}, fields={fields}")

    service = Mistake_resolutionsService(db)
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
        logger.debug(f"Found {result['total']} mistake_resolutionss")
        return result
    except HTTPException:
        raise
    except ValueError as e:
        logger.warning(f"Invalid mistake_resolutions query: {str(e)}")
        raise HTTPException(status_code=400, detail=str(e))
    except Exception as e:
        logger.error(f"Error querying mistake_resolutionss: {str(e)}", exc_info=True)
        raise HTTPException(status_code=500, detail=f"Internal server error: {str(e)}")


@router.get("/{id}", response_model=Mistake_resolutionsResponse)
async def get_mistake_resolutions(
    id: int,
    fields: str = Query(None, description="Comma-separated list of fields to return"),
    db: AsyncSession = Depends(get_db),
):
    """Get a single mistake_resolutions by ID"""
    logger.debug(f"Fetching mistake_resolutions with id: {id}, fields={fields}")
    
    service = Mistake_resolutionsService(db)
    try:
        result = await service.get_by_id(id)
        if not result:
            logger.warning(f"Mistake_resolutions with id {id} not found")
            raise HTTPException(status_code=404, detail="Mistake_resolutions not found")
        
        return result
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Error fetching mistake_resolutions {id}: {str(e)}", exc_info=True)
        raise HTTPException(status_code=500, detail=f"Internal server error: {str(e)}")


@router.post("", response_model=Mistake_resolutionsResponse, status_code=201)
async def create_mistake_resolutions(
    data: Mistake_resolutionsData,
    db: AsyncSession = Depends(get_db),
):
    """Create a new mistake_resolutions"""
    logger.debug(f"Creating new mistake_resolutions with data: {data}")
    
    service = Mistake_resolutionsService(db)
    try:
        result = await service.create(data.model_dump())
        if not result:
            raise HTTPException(status_code=400, detail="Failed to create mistake_resolutions")
        
        logger.info(f"Mistake_resolutions created successfully with id: {result.id}")
        return result
    except ValueError as e:
        logger.error(f"Validation error creating mistake_resolutions: {str(e)}")
        raise HTTPException(status_code=400, detail=str(e))
    except Exception as e:
        logger.error(f"Error creating mistake_resolutions: {str(e)}", exc_info=True)
        raise HTTPException(status_code=500, detail=f"Internal server error: {str(e)}")


@router.post("/batch", response_model=List[Mistake_resolutionsResponse], status_code=201)
async def create_mistake_resolutionss_batch(
    request: Mistake_resolutionsBatchCreateRequest,
    db: AsyncSession = Depends(get_db),
):
    """Create multiple mistake_resolutionss in a single request"""
    logger.debug(f"Batch creating {len(request.items)} mistake_resolutionss")
    
    service = Mistake_resolutionsService(db)
    results = []
    
    try:
        for item_data in request.items:
            result = await service.create(item_data.model_dump())
            if result:
                results.append(result)
        
        logger.info(f"Batch created {len(results)} mistake_resolutionss successfully")
        return results
    except Exception as e:
        await db.rollback()
        logger.error(f"Error in batch create: {str(e)}", exc_info=True)
        raise HTTPException(status_code=500, detail=f"Batch create failed: {str(e)}")


@router.put("/batch", response_model=List[Mistake_resolutionsResponse])
async def update_mistake_resolutionss_batch(
    request: Mistake_resolutionsBatchUpdateRequest,
    db: AsyncSession = Depends(get_db),
):
    """Update multiple mistake_resolutionss in a single request"""
    logger.debug(f"Batch updating {len(request.items)} mistake_resolutionss")
    
    service = Mistake_resolutionsService(db)
    results = []
    
    try:
        for item in request.items:
            # Only include non-None values for partial updates
            update_dict = {k: v for k, v in item.updates.model_dump().items() if v is not None}
            result = await service.update(item.id, update_dict)
            if result:
                results.append(result)
        
        logger.info(f"Batch updated {len(results)} mistake_resolutionss successfully")
        return results
    except Exception as e:
        await db.rollback()
        logger.error(f"Error in batch update: {str(e)}", exc_info=True)
        raise HTTPException(status_code=500, detail=f"Batch update failed: {str(e)}")


@router.put("/{id}", response_model=Mistake_resolutionsResponse)
async def update_mistake_resolutions(
    id: int,
    data: Mistake_resolutionsUpdateData,
    db: AsyncSession = Depends(get_db),
):
    """Update an existing mistake_resolutions"""
    logger.debug(f"Updating mistake_resolutions {id} with data: {data}")

    service = Mistake_resolutionsService(db)
    try:
        # Only include non-None values for partial updates
        update_dict = {k: v for k, v in data.model_dump().items() if v is not None}
        result = await service.update(id, update_dict)
        if not result:
            logger.warning(f"Mistake_resolutions with id {id} not found for update")
            raise HTTPException(status_code=404, detail="Mistake_resolutions not found")
        
        logger.info(f"Mistake_resolutions {id} updated successfully")
        return result
    except HTTPException:
        raise
    except ValueError as e:
        logger.error(f"Validation error updating mistake_resolutions {id}: {str(e)}")
        raise HTTPException(status_code=400, detail=str(e))
    except Exception as e:
        logger.error(f"Error updating mistake_resolutions {id}: {str(e)}", exc_info=True)
        raise HTTPException(status_code=500, detail=f"Internal server error: {str(e)}")


@router.delete("/batch")
async def delete_mistake_resolutionss_batch(
    request: Mistake_resolutionsBatchDeleteRequest,
    db: AsyncSession = Depends(get_db),
):
    """Delete multiple mistake_resolutionss by their IDs"""
    logger.debug(f"Batch deleting {len(request.ids)} mistake_resolutionss")
    
    service = Mistake_resolutionsService(db)
    deleted_count = 0
    
    try:
        for item_id in request.ids:
            success = await service.delete(item_id)
            if success:
                deleted_count += 1
        
        logger.info(f"Batch deleted {deleted_count} mistake_resolutionss successfully")
        return {"message": f"Successfully deleted {deleted_count} mistake_resolutionss", "deleted_count": deleted_count}
    except Exception as e:
        await db.rollback()
        logger.error(f"Error in batch delete: {str(e)}", exc_info=True)
        raise HTTPException(status_code=500, detail=f"Batch delete failed: {str(e)}")


@router.delete("/{id}")
async def delete_mistake_resolutions(
    id: int,
    db: AsyncSession = Depends(get_db),
):
    """Delete a single mistake_resolutions by ID"""
    logger.debug(f"Deleting mistake_resolutions with id: {id}")
    
    service = Mistake_resolutionsService(db)
    try:
        success = await service.delete(id)
        if not success:
            logger.warning(f"Mistake_resolutions with id {id} not found for deletion")
            raise HTTPException(status_code=404, detail="Mistake_resolutions not found")
        
        logger.info(f"Mistake_resolutions {id} deleted successfully")
        return {"message": "Mistake_resolutions deleted successfully", "id": id}
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Error deleting mistake_resolutions {id}: {str(e)}", exc_info=True)
        raise HTTPException(status_code=500, detail=f"Internal server error: {str(e)}")