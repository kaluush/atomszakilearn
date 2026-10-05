import json
import logging
from typing import List, Optional

from datetime import datetime, date

from fastapi import APIRouter, Body, Depends, HTTPException, Query
from pydantic import BaseModel
from sqlalchemy.ext.asyncio import AsyncSession

from core.database import get_db
from dependencies.auth import get_current_user
from services.curriculum_drafts import Curriculum_draftsService

# Set up logging
logger = logging.getLogger(__name__)

router = APIRouter(prefix="/api/v1/entities/curriculum_drafts", tags=["curriculum_drafts"], dependencies=[Depends(get_current_user)])


# ---------- Pydantic Schemas ----------
class Curriculum_draftsData(BaseModel):
    """Entity data schema (for create/update)"""
    subject: str
    topic: str
    concept: str
    sequence_order: int = None
    draft_body: str = None
    rationale: str = None
    status: str = None
    live: bool = None
    reviewed_by: str = None
    reviewer_note: str = None
    ai_model: str = None
    learners_stuck: int = None


class Curriculum_draftsUpdateData(BaseModel):
    """Update entity data (partial updates allowed)"""
    subject: Optional[str] = None
    topic: Optional[str] = None
    concept: Optional[str] = None
    sequence_order: Optional[int] = None
    draft_body: Optional[str] = None
    rationale: Optional[str] = None
    status: Optional[str] = None
    live: Optional[bool] = None
    reviewed_by: Optional[str] = None
    reviewer_note: Optional[str] = None
    ai_model: Optional[str] = None
    learners_stuck: Optional[int] = None


class Curriculum_draftsResponse(BaseModel):
    """Entity response schema"""
    id: int
    subject: str
    topic: str
    concept: str
    sequence_order: Optional[int] = None
    draft_body: Optional[str] = None
    rationale: Optional[str] = None
    status: Optional[str] = None
    live: Optional[bool] = None
    reviewed_by: Optional[str] = None
    reviewer_note: Optional[str] = None
    ai_model: Optional[str] = None
    learners_stuck: Optional[int] = None
    created_at: Optional[datetime] = None
    updated_at: Optional[datetime] = None

    class Config:
        from_attributes = True


class Curriculum_draftsListResponse(BaseModel):
    """List response schema"""
    items: List[Curriculum_draftsResponse]
    total: int
    skip: int
    limit: int


class Curriculum_draftsBatchCreateRequest(BaseModel):
    """Batch create request"""
    items: List[Curriculum_draftsData]


class Curriculum_draftsBatchUpdateItem(BaseModel):
    """Batch update item"""
    id: int
    updates: Curriculum_draftsUpdateData


class Curriculum_draftsBatchUpdateRequest(BaseModel):
    """Batch update request"""
    items: List[Curriculum_draftsBatchUpdateItem]


class Curriculum_draftsBatchDeleteRequest(BaseModel):
    """Batch delete request"""
    ids: List[int]


# ---------- Routes ----------
@router.get("", response_model=Curriculum_draftsListResponse)
async def query_curriculum_draftss(
    query: str = Query(None, description='Query conditions as JSON, e.g. {"id":2} or {"id":{"$gte":2}}'),
    sort: str = Query(None, description="Sort field (prefix with '-' for descending)"),
    skip: int = Query(0, ge=0, description="Number of records to skip"),
    limit: int = Query(20, ge=1, le=2000, description="Max number of records to return"),
    fields: str = Query(None, description="Comma-separated list of fields to return"),
    db: AsyncSession = Depends(get_db),
):
    """Query curriculum_draftss with filtering, sorting, and pagination"""
    logger.debug(f"Querying curriculum_draftss: query={query}, sort={sort}, skip={skip}, limit={limit}, fields={fields}")
    
    service = Curriculum_draftsService(db)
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
        logger.debug(f"Found {result['total']} curriculum_draftss")
        return result
    except HTTPException:
        raise
    except ValueError as e:
        logger.warning(f"Invalid curriculum_drafts query: {str(e)}")
        raise HTTPException(status_code=400, detail=str(e))
    except Exception as e:
        logger.error(f"Error querying curriculum_draftss: {str(e)}", exc_info=True)
        raise HTTPException(status_code=500, detail=f"Internal server error: {str(e)}")


@router.get("/all", response_model=Curriculum_draftsListResponse)
async def query_curriculum_draftss_all(
    query: str = Query(None, description='Query conditions as JSON, e.g. {"id":2} or {"id":{"$gte":2}}'),
    sort: str = Query(None, description="Sort field (prefix with '-' for descending)"),
    skip: int = Query(0, ge=0, description="Number of records to skip"),
    limit: int = Query(20, ge=1, le=2000, description="Max number of records to return"),
    fields: str = Query(None, description="Comma-separated list of fields to return"),
    db: AsyncSession = Depends(get_db),
):
    # Query curriculum_draftss with filtering, sorting, and pagination without user limitation
    logger.debug(f"Querying curriculum_draftss: query={query}, sort={sort}, skip={skip}, limit={limit}, fields={fields}")

    service = Curriculum_draftsService(db)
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
        logger.debug(f"Found {result['total']} curriculum_draftss")
        return result
    except HTTPException:
        raise
    except ValueError as e:
        logger.warning(f"Invalid curriculum_drafts query: {str(e)}")
        raise HTTPException(status_code=400, detail=str(e))
    except Exception as e:
        logger.error(f"Error querying curriculum_draftss: {str(e)}", exc_info=True)
        raise HTTPException(status_code=500, detail=f"Internal server error: {str(e)}")


@router.get("/{id}", response_model=Curriculum_draftsResponse)
async def get_curriculum_drafts(
    id: int,
    fields: str = Query(None, description="Comma-separated list of fields to return"),
    db: AsyncSession = Depends(get_db),
):
    """Get a single curriculum_drafts by ID"""
    logger.debug(f"Fetching curriculum_drafts with id: {id}, fields={fields}")
    
    service = Curriculum_draftsService(db)
    try:
        result = await service.get_by_id(id)
        if not result:
            logger.warning(f"Curriculum_drafts with id {id} not found")
            raise HTTPException(status_code=404, detail="Curriculum_drafts not found")
        
        return result
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Error fetching curriculum_drafts {id}: {str(e)}", exc_info=True)
        raise HTTPException(status_code=500, detail=f"Internal server error: {str(e)}")


@router.post("", response_model=Curriculum_draftsResponse, status_code=201)
async def create_curriculum_drafts(
    data: Curriculum_draftsData,
    db: AsyncSession = Depends(get_db),
):
    """Create a new curriculum_drafts"""
    logger.debug(f"Creating new curriculum_drafts with data: {data}")
    
    service = Curriculum_draftsService(db)
    try:
        result = await service.create(data.model_dump())
        if not result:
            raise HTTPException(status_code=400, detail="Failed to create curriculum_drafts")
        
        logger.info(f"Curriculum_drafts created successfully with id: {result.id}")
        return result
    except ValueError as e:
        logger.error(f"Validation error creating curriculum_drafts: {str(e)}")
        raise HTTPException(status_code=400, detail=str(e))
    except Exception as e:
        logger.error(f"Error creating curriculum_drafts: {str(e)}", exc_info=True)
        raise HTTPException(status_code=500, detail=f"Internal server error: {str(e)}")


@router.post("/batch", response_model=List[Curriculum_draftsResponse], status_code=201)
async def create_curriculum_draftss_batch(
    request: Curriculum_draftsBatchCreateRequest,
    db: AsyncSession = Depends(get_db),
):
    """Create multiple curriculum_draftss in a single request"""
    logger.debug(f"Batch creating {len(request.items)} curriculum_draftss")
    
    service = Curriculum_draftsService(db)
    results = []
    
    try:
        for item_data in request.items:
            result = await service.create(item_data.model_dump())
            if result:
                results.append(result)
        
        logger.info(f"Batch created {len(results)} curriculum_draftss successfully")
        return results
    except Exception as e:
        await db.rollback()
        logger.error(f"Error in batch create: {str(e)}", exc_info=True)
        raise HTTPException(status_code=500, detail=f"Batch create failed: {str(e)}")


@router.put("/batch", response_model=List[Curriculum_draftsResponse])
async def update_curriculum_draftss_batch(
    request: Curriculum_draftsBatchUpdateRequest,
    db: AsyncSession = Depends(get_db),
):
    """Update multiple curriculum_draftss in a single request"""
    logger.debug(f"Batch updating {len(request.items)} curriculum_draftss")
    
    service = Curriculum_draftsService(db)
    results = []
    
    try:
        for item in request.items:
            # Only include non-None values for partial updates
            update_dict = {k: v for k, v in item.updates.model_dump().items() if v is not None}
            result = await service.update(item.id, update_dict)
            if result:
                results.append(result)
        
        logger.info(f"Batch updated {len(results)} curriculum_draftss successfully")
        return results
    except Exception as e:
        await db.rollback()
        logger.error(f"Error in batch update: {str(e)}", exc_info=True)
        raise HTTPException(status_code=500, detail=f"Batch update failed: {str(e)}")


@router.put("/{id}", response_model=Curriculum_draftsResponse)
async def update_curriculum_drafts(
    id: int,
    data: Curriculum_draftsUpdateData,
    db: AsyncSession = Depends(get_db),
):
    """Update an existing curriculum_drafts"""
    logger.debug(f"Updating curriculum_drafts {id} with data: {data}")

    service = Curriculum_draftsService(db)
    try:
        # Only include non-None values for partial updates
        update_dict = {k: v for k, v in data.model_dump().items() if v is not None}
        result = await service.update(id, update_dict)
        if not result:
            logger.warning(f"Curriculum_drafts with id {id} not found for update")
            raise HTTPException(status_code=404, detail="Curriculum_drafts not found")
        
        logger.info(f"Curriculum_drafts {id} updated successfully")
        return result
    except HTTPException:
        raise
    except ValueError as e:
        logger.error(f"Validation error updating curriculum_drafts {id}: {str(e)}")
        raise HTTPException(status_code=400, detail=str(e))
    except Exception as e:
        logger.error(f"Error updating curriculum_drafts {id}: {str(e)}", exc_info=True)
        raise HTTPException(status_code=500, detail=f"Internal server error: {str(e)}")


@router.delete("/batch")
async def delete_curriculum_draftss_batch(
    request: Curriculum_draftsBatchDeleteRequest,
    db: AsyncSession = Depends(get_db),
):
    """Delete multiple curriculum_draftss by their IDs"""
    logger.debug(f"Batch deleting {len(request.ids)} curriculum_draftss")
    
    service = Curriculum_draftsService(db)
    deleted_count = 0
    
    try:
        for item_id in request.ids:
            success = await service.delete(item_id)
            if success:
                deleted_count += 1
        
        logger.info(f"Batch deleted {deleted_count} curriculum_draftss successfully")
        return {"message": f"Successfully deleted {deleted_count} curriculum_draftss", "deleted_count": deleted_count}
    except Exception as e:
        await db.rollback()
        logger.error(f"Error in batch delete: {str(e)}", exc_info=True)
        raise HTTPException(status_code=500, detail=f"Batch delete failed: {str(e)}")


@router.delete("/{id}")
async def delete_curriculum_drafts(
    id: int,
    db: AsyncSession = Depends(get_db),
):
    """Delete a single curriculum_drafts by ID"""
    logger.debug(f"Deleting curriculum_drafts with id: {id}")
    
    service = Curriculum_draftsService(db)
    try:
        success = await service.delete(id)
        if not success:
            logger.warning(f"Curriculum_drafts with id {id} not found for deletion")
            raise HTTPException(status_code=404, detail="Curriculum_drafts not found")
        
        logger.info(f"Curriculum_drafts {id} deleted successfully")
        return {"message": "Curriculum_drafts deleted successfully", "id": id}
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Error deleting curriculum_drafts {id}: {str(e)}", exc_info=True)
        raise HTTPException(status_code=500, detail=f"Internal server error: {str(e)}")