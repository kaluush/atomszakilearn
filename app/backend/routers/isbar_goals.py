import json
import logging
from typing import List, Optional

from datetime import datetime, date

from fastapi import APIRouter, Body, Depends, HTTPException, Query
from pydantic import BaseModel
from sqlalchemy.ext.asyncio import AsyncSession

from core.database import get_db
from services.isbar_goals import Isbar_goalsService
from dependencies.auth import get_current_user
from schemas.auth import UserResponse

# Set up logging
logger = logging.getLogger(__name__)

router = APIRouter(prefix="/api/v1/entities/isbar_goals", tags=["isbar_goals"])


# ---------- Pydantic Schemas ----------
class Isbar_goalsData(BaseModel):
    """Entity data schema (for create/update)"""
    learner_id: int = None
    subject: str = None
    topic_id: str = None
    goal_text: str
    status: str = None
    current_level: int = None
    start_skill: str = None
    known_skills: str = None
    weak_skills: str = None
    gap_skills: str = None
    path_status: str = None
    created_day: str = None


class Isbar_goalsUpdateData(BaseModel):
    """Update entity data (partial updates allowed)"""
    learner_id: Optional[int] = None
    subject: Optional[str] = None
    topic_id: Optional[str] = None
    goal_text: Optional[str] = None
    status: Optional[str] = None
    current_level: Optional[int] = None
    start_skill: Optional[str] = None
    known_skills: Optional[str] = None
    weak_skills: Optional[str] = None
    gap_skills: Optional[str] = None
    path_status: Optional[str] = None
    created_day: Optional[str] = None


class Isbar_goalsResponse(BaseModel):
    """Entity response schema"""
    id: int
    user_id: str
    learner_id: Optional[int] = None
    subject: Optional[str] = None
    topic_id: Optional[str] = None
    goal_text: str
    status: Optional[str] = None
    current_level: Optional[int] = None
    start_skill: Optional[str] = None
    known_skills: Optional[str] = None
    weak_skills: Optional[str] = None
    gap_skills: Optional[str] = None
    path_status: Optional[str] = None
    created_day: Optional[str] = None
    created_at: Optional[datetime] = None
    updated_at: Optional[datetime] = None

    class Config:
        from_attributes = True


class Isbar_goalsListResponse(BaseModel):
    """List response schema"""
    items: List[Isbar_goalsResponse]
    total: int
    skip: int
    limit: int


class Isbar_goalsBatchCreateRequest(BaseModel):
    """Batch create request"""
    items: List[Isbar_goalsData]


class Isbar_goalsBatchUpdateItem(BaseModel):
    """Batch update item"""
    id: int
    updates: Isbar_goalsUpdateData


class Isbar_goalsBatchUpdateRequest(BaseModel):
    """Batch update request"""
    items: List[Isbar_goalsBatchUpdateItem]


class Isbar_goalsBatchDeleteRequest(BaseModel):
    """Batch delete request"""
    ids: List[int]


# ---------- Routes ----------
@router.get("", response_model=Isbar_goalsListResponse)
async def query_isbar_goalss(
    query: str = Query(None, description='Query conditions as JSON, e.g. {"id":2} or {"id":{"$gte":2}}'),
    sort: str = Query(None, description="Sort field (prefix with '-' for descending)"),
    skip: int = Query(0, ge=0, description="Number of records to skip"),
    limit: int = Query(20, ge=1, le=2000, description="Max number of records to return"),
    fields: str = Query(None, description="Comma-separated list of fields to return"),
    current_user: UserResponse = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Query isbar_goalss with filtering, sorting, and pagination (user can only see their own records)"""
    logger.debug(f"Querying isbar_goalss: query={query}, sort={sort}, skip={skip}, limit={limit}, fields={fields}")
    
    service = Isbar_goalsService(db)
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
        logger.debug(f"Found {result['total']} isbar_goalss")
        return result
    except HTTPException:
        raise
    except ValueError as e:
        logger.warning(f"Invalid isbar_goals query: {str(e)}")
        raise HTTPException(status_code=400, detail=str(e))
    except Exception as e:
        logger.error(f"Error querying isbar_goalss: {str(e)}", exc_info=True)
        raise HTTPException(status_code=500, detail=f"Internal server error: {str(e)}")


@router.get("/all", response_model=Isbar_goalsListResponse)
async def query_isbar_goalss_all(
    query: str = Query(None, description='Query conditions as JSON, e.g. {"id":2} or {"id":{"$gte":2}}'),
    sort: str = Query(None, description="Sort field (prefix with '-' for descending)"),
    skip: int = Query(0, ge=0, description="Number of records to skip"),
    limit: int = Query(20, ge=1, le=2000, description="Max number of records to return"),
    fields: str = Query(None, description="Comma-separated list of fields to return"),
    db: AsyncSession = Depends(get_db),
):
    # Query isbar_goalss with filtering, sorting, and pagination without user limitation
    logger.debug(f"Querying isbar_goalss: query={query}, sort={sort}, skip={skip}, limit={limit}, fields={fields}")

    service = Isbar_goalsService(db)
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
        logger.debug(f"Found {result['total']} isbar_goalss")
        return result
    except HTTPException:
        raise
    except ValueError as e:
        logger.warning(f"Invalid isbar_goals query: {str(e)}")
        raise HTTPException(status_code=400, detail=str(e))
    except Exception as e:
        logger.error(f"Error querying isbar_goalss: {str(e)}", exc_info=True)
        raise HTTPException(status_code=500, detail=f"Internal server error: {str(e)}")


@router.get("/{id}", response_model=Isbar_goalsResponse)
async def get_isbar_goals(
    id: int,
    fields: str = Query(None, description="Comma-separated list of fields to return"),
    current_user: UserResponse = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Get a single isbar_goals by ID (user can only see their own records)"""
    logger.debug(f"Fetching isbar_goals with id: {id}, fields={fields}")
    
    service = Isbar_goalsService(db)
    try:
        result = await service.get_by_id(id, user_id=str(current_user.id))
        if not result:
            logger.warning(f"Isbar_goals with id {id} not found")
            raise HTTPException(status_code=404, detail="Isbar_goals not found")
        
        return result
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Error fetching isbar_goals {id}: {str(e)}", exc_info=True)
        raise HTTPException(status_code=500, detail=f"Internal server error: {str(e)}")


@router.post("", response_model=Isbar_goalsResponse, status_code=201)
async def create_isbar_goals(
    data: Isbar_goalsData,
    current_user: UserResponse = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Create a new isbar_goals"""
    logger.debug(f"Creating new isbar_goals with data: {data}")
    
    service = Isbar_goalsService(db)
    try:
        result = await service.create(data.model_dump(), user_id=str(current_user.id))
        if not result:
            raise HTTPException(status_code=400, detail="Failed to create isbar_goals")
        
        logger.info(f"Isbar_goals created successfully with id: {result.id}")
        return result
    except ValueError as e:
        logger.error(f"Validation error creating isbar_goals: {str(e)}")
        raise HTTPException(status_code=400, detail=str(e))
    except Exception as e:
        logger.error(f"Error creating isbar_goals: {str(e)}", exc_info=True)
        raise HTTPException(status_code=500, detail=f"Internal server error: {str(e)}")


@router.post("/batch", response_model=List[Isbar_goalsResponse], status_code=201)
async def create_isbar_goalss_batch(
    request: Isbar_goalsBatchCreateRequest,
    current_user: UserResponse = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Create multiple isbar_goalss in a single request"""
    logger.debug(f"Batch creating {len(request.items)} isbar_goalss")
    
    service = Isbar_goalsService(db)
    results = []
    
    try:
        for item_data in request.items:
            result = await service.create(item_data.model_dump(), user_id=str(current_user.id))
            if result:
                results.append(result)
        
        logger.info(f"Batch created {len(results)} isbar_goalss successfully")
        return results
    except Exception as e:
        await db.rollback()
        logger.error(f"Error in batch create: {str(e)}", exc_info=True)
        raise HTTPException(status_code=500, detail=f"Batch create failed: {str(e)}")


@router.put("/batch", response_model=List[Isbar_goalsResponse])
async def update_isbar_goalss_batch(
    request: Isbar_goalsBatchUpdateRequest,
    current_user: UserResponse = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Update multiple isbar_goalss in a single request (requires ownership)"""
    logger.debug(f"Batch updating {len(request.items)} isbar_goalss")
    
    service = Isbar_goalsService(db)
    results = []
    
    try:
        for item in request.items:
            # Only include non-None values for partial updates
            update_dict = {k: v for k, v in item.updates.model_dump().items() if v is not None}
            result = await service.update(item.id, update_dict, user_id=str(current_user.id))
            if result:
                results.append(result)
        
        logger.info(f"Batch updated {len(results)} isbar_goalss successfully")
        return results
    except Exception as e:
        await db.rollback()
        logger.error(f"Error in batch update: {str(e)}", exc_info=True)
        raise HTTPException(status_code=500, detail=f"Batch update failed: {str(e)}")


@router.put("/{id}", response_model=Isbar_goalsResponse)
async def update_isbar_goals(
    id: int,
    data: Isbar_goalsUpdateData,
    current_user: UserResponse = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Update an existing isbar_goals (requires ownership)"""
    logger.debug(f"Updating isbar_goals {id} with data: {data}")

    service = Isbar_goalsService(db)
    try:
        # Only include non-None values for partial updates
        update_dict = {k: v for k, v in data.model_dump().items() if v is not None}
        result = await service.update(id, update_dict, user_id=str(current_user.id))
        if not result:
            logger.warning(f"Isbar_goals with id {id} not found for update")
            raise HTTPException(status_code=404, detail="Isbar_goals not found")
        
        logger.info(f"Isbar_goals {id} updated successfully")
        return result
    except HTTPException:
        raise
    except ValueError as e:
        logger.error(f"Validation error updating isbar_goals {id}: {str(e)}")
        raise HTTPException(status_code=400, detail=str(e))
    except Exception as e:
        logger.error(f"Error updating isbar_goals {id}: {str(e)}", exc_info=True)
        raise HTTPException(status_code=500, detail=f"Internal server error: {str(e)}")


@router.delete("/batch")
async def delete_isbar_goalss_batch(
    request: Isbar_goalsBatchDeleteRequest,
    current_user: UserResponse = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Delete multiple isbar_goalss by their IDs (requires ownership)"""
    logger.debug(f"Batch deleting {len(request.ids)} isbar_goalss")
    
    service = Isbar_goalsService(db)
    deleted_count = 0
    
    try:
        for item_id in request.ids:
            success = await service.delete(item_id, user_id=str(current_user.id))
            if success:
                deleted_count += 1
        
        logger.info(f"Batch deleted {deleted_count} isbar_goalss successfully")
        return {"message": f"Successfully deleted {deleted_count} isbar_goalss", "deleted_count": deleted_count}
    except Exception as e:
        await db.rollback()
        logger.error(f"Error in batch delete: {str(e)}", exc_info=True)
        raise HTTPException(status_code=500, detail=f"Batch delete failed: {str(e)}")


@router.delete("/{id}")
async def delete_isbar_goals(
    id: int,
    current_user: UserResponse = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Delete a single isbar_goals by ID (requires ownership)"""
    logger.debug(f"Deleting isbar_goals with id: {id}")
    
    service = Isbar_goalsService(db)
    try:
        success = await service.delete(id, user_id=str(current_user.id))
        if not success:
            logger.warning(f"Isbar_goals with id {id} not found for deletion")
            raise HTTPException(status_code=404, detail="Isbar_goals not found")
        
        logger.info(f"Isbar_goals {id} deleted successfully")
        return {"message": "Isbar_goals deleted successfully", "id": id}
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Error deleting isbar_goals {id}: {str(e)}", exc_info=True)
        raise HTTPException(status_code=500, detail=f"Internal server error: {str(e)}")