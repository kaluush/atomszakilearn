import json
import logging
from typing import List, Optional

from datetime import datetime, date

from fastapi import APIRouter, Body, Depends, HTTPException, Query
from pydantic import BaseModel
from sqlalchemy.ext.asyncio import AsyncSession

from core.database import get_db
from services.isbar_skills import Isbar_skillsService
from dependencies.auth import get_current_user
from schemas.auth import UserResponse

# Set up logging
logger = logging.getLogger(__name__)

router = APIRouter(prefix="/api/v1/entities/isbar_skills", tags=["isbar_skills"])


# ---------- Pydantic Schemas ----------
class Isbar_skillsData(BaseModel):
    """Entity data schema (for create/update)"""
    goal_id: int
    position: int = None
    level: int = None
    title: str
    concept: str = None
    topic_id: str = None
    minutes_estimate: int = None
    status: str = None
    attempts: int = None
    hints_used: int = None
    mastered_day: str = None
    review_stage: int = None
    next_review_day: str = None
    retained_count: int = None
    failed_reviews: int = None
    seen_prompts: str = None
    stuck_rounds: int = None
    explanation_flagged: bool = None


class Isbar_skillsUpdateData(BaseModel):
    """Update entity data (partial updates allowed)"""
    goal_id: Optional[int] = None
    position: Optional[int] = None
    level: Optional[int] = None
    title: Optional[str] = None
    concept: Optional[str] = None
    topic_id: Optional[str] = None
    minutes_estimate: Optional[int] = None
    status: Optional[str] = None
    attempts: Optional[int] = None
    hints_used: Optional[int] = None
    mastered_day: Optional[str] = None
    review_stage: Optional[int] = None
    next_review_day: Optional[str] = None
    retained_count: Optional[int] = None
    failed_reviews: Optional[int] = None
    seen_prompts: Optional[str] = None
    stuck_rounds: Optional[int] = None
    explanation_flagged: Optional[bool] = None


class Isbar_skillsResponse(BaseModel):
    """Entity response schema"""
    id: int
    user_id: str
    goal_id: int
    position: Optional[int] = None
    level: Optional[int] = None
    title: str
    concept: Optional[str] = None
    topic_id: Optional[str] = None
    minutes_estimate: Optional[int] = None
    status: Optional[str] = None
    attempts: Optional[int] = None
    hints_used: Optional[int] = None
    mastered_day: Optional[str] = None
    review_stage: Optional[int] = None
    next_review_day: Optional[str] = None
    retained_count: Optional[int] = None
    failed_reviews: Optional[int] = None
    seen_prompts: Optional[str] = None
    stuck_rounds: Optional[int] = None
    explanation_flagged: Optional[bool] = None
    created_at: Optional[datetime] = None
    updated_at: Optional[datetime] = None

    class Config:
        from_attributes = True


class Isbar_skillsListResponse(BaseModel):
    """List response schema"""
    items: List[Isbar_skillsResponse]
    total: int
    skip: int
    limit: int


class Isbar_skillsBatchCreateRequest(BaseModel):
    """Batch create request"""
    items: List[Isbar_skillsData]


class Isbar_skillsBatchUpdateItem(BaseModel):
    """Batch update item"""
    id: int
    updates: Isbar_skillsUpdateData


class Isbar_skillsBatchUpdateRequest(BaseModel):
    """Batch update request"""
    items: List[Isbar_skillsBatchUpdateItem]


class Isbar_skillsBatchDeleteRequest(BaseModel):
    """Batch delete request"""
    ids: List[int]


# ---------- Routes ----------
@router.get("", response_model=Isbar_skillsListResponse)
async def query_isbar_skillss(
    query: str = Query(None, description='Query conditions as JSON, e.g. {"id":2} or {"id":{"$gte":2}}'),
    sort: str = Query(None, description="Sort field (prefix with '-' for descending)"),
    skip: int = Query(0, ge=0, description="Number of records to skip"),
    limit: int = Query(20, ge=1, le=2000, description="Max number of records to return"),
    fields: str = Query(None, description="Comma-separated list of fields to return"),
    current_user: UserResponse = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Query isbar_skillss with filtering, sorting, and pagination (user can only see their own records)"""
    logger.debug(f"Querying isbar_skillss: query={query}, sort={sort}, skip={skip}, limit={limit}, fields={fields}")
    
    service = Isbar_skillsService(db)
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
        logger.debug(f"Found {result['total']} isbar_skillss")
        return result
    except HTTPException:
        raise
    except ValueError as e:
        logger.warning(f"Invalid isbar_skills query: {str(e)}")
        raise HTTPException(status_code=400, detail=str(e))
    except Exception as e:
        logger.error(f"Error querying isbar_skillss: {str(e)}", exc_info=True)
        raise HTTPException(status_code=500, detail=f"Internal server error: {str(e)}")


@router.get("/all", response_model=Isbar_skillsListResponse)
async def query_isbar_skillss_all(
    query: str = Query(None, description='Query conditions as JSON, e.g. {"id":2} or {"id":{"$gte":2}}'),
    sort: str = Query(None, description="Sort field (prefix with '-' for descending)"),
    skip: int = Query(0, ge=0, description="Number of records to skip"),
    limit: int = Query(20, ge=1, le=2000, description="Max number of records to return"),
    fields: str = Query(None, description="Comma-separated list of fields to return"),
    db: AsyncSession = Depends(get_db),
):
    # Query isbar_skillss with filtering, sorting, and pagination without user limitation
    logger.debug(f"Querying isbar_skillss: query={query}, sort={sort}, skip={skip}, limit={limit}, fields={fields}")

    service = Isbar_skillsService(db)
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
        logger.debug(f"Found {result['total']} isbar_skillss")
        return result
    except HTTPException:
        raise
    except ValueError as e:
        logger.warning(f"Invalid isbar_skills query: {str(e)}")
        raise HTTPException(status_code=400, detail=str(e))
    except Exception as e:
        logger.error(f"Error querying isbar_skillss: {str(e)}", exc_info=True)
        raise HTTPException(status_code=500, detail=f"Internal server error: {str(e)}")


@router.get("/{id}", response_model=Isbar_skillsResponse)
async def get_isbar_skills(
    id: int,
    fields: str = Query(None, description="Comma-separated list of fields to return"),
    current_user: UserResponse = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Get a single isbar_skills by ID (user can only see their own records)"""
    logger.debug(f"Fetching isbar_skills with id: {id}, fields={fields}")
    
    service = Isbar_skillsService(db)
    try:
        result = await service.get_by_id(id, user_id=str(current_user.id))
        if not result:
            logger.warning(f"Isbar_skills with id {id} not found")
            raise HTTPException(status_code=404, detail="Isbar_skills not found")
        
        return result
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Error fetching isbar_skills {id}: {str(e)}", exc_info=True)
        raise HTTPException(status_code=500, detail=f"Internal server error: {str(e)}")


@router.post("", response_model=Isbar_skillsResponse, status_code=201)
async def create_isbar_skills(
    data: Isbar_skillsData,
    current_user: UserResponse = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Create a new isbar_skills"""
    logger.debug(f"Creating new isbar_skills with data: {data}")
    
    service = Isbar_skillsService(db)
    try:
        result = await service.create(data.model_dump(), user_id=str(current_user.id))
        if not result:
            raise HTTPException(status_code=400, detail="Failed to create isbar_skills")
        
        logger.info(f"Isbar_skills created successfully with id: {result.id}")
        return result
    except ValueError as e:
        logger.error(f"Validation error creating isbar_skills: {str(e)}")
        raise HTTPException(status_code=400, detail=str(e))
    except Exception as e:
        logger.error(f"Error creating isbar_skills: {str(e)}", exc_info=True)
        raise HTTPException(status_code=500, detail=f"Internal server error: {str(e)}")


@router.post("/batch", response_model=List[Isbar_skillsResponse], status_code=201)
async def create_isbar_skillss_batch(
    request: Isbar_skillsBatchCreateRequest,
    current_user: UserResponse = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Create multiple isbar_skillss in a single request"""
    logger.debug(f"Batch creating {len(request.items)} isbar_skillss")
    
    service = Isbar_skillsService(db)
    results = []
    
    try:
        for item_data in request.items:
            result = await service.create(item_data.model_dump(), user_id=str(current_user.id))
            if result:
                results.append(result)
        
        logger.info(f"Batch created {len(results)} isbar_skillss successfully")
        return results
    except Exception as e:
        await db.rollback()
        logger.error(f"Error in batch create: {str(e)}", exc_info=True)
        raise HTTPException(status_code=500, detail=f"Batch create failed: {str(e)}")


@router.put("/batch", response_model=List[Isbar_skillsResponse])
async def update_isbar_skillss_batch(
    request: Isbar_skillsBatchUpdateRequest,
    current_user: UserResponse = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Update multiple isbar_skillss in a single request (requires ownership)"""
    logger.debug(f"Batch updating {len(request.items)} isbar_skillss")
    
    service = Isbar_skillsService(db)
    results = []
    
    try:
        for item in request.items:
            # Only include non-None values for partial updates
            update_dict = {k: v for k, v in item.updates.model_dump().items() if v is not None}
            result = await service.update(item.id, update_dict, user_id=str(current_user.id))
            if result:
                results.append(result)
        
        logger.info(f"Batch updated {len(results)} isbar_skillss successfully")
        return results
    except Exception as e:
        await db.rollback()
        logger.error(f"Error in batch update: {str(e)}", exc_info=True)
        raise HTTPException(status_code=500, detail=f"Batch update failed: {str(e)}")


@router.put("/{id}", response_model=Isbar_skillsResponse)
async def update_isbar_skills(
    id: int,
    data: Isbar_skillsUpdateData,
    current_user: UserResponse = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Update an existing isbar_skills (requires ownership)"""
    logger.debug(f"Updating isbar_skills {id} with data: {data}")

    service = Isbar_skillsService(db)
    try:
        # Only include non-None values for partial updates
        update_dict = {k: v for k, v in data.model_dump().items() if v is not None}
        result = await service.update(id, update_dict, user_id=str(current_user.id))
        if not result:
            logger.warning(f"Isbar_skills with id {id} not found for update")
            raise HTTPException(status_code=404, detail="Isbar_skills not found")
        
        logger.info(f"Isbar_skills {id} updated successfully")
        return result
    except HTTPException:
        raise
    except ValueError as e:
        logger.error(f"Validation error updating isbar_skills {id}: {str(e)}")
        raise HTTPException(status_code=400, detail=str(e))
    except Exception as e:
        logger.error(f"Error updating isbar_skills {id}: {str(e)}", exc_info=True)
        raise HTTPException(status_code=500, detail=f"Internal server error: {str(e)}")


@router.delete("/batch")
async def delete_isbar_skillss_batch(
    request: Isbar_skillsBatchDeleteRequest,
    current_user: UserResponse = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Delete multiple isbar_skillss by their IDs (requires ownership)"""
    logger.debug(f"Batch deleting {len(request.ids)} isbar_skillss")
    
    service = Isbar_skillsService(db)
    deleted_count = 0
    
    try:
        for item_id in request.ids:
            success = await service.delete(item_id, user_id=str(current_user.id))
            if success:
                deleted_count += 1
        
        logger.info(f"Batch deleted {deleted_count} isbar_skillss successfully")
        return {"message": f"Successfully deleted {deleted_count} isbar_skillss", "deleted_count": deleted_count}
    except Exception as e:
        await db.rollback()
        logger.error(f"Error in batch delete: {str(e)}", exc_info=True)
        raise HTTPException(status_code=500, detail=f"Batch delete failed: {str(e)}")


@router.delete("/{id}")
async def delete_isbar_skills(
    id: int,
    current_user: UserResponse = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Delete a single isbar_skills by ID (requires ownership)"""
    logger.debug(f"Deleting isbar_skills with id: {id}")
    
    service = Isbar_skillsService(db)
    try:
        success = await service.delete(id, user_id=str(current_user.id))
        if not success:
            logger.warning(f"Isbar_skills with id {id} not found for deletion")
            raise HTTPException(status_code=404, detail="Isbar_skills not found")
        
        logger.info(f"Isbar_skills {id} deleted successfully")
        return {"message": "Isbar_skills deleted successfully", "id": id}
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Error deleting isbar_skills {id}: {str(e)}", exc_info=True)
        raise HTTPException(status_code=500, detail=f"Internal server error: {str(e)}")