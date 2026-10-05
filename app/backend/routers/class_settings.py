import json
import logging
from typing import List, Optional

from datetime import datetime, date

from fastapi import APIRouter, Body, Depends, HTTPException, Query
from pydantic import BaseModel
from sqlalchemy.ext.asyncio import AsyncSession

from core.database import get_db
from dependencies.auth import get_current_user
from services.class_settings import Class_settingsService

# Set up logging
logger = logging.getLogger(__name__)

router = APIRouter(prefix="/api/v1/entities/class_settings", tags=["class_settings"], dependencies=[Depends(get_current_user)])


# ---------- Pydantic Schemas ----------
class Class_settingsData(BaseModel):
    """Entity data schema (for create/update)"""
    class_name: str
    default_focus: str = None
    guiding_attempts: int = None
    show_improving_to_students: bool = None
    hw_today_pct: int = None
    hw_improving_pct: int = None
    hw_past_pct: int = None
    hw_mastery_pct: int = None
    hw_difficulty: int = None


class Class_settingsUpdateData(BaseModel):
    """Update entity data (partial updates allowed)"""
    class_name: Optional[str] = None
    default_focus: Optional[str] = None
    guiding_attempts: Optional[int] = None
    show_improving_to_students: Optional[bool] = None
    hw_today_pct: Optional[int] = None
    hw_improving_pct: Optional[int] = None
    hw_past_pct: Optional[int] = None
    hw_mastery_pct: Optional[int] = None
    hw_difficulty: Optional[int] = None


class Class_settingsResponse(BaseModel):
    """Entity response schema"""
    id: int
    class_name: str
    default_focus: Optional[str] = None
    guiding_attempts: Optional[int] = None
    show_improving_to_students: Optional[bool] = None
    hw_today_pct: Optional[int] = None
    hw_improving_pct: Optional[int] = None
    hw_past_pct: Optional[int] = None
    hw_mastery_pct: Optional[int] = None
    hw_difficulty: Optional[int] = None
    created_at: Optional[datetime] = None
    updated_at: Optional[datetime] = None

    class Config:
        from_attributes = True


class Class_settingsListResponse(BaseModel):
    """List response schema"""
    items: List[Class_settingsResponse]
    total: int
    skip: int
    limit: int


class Class_settingsBatchCreateRequest(BaseModel):
    """Batch create request"""
    items: List[Class_settingsData]


class Class_settingsBatchUpdateItem(BaseModel):
    """Batch update item"""
    id: int
    updates: Class_settingsUpdateData


class Class_settingsBatchUpdateRequest(BaseModel):
    """Batch update request"""
    items: List[Class_settingsBatchUpdateItem]


class Class_settingsBatchDeleteRequest(BaseModel):
    """Batch delete request"""
    ids: List[int]


# ---------- Routes ----------
@router.get("", response_model=Class_settingsListResponse)
async def query_class_settingss(
    query: str = Query(None, description='Query conditions as JSON, e.g. {"id":2} or {"id":{"$gte":2}}'),
    sort: str = Query(None, description="Sort field (prefix with '-' for descending)"),
    skip: int = Query(0, ge=0, description="Number of records to skip"),
    limit: int = Query(20, ge=1, le=2000, description="Max number of records to return"),
    fields: str = Query(None, description="Comma-separated list of fields to return"),
    db: AsyncSession = Depends(get_db),
):
    """Query class_settingss with filtering, sorting, and pagination"""
    logger.debug(f"Querying class_settingss: query={query}, sort={sort}, skip={skip}, limit={limit}, fields={fields}")
    
    service = Class_settingsService(db)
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
        logger.debug(f"Found {result['total']} class_settingss")
        return result
    except HTTPException:
        raise
    except ValueError as e:
        logger.warning(f"Invalid class_settings query: {str(e)}")
        raise HTTPException(status_code=400, detail=str(e))
    except Exception as e:
        logger.error(f"Error querying class_settingss: {str(e)}", exc_info=True)
        raise HTTPException(status_code=500, detail=f"Internal server error: {str(e)}")


@router.get("/all", response_model=Class_settingsListResponse)
async def query_class_settingss_all(
    query: str = Query(None, description='Query conditions as JSON, e.g. {"id":2} or {"id":{"$gte":2}}'),
    sort: str = Query(None, description="Sort field (prefix with '-' for descending)"),
    skip: int = Query(0, ge=0, description="Number of records to skip"),
    limit: int = Query(20, ge=1, le=2000, description="Max number of records to return"),
    fields: str = Query(None, description="Comma-separated list of fields to return"),
    db: AsyncSession = Depends(get_db),
):
    # Query class_settingss with filtering, sorting, and pagination without user limitation
    logger.debug(f"Querying class_settingss: query={query}, sort={sort}, skip={skip}, limit={limit}, fields={fields}")

    service = Class_settingsService(db)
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
        logger.debug(f"Found {result['total']} class_settingss")
        return result
    except HTTPException:
        raise
    except ValueError as e:
        logger.warning(f"Invalid class_settings query: {str(e)}")
        raise HTTPException(status_code=400, detail=str(e))
    except Exception as e:
        logger.error(f"Error querying class_settingss: {str(e)}", exc_info=True)
        raise HTTPException(status_code=500, detail=f"Internal server error: {str(e)}")


@router.get("/{id}", response_model=Class_settingsResponse)
async def get_class_settings(
    id: int,
    fields: str = Query(None, description="Comma-separated list of fields to return"),
    db: AsyncSession = Depends(get_db),
):
    """Get a single class_settings by ID"""
    logger.debug(f"Fetching class_settings with id: {id}, fields={fields}")
    
    service = Class_settingsService(db)
    try:
        result = await service.get_by_id(id)
        if not result:
            logger.warning(f"Class_settings with id {id} not found")
            raise HTTPException(status_code=404, detail="Class_settings not found")
        
        return result
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Error fetching class_settings {id}: {str(e)}", exc_info=True)
        raise HTTPException(status_code=500, detail=f"Internal server error: {str(e)}")


@router.post("", response_model=Class_settingsResponse, status_code=201)
async def create_class_settings(
    data: Class_settingsData,
    db: AsyncSession = Depends(get_db),
):
    """Create a new class_settings"""
    logger.debug(f"Creating new class_settings with data: {data}")
    
    service = Class_settingsService(db)
    try:
        result = await service.create(data.model_dump())
        if not result:
            raise HTTPException(status_code=400, detail="Failed to create class_settings")
        
        logger.info(f"Class_settings created successfully with id: {result.id}")
        return result
    except ValueError as e:
        logger.error(f"Validation error creating class_settings: {str(e)}")
        raise HTTPException(status_code=400, detail=str(e))
    except Exception as e:
        logger.error(f"Error creating class_settings: {str(e)}", exc_info=True)
        raise HTTPException(status_code=500, detail=f"Internal server error: {str(e)}")


@router.post("/batch", response_model=List[Class_settingsResponse], status_code=201)
async def create_class_settingss_batch(
    request: Class_settingsBatchCreateRequest,
    db: AsyncSession = Depends(get_db),
):
    """Create multiple class_settingss in a single request"""
    logger.debug(f"Batch creating {len(request.items)} class_settingss")
    
    service = Class_settingsService(db)
    results = []
    
    try:
        for item_data in request.items:
            result = await service.create(item_data.model_dump())
            if result:
                results.append(result)
        
        logger.info(f"Batch created {len(results)} class_settingss successfully")
        return results
    except Exception as e:
        await db.rollback()
        logger.error(f"Error in batch create: {str(e)}", exc_info=True)
        raise HTTPException(status_code=500, detail=f"Batch create failed: {str(e)}")


@router.put("/batch", response_model=List[Class_settingsResponse])
async def update_class_settingss_batch(
    request: Class_settingsBatchUpdateRequest,
    db: AsyncSession = Depends(get_db),
):
    """Update multiple class_settingss in a single request"""
    logger.debug(f"Batch updating {len(request.items)} class_settingss")
    
    service = Class_settingsService(db)
    results = []
    
    try:
        for item in request.items:
            # Only include non-None values for partial updates
            update_dict = {k: v for k, v in item.updates.model_dump().items() if v is not None}
            result = await service.update(item.id, update_dict)
            if result:
                results.append(result)
        
        logger.info(f"Batch updated {len(results)} class_settingss successfully")
        return results
    except Exception as e:
        await db.rollback()
        logger.error(f"Error in batch update: {str(e)}", exc_info=True)
        raise HTTPException(status_code=500, detail=f"Batch update failed: {str(e)}")


@router.put("/{id}", response_model=Class_settingsResponse)
async def update_class_settings(
    id: int,
    data: Class_settingsUpdateData,
    db: AsyncSession = Depends(get_db),
):
    """Update an existing class_settings"""
    logger.debug(f"Updating class_settings {id} with data: {data}")

    service = Class_settingsService(db)
    try:
        # Only include non-None values for partial updates
        update_dict = {k: v for k, v in data.model_dump().items() if v is not None}
        result = await service.update(id, update_dict)
        if not result:
            logger.warning(f"Class_settings with id {id} not found for update")
            raise HTTPException(status_code=404, detail="Class_settings not found")
        
        logger.info(f"Class_settings {id} updated successfully")
        return result
    except HTTPException:
        raise
    except ValueError as e:
        logger.error(f"Validation error updating class_settings {id}: {str(e)}")
        raise HTTPException(status_code=400, detail=str(e))
    except Exception as e:
        logger.error(f"Error updating class_settings {id}: {str(e)}", exc_info=True)
        raise HTTPException(status_code=500, detail=f"Internal server error: {str(e)}")


@router.delete("/batch")
async def delete_class_settingss_batch(
    request: Class_settingsBatchDeleteRequest,
    db: AsyncSession = Depends(get_db),
):
    """Delete multiple class_settingss by their IDs"""
    logger.debug(f"Batch deleting {len(request.ids)} class_settingss")
    
    service = Class_settingsService(db)
    deleted_count = 0
    
    try:
        for item_id in request.ids:
            success = await service.delete(item_id)
            if success:
                deleted_count += 1
        
        logger.info(f"Batch deleted {deleted_count} class_settingss successfully")
        return {"message": f"Successfully deleted {deleted_count} class_settingss", "deleted_count": deleted_count}
    except Exception as e:
        await db.rollback()
        logger.error(f"Error in batch delete: {str(e)}", exc_info=True)
        raise HTTPException(status_code=500, detail=f"Batch delete failed: {str(e)}")


@router.delete("/{id}")
async def delete_class_settings(
    id: int,
    db: AsyncSession = Depends(get_db),
):
    """Delete a single class_settings by ID"""
    logger.debug(f"Deleting class_settings with id: {id}")
    
    service = Class_settingsService(db)
    try:
        success = await service.delete(id)
        if not success:
            logger.warning(f"Class_settings with id {id} not found for deletion")
            raise HTTPException(status_code=404, detail="Class_settings not found")
        
        logger.info(f"Class_settings {id} deleted successfully")
        return {"message": "Class_settings deleted successfully", "id": id}
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Error deleting class_settings {id}: {str(e)}", exc_info=True)
        raise HTTPException(status_code=500, detail=f"Internal server error: {str(e)}")