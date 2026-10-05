import json
import logging
from typing import List, Optional

from datetime import datetime, date

from fastapi import APIRouter, Body, Depends, HTTPException, Query
from pydantic import BaseModel
from sqlalchemy.ext.asyncio import AsyncSession

from core.database import get_db
from dependencies.auth import get_current_user
from services.isbar_settings import Isbar_settingsService

# Set up logging
logger = logging.getLogger(__name__)

router = APIRouter(prefix="/api/v1/entities/isbar_settings", tags=["isbar_settings"], dependencies=[Depends(get_current_user)])


# ---------- Pydantic Schemas ----------
class Isbar_settingsData(BaseModel):
    """Entity data schema (for create/update)"""
    review_intervals: str
    absence_light_days: int = None
    absence_strong_days: int = None
    retention_alert_pct: int = None
    support_alert_count: int = None
    confusion_alert_count: int = None
    languages: str = None
    billing_enabled: bool = None
    pricing_mode: str = None
    trial_days: int = None
    price_cents: int = None
    currency: str = None


class Isbar_settingsUpdateData(BaseModel):
    """Update entity data (partial updates allowed)"""
    review_intervals: Optional[str] = None
    absence_light_days: Optional[int] = None
    absence_strong_days: Optional[int] = None
    retention_alert_pct: Optional[int] = None
    support_alert_count: Optional[int] = None
    confusion_alert_count: Optional[int] = None
    languages: Optional[str] = None
    billing_enabled: Optional[bool] = None
    pricing_mode: Optional[str] = None
    trial_days: Optional[int] = None
    price_cents: Optional[int] = None
    currency: Optional[str] = None


class Isbar_settingsResponse(BaseModel):
    """Entity response schema"""
    id: int
    review_intervals: str
    absence_light_days: Optional[int] = None
    absence_strong_days: Optional[int] = None
    retention_alert_pct: Optional[int] = None
    support_alert_count: Optional[int] = None
    confusion_alert_count: Optional[int] = None
    languages: Optional[str] = None
    billing_enabled: Optional[bool] = None
    pricing_mode: Optional[str] = None
    trial_days: Optional[int] = None
    price_cents: Optional[int] = None
    currency: Optional[str] = None
    created_at: Optional[datetime] = None
    updated_at: Optional[datetime] = None

    class Config:
        from_attributes = True


class Isbar_settingsListResponse(BaseModel):
    """List response schema"""
    items: List[Isbar_settingsResponse]
    total: int
    skip: int
    limit: int


class Isbar_settingsBatchCreateRequest(BaseModel):
    """Batch create request"""
    items: List[Isbar_settingsData]


class Isbar_settingsBatchUpdateItem(BaseModel):
    """Batch update item"""
    id: int
    updates: Isbar_settingsUpdateData


class Isbar_settingsBatchUpdateRequest(BaseModel):
    """Batch update request"""
    items: List[Isbar_settingsBatchUpdateItem]


class Isbar_settingsBatchDeleteRequest(BaseModel):
    """Batch delete request"""
    ids: List[int]


# ---------- Routes ----------
@router.get("", response_model=Isbar_settingsListResponse)
async def query_isbar_settingss(
    query: str = Query(None, description='Query conditions as JSON, e.g. {"id":2} or {"id":{"$gte":2}}'),
    sort: str = Query(None, description="Sort field (prefix with '-' for descending)"),
    skip: int = Query(0, ge=0, description="Number of records to skip"),
    limit: int = Query(20, ge=1, le=2000, description="Max number of records to return"),
    fields: str = Query(None, description="Comma-separated list of fields to return"),
    db: AsyncSession = Depends(get_db),
):
    """Query isbar_settingss with filtering, sorting, and pagination"""
    logger.debug(f"Querying isbar_settingss: query={query}, sort={sort}, skip={skip}, limit={limit}, fields={fields}")
    
    service = Isbar_settingsService(db)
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
        logger.debug(f"Found {result['total']} isbar_settingss")
        return result
    except HTTPException:
        raise
    except ValueError as e:
        logger.warning(f"Invalid isbar_settings query: {str(e)}")
        raise HTTPException(status_code=400, detail=str(e))
    except Exception as e:
        logger.error(f"Error querying isbar_settingss: {str(e)}", exc_info=True)
        raise HTTPException(status_code=500, detail=f"Internal server error: {str(e)}")


@router.get("/all", response_model=Isbar_settingsListResponse)
async def query_isbar_settingss_all(
    query: str = Query(None, description='Query conditions as JSON, e.g. {"id":2} or {"id":{"$gte":2}}'),
    sort: str = Query(None, description="Sort field (prefix with '-' for descending)"),
    skip: int = Query(0, ge=0, description="Number of records to skip"),
    limit: int = Query(20, ge=1, le=2000, description="Max number of records to return"),
    fields: str = Query(None, description="Comma-separated list of fields to return"),
    db: AsyncSession = Depends(get_db),
):
    # Query isbar_settingss with filtering, sorting, and pagination without user limitation
    logger.debug(f"Querying isbar_settingss: query={query}, sort={sort}, skip={skip}, limit={limit}, fields={fields}")

    service = Isbar_settingsService(db)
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
        logger.debug(f"Found {result['total']} isbar_settingss")
        return result
    except HTTPException:
        raise
    except ValueError as e:
        logger.warning(f"Invalid isbar_settings query: {str(e)}")
        raise HTTPException(status_code=400, detail=str(e))
    except Exception as e:
        logger.error(f"Error querying isbar_settingss: {str(e)}", exc_info=True)
        raise HTTPException(status_code=500, detail=f"Internal server error: {str(e)}")


@router.get("/{id}", response_model=Isbar_settingsResponse)
async def get_isbar_settings(
    id: int,
    fields: str = Query(None, description="Comma-separated list of fields to return"),
    db: AsyncSession = Depends(get_db),
):
    """Get a single isbar_settings by ID"""
    logger.debug(f"Fetching isbar_settings with id: {id}, fields={fields}")
    
    service = Isbar_settingsService(db)
    try:
        result = await service.get_by_id(id)
        if not result:
            logger.warning(f"Isbar_settings with id {id} not found")
            raise HTTPException(status_code=404, detail="Isbar_settings not found")
        
        return result
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Error fetching isbar_settings {id}: {str(e)}", exc_info=True)
        raise HTTPException(status_code=500, detail=f"Internal server error: {str(e)}")


@router.post("", response_model=Isbar_settingsResponse, status_code=201)
async def create_isbar_settings(
    data: Isbar_settingsData,
    db: AsyncSession = Depends(get_db),
):
    """Create a new isbar_settings"""
    logger.debug(f"Creating new isbar_settings with data: {data}")
    
    service = Isbar_settingsService(db)
    try:
        result = await service.create(data.model_dump())
        if not result:
            raise HTTPException(status_code=400, detail="Failed to create isbar_settings")
        
        logger.info(f"Isbar_settings created successfully with id: {result.id}")
        return result
    except ValueError as e:
        logger.error(f"Validation error creating isbar_settings: {str(e)}")
        raise HTTPException(status_code=400, detail=str(e))
    except Exception as e:
        logger.error(f"Error creating isbar_settings: {str(e)}", exc_info=True)
        raise HTTPException(status_code=500, detail=f"Internal server error: {str(e)}")


@router.post("/batch", response_model=List[Isbar_settingsResponse], status_code=201)
async def create_isbar_settingss_batch(
    request: Isbar_settingsBatchCreateRequest,
    db: AsyncSession = Depends(get_db),
):
    """Create multiple isbar_settingss in a single request"""
    logger.debug(f"Batch creating {len(request.items)} isbar_settingss")
    
    service = Isbar_settingsService(db)
    results = []
    
    try:
        for item_data in request.items:
            result = await service.create(item_data.model_dump())
            if result:
                results.append(result)
        
        logger.info(f"Batch created {len(results)} isbar_settingss successfully")
        return results
    except Exception as e:
        await db.rollback()
        logger.error(f"Error in batch create: {str(e)}", exc_info=True)
        raise HTTPException(status_code=500, detail=f"Batch create failed: {str(e)}")


@router.put("/batch", response_model=List[Isbar_settingsResponse])
async def update_isbar_settingss_batch(
    request: Isbar_settingsBatchUpdateRequest,
    db: AsyncSession = Depends(get_db),
):
    """Update multiple isbar_settingss in a single request"""
    logger.debug(f"Batch updating {len(request.items)} isbar_settingss")
    
    service = Isbar_settingsService(db)
    results = []
    
    try:
        for item in request.items:
            # Only include non-None values for partial updates
            update_dict = {k: v for k, v in item.updates.model_dump().items() if v is not None}
            result = await service.update(item.id, update_dict)
            if result:
                results.append(result)
        
        logger.info(f"Batch updated {len(results)} isbar_settingss successfully")
        return results
    except Exception as e:
        await db.rollback()
        logger.error(f"Error in batch update: {str(e)}", exc_info=True)
        raise HTTPException(status_code=500, detail=f"Batch update failed: {str(e)}")


@router.put("/{id}", response_model=Isbar_settingsResponse)
async def update_isbar_settings(
    id: int,
    data: Isbar_settingsUpdateData,
    db: AsyncSession = Depends(get_db),
):
    """Update an existing isbar_settings"""
    logger.debug(f"Updating isbar_settings {id} with data: {data}")

    service = Isbar_settingsService(db)
    try:
        # Only include non-None values for partial updates
        update_dict = {k: v for k, v in data.model_dump().items() if v is not None}
        result = await service.update(id, update_dict)
        if not result:
            logger.warning(f"Isbar_settings with id {id} not found for update")
            raise HTTPException(status_code=404, detail="Isbar_settings not found")
        
        logger.info(f"Isbar_settings {id} updated successfully")
        return result
    except HTTPException:
        raise
    except ValueError as e:
        logger.error(f"Validation error updating isbar_settings {id}: {str(e)}")
        raise HTTPException(status_code=400, detail=str(e))
    except Exception as e:
        logger.error(f"Error updating isbar_settings {id}: {str(e)}", exc_info=True)
        raise HTTPException(status_code=500, detail=f"Internal server error: {str(e)}")


@router.delete("/batch")
async def delete_isbar_settingss_batch(
    request: Isbar_settingsBatchDeleteRequest,
    db: AsyncSession = Depends(get_db),
):
    """Delete multiple isbar_settingss by their IDs"""
    logger.debug(f"Batch deleting {len(request.ids)} isbar_settingss")
    
    service = Isbar_settingsService(db)
    deleted_count = 0
    
    try:
        for item_id in request.ids:
            success = await service.delete(item_id)
            if success:
                deleted_count += 1
        
        logger.info(f"Batch deleted {deleted_count} isbar_settingss successfully")
        return {"message": f"Successfully deleted {deleted_count} isbar_settingss", "deleted_count": deleted_count}
    except Exception as e:
        await db.rollback()
        logger.error(f"Error in batch delete: {str(e)}", exc_info=True)
        raise HTTPException(status_code=500, detail=f"Batch delete failed: {str(e)}")


@router.delete("/{id}")
async def delete_isbar_settings(
    id: int,
    db: AsyncSession = Depends(get_db),
):
    """Delete a single isbar_settings by ID"""
    logger.debug(f"Deleting isbar_settings with id: {id}")
    
    service = Isbar_settingsService(db)
    try:
        success = await service.delete(id)
        if not success:
            logger.warning(f"Isbar_settings with id {id} not found for deletion")
            raise HTTPException(status_code=404, detail="Isbar_settings not found")
        
        logger.info(f"Isbar_settings {id} deleted successfully")
        return {"message": "Isbar_settings deleted successfully", "id": id}
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Error deleting isbar_settings {id}: {str(e)}", exc_info=True)
        raise HTTPException(status_code=500, detail=f"Internal server error: {str(e)}")