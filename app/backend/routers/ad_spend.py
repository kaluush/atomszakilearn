import json
import logging
from typing import List, Optional

from datetime import datetime, date

from fastapi import APIRouter, Body, Depends, HTTPException, Query
from pydantic import BaseModel
from sqlalchemy.ext.asyncio import AsyncSession

from core.database import get_db
from dependencies.permissions import require_admin
from services.ad_spend import Ad_spendService

# Set up logging
logger = logging.getLogger(__name__)

router = APIRouter(prefix="/api/v1/entities/ad_spend", tags=["ad_spend"], dependencies=[Depends(require_admin)])


# ---------- Pydantic Schemas ----------
class Ad_spendData(BaseModel):
    """Entity data schema (for create/update)"""
    channel: str
    campaign: str = None
    region: str = None
    day: str
    amount_usd: float
    impressions: int = None
    clicks: int = None
    signups: int = None


class Ad_spendUpdateData(BaseModel):
    """Update entity data (partial updates allowed)"""
    channel: Optional[str] = None
    campaign: Optional[str] = None
    region: Optional[str] = None
    day: Optional[str] = None
    amount_usd: Optional[float] = None
    impressions: Optional[int] = None
    clicks: Optional[int] = None
    signups: Optional[int] = None


class Ad_spendResponse(BaseModel):
    """Entity response schema"""
    id: int
    channel: str
    campaign: Optional[str] = None
    region: Optional[str] = None
    day: str
    amount_usd: float
    impressions: Optional[int] = None
    clicks: Optional[int] = None
    signups: Optional[int] = None
    created_at: Optional[datetime] = None
    updated_at: Optional[datetime] = None

    class Config:
        from_attributes = True


class Ad_spendListResponse(BaseModel):
    """List response schema"""
    items: List[Ad_spendResponse]
    total: int
    skip: int
    limit: int


class Ad_spendBatchCreateRequest(BaseModel):
    """Batch create request"""
    items: List[Ad_spendData]


class Ad_spendBatchUpdateItem(BaseModel):
    """Batch update item"""
    id: int
    updates: Ad_spendUpdateData


class Ad_spendBatchUpdateRequest(BaseModel):
    """Batch update request"""
    items: List[Ad_spendBatchUpdateItem]


class Ad_spendBatchDeleteRequest(BaseModel):
    """Batch delete request"""
    ids: List[int]


# ---------- Routes ----------
@router.get("", response_model=Ad_spendListResponse)
async def query_ad_spends(
    query: str = Query(None, description='Query conditions as JSON, e.g. {"id":2} or {"id":{"$gte":2}}'),
    sort: str = Query(None, description="Sort field (prefix with '-' for descending)"),
    skip: int = Query(0, ge=0, description="Number of records to skip"),
    limit: int = Query(20, ge=1, le=2000, description="Max number of records to return"),
    fields: str = Query(None, description="Comma-separated list of fields to return"),
    db: AsyncSession = Depends(get_db),
):
    """Query ad_spends with filtering, sorting, and pagination"""
    logger.debug(f"Querying ad_spends: query={query}, sort={sort}, skip={skip}, limit={limit}, fields={fields}")
    
    service = Ad_spendService(db)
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
        logger.debug(f"Found {result['total']} ad_spends")
        return result
    except HTTPException:
        raise
    except ValueError as e:
        logger.warning(f"Invalid ad_spend query: {str(e)}")
        raise HTTPException(status_code=400, detail=str(e))
    except Exception as e:
        logger.error(f"Error querying ad_spends: {str(e)}", exc_info=True)
        raise HTTPException(status_code=500, detail=f"Internal server error: {str(e)}")


@router.get("/all", response_model=Ad_spendListResponse)
async def query_ad_spends_all(
    query: str = Query(None, description='Query conditions as JSON, e.g. {"id":2} or {"id":{"$gte":2}}'),
    sort: str = Query(None, description="Sort field (prefix with '-' for descending)"),
    skip: int = Query(0, ge=0, description="Number of records to skip"),
    limit: int = Query(20, ge=1, le=2000, description="Max number of records to return"),
    fields: str = Query(None, description="Comma-separated list of fields to return"),
    db: AsyncSession = Depends(get_db),
):
    # Query ad_spends with filtering, sorting, and pagination without user limitation
    logger.debug(f"Querying ad_spends: query={query}, sort={sort}, skip={skip}, limit={limit}, fields={fields}")

    service = Ad_spendService(db)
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
        logger.debug(f"Found {result['total']} ad_spends")
        return result
    except HTTPException:
        raise
    except ValueError as e:
        logger.warning(f"Invalid ad_spend query: {str(e)}")
        raise HTTPException(status_code=400, detail=str(e))
    except Exception as e:
        logger.error(f"Error querying ad_spends: {str(e)}", exc_info=True)
        raise HTTPException(status_code=500, detail=f"Internal server error: {str(e)}")


@router.get("/{id}", response_model=Ad_spendResponse)
async def get_ad_spend(
    id: int,
    fields: str = Query(None, description="Comma-separated list of fields to return"),
    db: AsyncSession = Depends(get_db),
):
    """Get a single ad_spend by ID"""
    logger.debug(f"Fetching ad_spend with id: {id}, fields={fields}")
    
    service = Ad_spendService(db)
    try:
        result = await service.get_by_id(id)
        if not result:
            logger.warning(f"Ad_spend with id {id} not found")
            raise HTTPException(status_code=404, detail="Ad_spend not found")
        
        return result
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Error fetching ad_spend {id}: {str(e)}", exc_info=True)
        raise HTTPException(status_code=500, detail=f"Internal server error: {str(e)}")


@router.post("", response_model=Ad_spendResponse, status_code=201)
async def create_ad_spend(
    data: Ad_spendData,
    db: AsyncSession = Depends(get_db),
):
    """Create a new ad_spend"""
    logger.debug(f"Creating new ad_spend with data: {data}")
    
    service = Ad_spendService(db)
    try:
        result = await service.create(data.model_dump())
        if not result:
            raise HTTPException(status_code=400, detail="Failed to create ad_spend")
        
        logger.info(f"Ad_spend created successfully with id: {result.id}")
        return result
    except ValueError as e:
        logger.error(f"Validation error creating ad_spend: {str(e)}")
        raise HTTPException(status_code=400, detail=str(e))
    except Exception as e:
        logger.error(f"Error creating ad_spend: {str(e)}", exc_info=True)
        raise HTTPException(status_code=500, detail=f"Internal server error: {str(e)}")


@router.post("/batch", response_model=List[Ad_spendResponse], status_code=201)
async def create_ad_spends_batch(
    request: Ad_spendBatchCreateRequest,
    db: AsyncSession = Depends(get_db),
):
    """Create multiple ad_spends in a single request"""
    logger.debug(f"Batch creating {len(request.items)} ad_spends")
    
    service = Ad_spendService(db)
    results = []
    
    try:
        for item_data in request.items:
            result = await service.create(item_data.model_dump())
            if result:
                results.append(result)
        
        logger.info(f"Batch created {len(results)} ad_spends successfully")
        return results
    except Exception as e:
        await db.rollback()
        logger.error(f"Error in batch create: {str(e)}", exc_info=True)
        raise HTTPException(status_code=500, detail=f"Batch create failed: {str(e)}")


@router.put("/batch", response_model=List[Ad_spendResponse])
async def update_ad_spends_batch(
    request: Ad_spendBatchUpdateRequest,
    db: AsyncSession = Depends(get_db),
):
    """Update multiple ad_spends in a single request"""
    logger.debug(f"Batch updating {len(request.items)} ad_spends")
    
    service = Ad_spendService(db)
    results = []
    
    try:
        for item in request.items:
            # Only include non-None values for partial updates
            update_dict = {k: v for k, v in item.updates.model_dump().items() if v is not None}
            result = await service.update(item.id, update_dict)
            if result:
                results.append(result)
        
        logger.info(f"Batch updated {len(results)} ad_spends successfully")
        return results
    except Exception as e:
        await db.rollback()
        logger.error(f"Error in batch update: {str(e)}", exc_info=True)
        raise HTTPException(status_code=500, detail=f"Batch update failed: {str(e)}")


@router.put("/{id}", response_model=Ad_spendResponse)
async def update_ad_spend(
    id: int,
    data: Ad_spendUpdateData,
    db: AsyncSession = Depends(get_db),
):
    """Update an existing ad_spend"""
    logger.debug(f"Updating ad_spend {id} with data: {data}")

    service = Ad_spendService(db)
    try:
        # Only include non-None values for partial updates
        update_dict = {k: v for k, v in data.model_dump().items() if v is not None}
        result = await service.update(id, update_dict)
        if not result:
            logger.warning(f"Ad_spend with id {id} not found for update")
            raise HTTPException(status_code=404, detail="Ad_spend not found")
        
        logger.info(f"Ad_spend {id} updated successfully")
        return result
    except HTTPException:
        raise
    except ValueError as e:
        logger.error(f"Validation error updating ad_spend {id}: {str(e)}")
        raise HTTPException(status_code=400, detail=str(e))
    except Exception as e:
        logger.error(f"Error updating ad_spend {id}: {str(e)}", exc_info=True)
        raise HTTPException(status_code=500, detail=f"Internal server error: {str(e)}")


@router.delete("/batch")
async def delete_ad_spends_batch(
    request: Ad_spendBatchDeleteRequest,
    db: AsyncSession = Depends(get_db),
):
    """Delete multiple ad_spends by their IDs"""
    logger.debug(f"Batch deleting {len(request.ids)} ad_spends")
    
    service = Ad_spendService(db)
    deleted_count = 0
    
    try:
        for item_id in request.ids:
            success = await service.delete(item_id)
            if success:
                deleted_count += 1
        
        logger.info(f"Batch deleted {deleted_count} ad_spends successfully")
        return {"message": f"Successfully deleted {deleted_count} ad_spends", "deleted_count": deleted_count}
    except Exception as e:
        await db.rollback()
        logger.error(f"Error in batch delete: {str(e)}", exc_info=True)
        raise HTTPException(status_code=500, detail=f"Batch delete failed: {str(e)}")


@router.delete("/{id}")
async def delete_ad_spend(
    id: int,
    db: AsyncSession = Depends(get_db),
):
    """Delete a single ad_spend by ID"""
    logger.debug(f"Deleting ad_spend with id: {id}")
    
    service = Ad_spendService(db)
    try:
        success = await service.delete(id)
        if not success:
            logger.warning(f"Ad_spend with id {id} not found for deletion")
            raise HTTPException(status_code=404, detail="Ad_spend not found")
        
        logger.info(f"Ad_spend {id} deleted successfully")
        return {"message": "Ad_spend deleted successfully", "id": id}
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Error deleting ad_spend {id}: {str(e)}", exc_info=True)
        raise HTTPException(status_code=500, detail=f"Internal server error: {str(e)}")