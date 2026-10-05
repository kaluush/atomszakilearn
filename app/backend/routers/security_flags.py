import json
import logging
from typing import List, Optional

from datetime import datetime, date

from fastapi import APIRouter, Body, Depends, HTTPException, Query
from pydantic import BaseModel
from sqlalchemy.ext.asyncio import AsyncSession

from core.database import get_db
from dependencies.permissions import require_admin
from services.security_flags import Security_flagsService

# Set up logging
logger = logging.getLogger(__name__)

router = APIRouter(prefix="/api/v1/entities/security_flags", tags=["security_flags"], dependencies=[Depends(require_admin)])


# ---------- Pydantic Schemas ----------
class Security_flagsData(BaseModel):
    """Entity data schema (for create/update)"""
    profile_id: int
    kind: str
    occurrences: int = None
    window_label: str = None
    status: str = None
    detail: str = None
    reviewed_by: str = None
    review_note: str = None


class Security_flagsUpdateData(BaseModel):
    """Update entity data (partial updates allowed)"""
    profile_id: Optional[int] = None
    kind: Optional[str] = None
    occurrences: Optional[int] = None
    window_label: Optional[str] = None
    status: Optional[str] = None
    detail: Optional[str] = None
    reviewed_by: Optional[str] = None
    review_note: Optional[str] = None


class Security_flagsResponse(BaseModel):
    """Entity response schema"""
    id: int
    profile_id: int
    kind: str
    occurrences: Optional[int] = None
    window_label: Optional[str] = None
    status: Optional[str] = None
    detail: Optional[str] = None
    reviewed_by: Optional[str] = None
    review_note: Optional[str] = None
    created_at: Optional[datetime] = None
    updated_at: Optional[datetime] = None

    class Config:
        from_attributes = True


class Security_flagsListResponse(BaseModel):
    """List response schema"""
    items: List[Security_flagsResponse]
    total: int
    skip: int
    limit: int


class Security_flagsBatchCreateRequest(BaseModel):
    """Batch create request"""
    items: List[Security_flagsData]


class Security_flagsBatchUpdateItem(BaseModel):
    """Batch update item"""
    id: int
    updates: Security_flagsUpdateData


class Security_flagsBatchUpdateRequest(BaseModel):
    """Batch update request"""
    items: List[Security_flagsBatchUpdateItem]


class Security_flagsBatchDeleteRequest(BaseModel):
    """Batch delete request"""
    ids: List[int]


# ---------- Routes ----------
@router.get("", response_model=Security_flagsListResponse)
async def query_security_flagss(
    query: str = Query(None, description='Query conditions as JSON, e.g. {"id":2} or {"id":{"$gte":2}}'),
    sort: str = Query(None, description="Sort field (prefix with '-' for descending)"),
    skip: int = Query(0, ge=0, description="Number of records to skip"),
    limit: int = Query(20, ge=1, le=2000, description="Max number of records to return"),
    fields: str = Query(None, description="Comma-separated list of fields to return"),
    db: AsyncSession = Depends(get_db),
):
    """Query security_flagss with filtering, sorting, and pagination"""
    logger.debug(f"Querying security_flagss: query={query}, sort={sort}, skip={skip}, limit={limit}, fields={fields}")
    
    service = Security_flagsService(db)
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
        logger.debug(f"Found {result['total']} security_flagss")
        return result
    except HTTPException:
        raise
    except ValueError as e:
        logger.warning(f"Invalid security_flags query: {str(e)}")
        raise HTTPException(status_code=400, detail=str(e))
    except Exception as e:
        logger.error(f"Error querying security_flagss: {str(e)}", exc_info=True)
        raise HTTPException(status_code=500, detail=f"Internal server error: {str(e)}")


@router.get("/all", response_model=Security_flagsListResponse)
async def query_security_flagss_all(
    query: str = Query(None, description='Query conditions as JSON, e.g. {"id":2} or {"id":{"$gte":2}}'),
    sort: str = Query(None, description="Sort field (prefix with '-' for descending)"),
    skip: int = Query(0, ge=0, description="Number of records to skip"),
    limit: int = Query(20, ge=1, le=2000, description="Max number of records to return"),
    fields: str = Query(None, description="Comma-separated list of fields to return"),
    db: AsyncSession = Depends(get_db),
):
    # Query security_flagss with filtering, sorting, and pagination without user limitation
    logger.debug(f"Querying security_flagss: query={query}, sort={sort}, skip={skip}, limit={limit}, fields={fields}")

    service = Security_flagsService(db)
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
        logger.debug(f"Found {result['total']} security_flagss")
        return result
    except HTTPException:
        raise
    except ValueError as e:
        logger.warning(f"Invalid security_flags query: {str(e)}")
        raise HTTPException(status_code=400, detail=str(e))
    except Exception as e:
        logger.error(f"Error querying security_flagss: {str(e)}", exc_info=True)
        raise HTTPException(status_code=500, detail=f"Internal server error: {str(e)}")


@router.get("/{id}", response_model=Security_flagsResponse)
async def get_security_flags(
    id: int,
    fields: str = Query(None, description="Comma-separated list of fields to return"),
    db: AsyncSession = Depends(get_db),
):
    """Get a single security_flags by ID"""
    logger.debug(f"Fetching security_flags with id: {id}, fields={fields}")
    
    service = Security_flagsService(db)
    try:
        result = await service.get_by_id(id)
        if not result:
            logger.warning(f"Security_flags with id {id} not found")
            raise HTTPException(status_code=404, detail="Security_flags not found")
        
        return result
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Error fetching security_flags {id}: {str(e)}", exc_info=True)
        raise HTTPException(status_code=500, detail=f"Internal server error: {str(e)}")


@router.post("", response_model=Security_flagsResponse, status_code=201)
async def create_security_flags(
    data: Security_flagsData,
    db: AsyncSession = Depends(get_db),
):
    """Create a new security_flags"""
    logger.debug(f"Creating new security_flags with data: {data}")
    
    service = Security_flagsService(db)
    try:
        result = await service.create(data.model_dump())
        if not result:
            raise HTTPException(status_code=400, detail="Failed to create security_flags")
        
        logger.info(f"Security_flags created successfully with id: {result.id}")
        return result
    except ValueError as e:
        logger.error(f"Validation error creating security_flags: {str(e)}")
        raise HTTPException(status_code=400, detail=str(e))
    except Exception as e:
        logger.error(f"Error creating security_flags: {str(e)}", exc_info=True)
        raise HTTPException(status_code=500, detail=f"Internal server error: {str(e)}")


@router.post("/batch", response_model=List[Security_flagsResponse], status_code=201)
async def create_security_flagss_batch(
    request: Security_flagsBatchCreateRequest,
    db: AsyncSession = Depends(get_db),
):
    """Create multiple security_flagss in a single request"""
    logger.debug(f"Batch creating {len(request.items)} security_flagss")
    
    service = Security_flagsService(db)
    results = []
    
    try:
        for item_data in request.items:
            result = await service.create(item_data.model_dump())
            if result:
                results.append(result)
        
        logger.info(f"Batch created {len(results)} security_flagss successfully")
        return results
    except Exception as e:
        await db.rollback()
        logger.error(f"Error in batch create: {str(e)}", exc_info=True)
        raise HTTPException(status_code=500, detail=f"Batch create failed: {str(e)}")


@router.put("/batch", response_model=List[Security_flagsResponse])
async def update_security_flagss_batch(
    request: Security_flagsBatchUpdateRequest,
    db: AsyncSession = Depends(get_db),
):
    """Update multiple security_flagss in a single request"""
    logger.debug(f"Batch updating {len(request.items)} security_flagss")
    
    service = Security_flagsService(db)
    results = []
    
    try:
        for item in request.items:
            # Only include non-None values for partial updates
            update_dict = {k: v for k, v in item.updates.model_dump().items() if v is not None}
            result = await service.update(item.id, update_dict)
            if result:
                results.append(result)
        
        logger.info(f"Batch updated {len(results)} security_flagss successfully")
        return results
    except Exception as e:
        await db.rollback()
        logger.error(f"Error in batch update: {str(e)}", exc_info=True)
        raise HTTPException(status_code=500, detail=f"Batch update failed: {str(e)}")


@router.put("/{id}", response_model=Security_flagsResponse)
async def update_security_flags(
    id: int,
    data: Security_flagsUpdateData,
    db: AsyncSession = Depends(get_db),
):
    """Update an existing security_flags"""
    logger.debug(f"Updating security_flags {id} with data: {data}")

    service = Security_flagsService(db)
    try:
        # Only include non-None values for partial updates
        update_dict = {k: v for k, v in data.model_dump().items() if v is not None}
        result = await service.update(id, update_dict)
        if not result:
            logger.warning(f"Security_flags with id {id} not found for update")
            raise HTTPException(status_code=404, detail="Security_flags not found")
        
        logger.info(f"Security_flags {id} updated successfully")
        return result
    except HTTPException:
        raise
    except ValueError as e:
        logger.error(f"Validation error updating security_flags {id}: {str(e)}")
        raise HTTPException(status_code=400, detail=str(e))
    except Exception as e:
        logger.error(f"Error updating security_flags {id}: {str(e)}", exc_info=True)
        raise HTTPException(status_code=500, detail=f"Internal server error: {str(e)}")


@router.delete("/batch")
async def delete_security_flagss_batch(
    request: Security_flagsBatchDeleteRequest,
    db: AsyncSession = Depends(get_db),
):
    """Delete multiple security_flagss by their IDs"""
    logger.debug(f"Batch deleting {len(request.ids)} security_flagss")
    
    service = Security_flagsService(db)
    deleted_count = 0
    
    try:
        for item_id in request.ids:
            success = await service.delete(item_id)
            if success:
                deleted_count += 1
        
        logger.info(f"Batch deleted {deleted_count} security_flagss successfully")
        return {"message": f"Successfully deleted {deleted_count} security_flagss", "deleted_count": deleted_count}
    except Exception as e:
        await db.rollback()
        logger.error(f"Error in batch delete: {str(e)}", exc_info=True)
        raise HTTPException(status_code=500, detail=f"Batch delete failed: {str(e)}")


@router.delete("/{id}")
async def delete_security_flags(
    id: int,
    db: AsyncSession = Depends(get_db),
):
    """Delete a single security_flags by ID"""
    logger.debug(f"Deleting security_flags with id: {id}")
    
    service = Security_flagsService(db)
    try:
        success = await service.delete(id)
        if not success:
            logger.warning(f"Security_flags with id {id} not found for deletion")
            raise HTTPException(status_code=404, detail="Security_flags not found")
        
        logger.info(f"Security_flags {id} deleted successfully")
        return {"message": "Security_flags deleted successfully", "id": id}
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Error deleting security_flags {id}: {str(e)}", exc_info=True)
        raise HTTPException(status_code=500, detail=f"Internal server error: {str(e)}")