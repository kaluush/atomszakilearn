import json
import logging
from typing import List, Optional

from datetime import datetime, date

from fastapi import APIRouter, Body, Depends, HTTPException, Query
from pydantic import BaseModel
from sqlalchemy.ext.asyncio import AsyncSession

from core.database import get_db
from services.exam_attempts import Exam_attemptsService
from dependencies.auth import get_current_user
from schemas.auth import UserResponse

# Set up logging
logger = logging.getLogger(__name__)

router = APIRouter(prefix="/api/v1/entities/exam_attempts", tags=["exam_attempts"])


# ---------- Pydantic Schemas ----------
class Exam_attemptsData(BaseModel):
    """Entity data schema (for create/update)"""
    exam_id: int = None
    student_id: int
    subject: str = None
    topic: str = None
    concept: str = None
    question_index: int = None
    question: str = None
    student_answer: str = None
    correct_answer: str = None
    is_correct: bool = None
    feedback: str = None
    guiding_rounds: int = None
    resolved_after_tutoring: bool = None


class Exam_attemptsUpdateData(BaseModel):
    """Update entity data (partial updates allowed)"""
    exam_id: Optional[int] = None
    student_id: Optional[int] = None
    subject: Optional[str] = None
    topic: Optional[str] = None
    concept: Optional[str] = None
    question_index: Optional[int] = None
    question: Optional[str] = None
    student_answer: Optional[str] = None
    correct_answer: Optional[str] = None
    is_correct: Optional[bool] = None
    feedback: Optional[str] = None
    guiding_rounds: Optional[int] = None
    resolved_after_tutoring: Optional[bool] = None


class Exam_attemptsResponse(BaseModel):
    """Entity response schema"""
    id: int
    user_id: str
    exam_id: Optional[int] = None
    student_id: int
    subject: Optional[str] = None
    topic: Optional[str] = None
    concept: Optional[str] = None
    question_index: Optional[int] = None
    question: Optional[str] = None
    student_answer: Optional[str] = None
    correct_answer: Optional[str] = None
    is_correct: Optional[bool] = None
    feedback: Optional[str] = None
    guiding_rounds: Optional[int] = None
    resolved_after_tutoring: Optional[bool] = None
    created_at: Optional[datetime] = None
    updated_at: Optional[datetime] = None

    class Config:
        from_attributes = True


class Exam_attemptsListResponse(BaseModel):
    """List response schema"""
    items: List[Exam_attemptsResponse]
    total: int
    skip: int
    limit: int


class Exam_attemptsBatchCreateRequest(BaseModel):
    """Batch create request"""
    items: List[Exam_attemptsData]


class Exam_attemptsBatchUpdateItem(BaseModel):
    """Batch update item"""
    id: int
    updates: Exam_attemptsUpdateData


class Exam_attemptsBatchUpdateRequest(BaseModel):
    """Batch update request"""
    items: List[Exam_attemptsBatchUpdateItem]


class Exam_attemptsBatchDeleteRequest(BaseModel):
    """Batch delete request"""
    ids: List[int]


# ---------- Routes ----------
@router.get("", response_model=Exam_attemptsListResponse)
async def query_exam_attemptss(
    query: str = Query(None, description='Query conditions as JSON, e.g. {"id":2} or {"id":{"$gte":2}}'),
    sort: str = Query(None, description="Sort field (prefix with '-' for descending)"),
    skip: int = Query(0, ge=0, description="Number of records to skip"),
    limit: int = Query(20, ge=1, le=2000, description="Max number of records to return"),
    fields: str = Query(None, description="Comma-separated list of fields to return"),
    current_user: UserResponse = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Query exam_attemptss with filtering, sorting, and pagination (user can only see their own records)"""
    logger.debug(f"Querying exam_attemptss: query={query}, sort={sort}, skip={skip}, limit={limit}, fields={fields}")
    
    service = Exam_attemptsService(db)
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
        logger.debug(f"Found {result['total']} exam_attemptss")
        return result
    except HTTPException:
        raise
    except ValueError as e:
        logger.warning(f"Invalid exam_attempts query: {str(e)}")
        raise HTTPException(status_code=400, detail=str(e))
    except Exception as e:
        logger.error(f"Error querying exam_attemptss: {str(e)}", exc_info=True)
        raise HTTPException(status_code=500, detail=f"Internal server error: {str(e)}")


@router.get("/all", response_model=Exam_attemptsListResponse)
async def query_exam_attemptss_all(
    query: str = Query(None, description='Query conditions as JSON, e.g. {"id":2} or {"id":{"$gte":2}}'),
    sort: str = Query(None, description="Sort field (prefix with '-' for descending)"),
    skip: int = Query(0, ge=0, description="Number of records to skip"),
    limit: int = Query(20, ge=1, le=2000, description="Max number of records to return"),
    fields: str = Query(None, description="Comma-separated list of fields to return"),
    db: AsyncSession = Depends(get_db),
):
    # Query exam_attemptss with filtering, sorting, and pagination without user limitation
    logger.debug(f"Querying exam_attemptss: query={query}, sort={sort}, skip={skip}, limit={limit}, fields={fields}")

    service = Exam_attemptsService(db)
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
        logger.debug(f"Found {result['total']} exam_attemptss")
        return result
    except HTTPException:
        raise
    except ValueError as e:
        logger.warning(f"Invalid exam_attempts query: {str(e)}")
        raise HTTPException(status_code=400, detail=str(e))
    except Exception as e:
        logger.error(f"Error querying exam_attemptss: {str(e)}", exc_info=True)
        raise HTTPException(status_code=500, detail=f"Internal server error: {str(e)}")


@router.get("/{id}", response_model=Exam_attemptsResponse)
async def get_exam_attempts(
    id: int,
    fields: str = Query(None, description="Comma-separated list of fields to return"),
    current_user: UserResponse = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Get a single exam_attempts by ID (user can only see their own records)"""
    logger.debug(f"Fetching exam_attempts with id: {id}, fields={fields}")
    
    service = Exam_attemptsService(db)
    try:
        result = await service.get_by_id(id, user_id=str(current_user.id))
        if not result:
            logger.warning(f"Exam_attempts with id {id} not found")
            raise HTTPException(status_code=404, detail="Exam_attempts not found")
        
        return result
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Error fetching exam_attempts {id}: {str(e)}", exc_info=True)
        raise HTTPException(status_code=500, detail=f"Internal server error: {str(e)}")


@router.post("", response_model=Exam_attemptsResponse, status_code=201)
async def create_exam_attempts(
    data: Exam_attemptsData,
    current_user: UserResponse = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Create a new exam_attempts"""
    logger.debug(f"Creating new exam_attempts with data: {data}")
    
    service = Exam_attemptsService(db)
    try:
        result = await service.create(data.model_dump(), user_id=str(current_user.id))
        if not result:
            raise HTTPException(status_code=400, detail="Failed to create exam_attempts")
        
        logger.info(f"Exam_attempts created successfully with id: {result.id}")
        return result
    except ValueError as e:
        logger.error(f"Validation error creating exam_attempts: {str(e)}")
        raise HTTPException(status_code=400, detail=str(e))
    except Exception as e:
        logger.error(f"Error creating exam_attempts: {str(e)}", exc_info=True)
        raise HTTPException(status_code=500, detail=f"Internal server error: {str(e)}")


@router.post("/batch", response_model=List[Exam_attemptsResponse], status_code=201)
async def create_exam_attemptss_batch(
    request: Exam_attemptsBatchCreateRequest,
    current_user: UserResponse = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Create multiple exam_attemptss in a single request"""
    logger.debug(f"Batch creating {len(request.items)} exam_attemptss")
    
    service = Exam_attemptsService(db)
    results = []
    
    try:
        for item_data in request.items:
            result = await service.create(item_data.model_dump(), user_id=str(current_user.id))
            if result:
                results.append(result)
        
        logger.info(f"Batch created {len(results)} exam_attemptss successfully")
        return results
    except Exception as e:
        await db.rollback()
        logger.error(f"Error in batch create: {str(e)}", exc_info=True)
        raise HTTPException(status_code=500, detail=f"Batch create failed: {str(e)}")


@router.put("/batch", response_model=List[Exam_attemptsResponse])
async def update_exam_attemptss_batch(
    request: Exam_attemptsBatchUpdateRequest,
    current_user: UserResponse = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Update multiple exam_attemptss in a single request (requires ownership)"""
    logger.debug(f"Batch updating {len(request.items)} exam_attemptss")
    
    service = Exam_attemptsService(db)
    results = []
    
    try:
        for item in request.items:
            # Only include non-None values for partial updates
            update_dict = {k: v for k, v in item.updates.model_dump().items() if v is not None}
            result = await service.update(item.id, update_dict, user_id=str(current_user.id))
            if result:
                results.append(result)
        
        logger.info(f"Batch updated {len(results)} exam_attemptss successfully")
        return results
    except Exception as e:
        await db.rollback()
        logger.error(f"Error in batch update: {str(e)}", exc_info=True)
        raise HTTPException(status_code=500, detail=f"Batch update failed: {str(e)}")


@router.put("/{id}", response_model=Exam_attemptsResponse)
async def update_exam_attempts(
    id: int,
    data: Exam_attemptsUpdateData,
    current_user: UserResponse = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Update an existing exam_attempts (requires ownership)"""
    logger.debug(f"Updating exam_attempts {id} with data: {data}")

    service = Exam_attemptsService(db)
    try:
        # Only include non-None values for partial updates
        update_dict = {k: v for k, v in data.model_dump().items() if v is not None}
        result = await service.update(id, update_dict, user_id=str(current_user.id))
        if not result:
            logger.warning(f"Exam_attempts with id {id} not found for update")
            raise HTTPException(status_code=404, detail="Exam_attempts not found")
        
        logger.info(f"Exam_attempts {id} updated successfully")
        return result
    except HTTPException:
        raise
    except ValueError as e:
        logger.error(f"Validation error updating exam_attempts {id}: {str(e)}")
        raise HTTPException(status_code=400, detail=str(e))
    except Exception as e:
        logger.error(f"Error updating exam_attempts {id}: {str(e)}", exc_info=True)
        raise HTTPException(status_code=500, detail=f"Internal server error: {str(e)}")


@router.delete("/batch")
async def delete_exam_attemptss_batch(
    request: Exam_attemptsBatchDeleteRequest,
    current_user: UserResponse = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Delete multiple exam_attemptss by their IDs (requires ownership)"""
    logger.debug(f"Batch deleting {len(request.ids)} exam_attemptss")
    
    service = Exam_attemptsService(db)
    deleted_count = 0
    
    try:
        for item_id in request.ids:
            success = await service.delete(item_id, user_id=str(current_user.id))
            if success:
                deleted_count += 1
        
        logger.info(f"Batch deleted {deleted_count} exam_attemptss successfully")
        return {"message": f"Successfully deleted {deleted_count} exam_attemptss", "deleted_count": deleted_count}
    except Exception as e:
        await db.rollback()
        logger.error(f"Error in batch delete: {str(e)}", exc_info=True)
        raise HTTPException(status_code=500, detail=f"Batch delete failed: {str(e)}")


@router.delete("/{id}")
async def delete_exam_attempts(
    id: int,
    current_user: UserResponse = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Delete a single exam_attempts by ID (requires ownership)"""
    logger.debug(f"Deleting exam_attempts with id: {id}")
    
    service = Exam_attemptsService(db)
    try:
        success = await service.delete(id, user_id=str(current_user.id))
        if not success:
            logger.warning(f"Exam_attempts with id {id} not found for deletion")
            raise HTTPException(status_code=404, detail="Exam_attempts not found")
        
        logger.info(f"Exam_attempts {id} deleted successfully")
        return {"message": "Exam_attempts deleted successfully", "id": id}
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Error deleting exam_attempts {id}: {str(e)}", exc_info=True)
        raise HTTPException(status_code=500, detail=f"Internal server error: {str(e)}")