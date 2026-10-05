import json
import logging
from typing import List, Optional

from datetime import datetime, date

from fastapi import APIRouter, Body, Depends, HTTPException, Query
from pydantic import BaseModel
from sqlalchemy.ext.asyncio import AsyncSession

from core.database import get_db
from dependencies.auth import get_current_user
from services.homework_assignments import Homework_assignmentsService

# Set up logging
logger = logging.getLogger(__name__)

router = APIRouter(prefix="/api/v1/entities/homework_assignments", tags=["homework_assignments"], dependencies=[Depends(get_current_user)])


# ---------- Pydantic Schemas ----------
class Homework_assignmentsData(BaseModel):
    """Entity data schema (for create/update)"""
    class_id: int = None
    title: str
    subject: str
    topic: str = None
    instructions: str = None
    mode: str = None
    status: str = None
    common_questions: str = None
    question_count: int = None
    target_minutes: int = None
    personalized_count: int = None
    hw_today_pct: int = None
    hw_improving_pct: int = None
    hw_past_pct: int = None
    hw_mastery_pct: int = None
    hw_difficulty: int = None
    student_ids: str = None
    assigned_date: str = None
    due_date: str = None
    attempts_allowed: int = None
    delivery: str = None
    ai_grading_approval: bool = None


class Homework_assignmentsUpdateData(BaseModel):
    """Update entity data (partial updates allowed)"""
    class_id: Optional[int] = None
    title: Optional[str] = None
    subject: Optional[str] = None
    topic: Optional[str] = None
    instructions: Optional[str] = None
    mode: Optional[str] = None
    status: Optional[str] = None
    common_questions: Optional[str] = None
    question_count: Optional[int] = None
    target_minutes: Optional[int] = None
    personalized_count: Optional[int] = None
    hw_today_pct: Optional[int] = None
    hw_improving_pct: Optional[int] = None
    hw_past_pct: Optional[int] = None
    hw_mastery_pct: Optional[int] = None
    hw_difficulty: Optional[int] = None
    student_ids: Optional[str] = None
    assigned_date: Optional[str] = None
    due_date: Optional[str] = None
    attempts_allowed: Optional[int] = None
    delivery: Optional[str] = None
    ai_grading_approval: Optional[bool] = None


class Homework_assignmentsResponse(BaseModel):
    """Entity response schema"""
    id: int
    class_id: Optional[int] = None
    title: str
    subject: str
    topic: Optional[str] = None
    instructions: Optional[str] = None
    mode: Optional[str] = None
    status: Optional[str] = None
    common_questions: Optional[str] = None
    question_count: Optional[int] = None
    target_minutes: Optional[int] = None
    personalized_count: Optional[int] = None
    hw_today_pct: Optional[int] = None
    hw_improving_pct: Optional[int] = None
    hw_past_pct: Optional[int] = None
    hw_mastery_pct: Optional[int] = None
    hw_difficulty: Optional[int] = None
    student_ids: Optional[str] = None
    assigned_date: Optional[str] = None
    due_date: Optional[str] = None
    attempts_allowed: Optional[int] = None
    delivery: Optional[str] = None
    ai_grading_approval: Optional[bool] = None
    created_at: Optional[datetime] = None
    updated_at: Optional[datetime] = None

    class Config:
        from_attributes = True


class Homework_assignmentsListResponse(BaseModel):
    """List response schema"""
    items: List[Homework_assignmentsResponse]
    total: int
    skip: int
    limit: int


class Homework_assignmentsBatchCreateRequest(BaseModel):
    """Batch create request"""
    items: List[Homework_assignmentsData]


class Homework_assignmentsBatchUpdateItem(BaseModel):
    """Batch update item"""
    id: int
    updates: Homework_assignmentsUpdateData


class Homework_assignmentsBatchUpdateRequest(BaseModel):
    """Batch update request"""
    items: List[Homework_assignmentsBatchUpdateItem]


class Homework_assignmentsBatchDeleteRequest(BaseModel):
    """Batch delete request"""
    ids: List[int]


# ---------- Routes ----------
@router.get("", response_model=Homework_assignmentsListResponse)
async def query_homework_assignmentss(
    query: str = Query(None, description='Query conditions as JSON, e.g. {"id":2} or {"id":{"$gte":2}}'),
    sort: str = Query(None, description="Sort field (prefix with '-' for descending)"),
    skip: int = Query(0, ge=0, description="Number of records to skip"),
    limit: int = Query(20, ge=1, le=2000, description="Max number of records to return"),
    fields: str = Query(None, description="Comma-separated list of fields to return"),
    db: AsyncSession = Depends(get_db),
):
    """Query homework_assignmentss with filtering, sorting, and pagination"""
    logger.debug(f"Querying homework_assignmentss: query={query}, sort={sort}, skip={skip}, limit={limit}, fields={fields}")
    
    service = Homework_assignmentsService(db)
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
        logger.debug(f"Found {result['total']} homework_assignmentss")
        return result
    except HTTPException:
        raise
    except ValueError as e:
        logger.warning(f"Invalid homework_assignments query: {str(e)}")
        raise HTTPException(status_code=400, detail=str(e))
    except Exception as e:
        logger.error(f"Error querying homework_assignmentss: {str(e)}", exc_info=True)
        raise HTTPException(status_code=500, detail=f"Internal server error: {str(e)}")


@router.get("/all", response_model=Homework_assignmentsListResponse)
async def query_homework_assignmentss_all(
    query: str = Query(None, description='Query conditions as JSON, e.g. {"id":2} or {"id":{"$gte":2}}'),
    sort: str = Query(None, description="Sort field (prefix with '-' for descending)"),
    skip: int = Query(0, ge=0, description="Number of records to skip"),
    limit: int = Query(20, ge=1, le=2000, description="Max number of records to return"),
    fields: str = Query(None, description="Comma-separated list of fields to return"),
    db: AsyncSession = Depends(get_db),
):
    # Query homework_assignmentss with filtering, sorting, and pagination without user limitation
    logger.debug(f"Querying homework_assignmentss: query={query}, sort={sort}, skip={skip}, limit={limit}, fields={fields}")

    service = Homework_assignmentsService(db)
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
        logger.debug(f"Found {result['total']} homework_assignmentss")
        return result
    except HTTPException:
        raise
    except ValueError as e:
        logger.warning(f"Invalid homework_assignments query: {str(e)}")
        raise HTTPException(status_code=400, detail=str(e))
    except Exception as e:
        logger.error(f"Error querying homework_assignmentss: {str(e)}", exc_info=True)
        raise HTTPException(status_code=500, detail=f"Internal server error: {str(e)}")


@router.get("/{id}", response_model=Homework_assignmentsResponse)
async def get_homework_assignments(
    id: int,
    fields: str = Query(None, description="Comma-separated list of fields to return"),
    db: AsyncSession = Depends(get_db),
):
    """Get a single homework_assignments by ID"""
    logger.debug(f"Fetching homework_assignments with id: {id}, fields={fields}")
    
    service = Homework_assignmentsService(db)
    try:
        result = await service.get_by_id(id)
        if not result:
            logger.warning(f"Homework_assignments with id {id} not found")
            raise HTTPException(status_code=404, detail="Homework_assignments not found")
        
        return result
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Error fetching homework_assignments {id}: {str(e)}", exc_info=True)
        raise HTTPException(status_code=500, detail=f"Internal server error: {str(e)}")


@router.post("", response_model=Homework_assignmentsResponse, status_code=201)
async def create_homework_assignments(
    data: Homework_assignmentsData,
    db: AsyncSession = Depends(get_db),
):
    """Create a new homework_assignments"""
    logger.debug(f"Creating new homework_assignments with data: {data}")
    
    service = Homework_assignmentsService(db)
    try:
        result = await service.create(data.model_dump())
        if not result:
            raise HTTPException(status_code=400, detail="Failed to create homework_assignments")
        
        logger.info(f"Homework_assignments created successfully with id: {result.id}")
        return result
    except ValueError as e:
        logger.error(f"Validation error creating homework_assignments: {str(e)}")
        raise HTTPException(status_code=400, detail=str(e))
    except Exception as e:
        logger.error(f"Error creating homework_assignments: {str(e)}", exc_info=True)
        raise HTTPException(status_code=500, detail=f"Internal server error: {str(e)}")


@router.post("/batch", response_model=List[Homework_assignmentsResponse], status_code=201)
async def create_homework_assignmentss_batch(
    request: Homework_assignmentsBatchCreateRequest,
    db: AsyncSession = Depends(get_db),
):
    """Create multiple homework_assignmentss in a single request"""
    logger.debug(f"Batch creating {len(request.items)} homework_assignmentss")
    
    service = Homework_assignmentsService(db)
    results = []
    
    try:
        for item_data in request.items:
            result = await service.create(item_data.model_dump())
            if result:
                results.append(result)
        
        logger.info(f"Batch created {len(results)} homework_assignmentss successfully")
        return results
    except Exception as e:
        await db.rollback()
        logger.error(f"Error in batch create: {str(e)}", exc_info=True)
        raise HTTPException(status_code=500, detail=f"Batch create failed: {str(e)}")


@router.put("/batch", response_model=List[Homework_assignmentsResponse])
async def update_homework_assignmentss_batch(
    request: Homework_assignmentsBatchUpdateRequest,
    db: AsyncSession = Depends(get_db),
):
    """Update multiple homework_assignmentss in a single request"""
    logger.debug(f"Batch updating {len(request.items)} homework_assignmentss")
    
    service = Homework_assignmentsService(db)
    results = []
    
    try:
        for item in request.items:
            # Only include non-None values for partial updates
            update_dict = {k: v for k, v in item.updates.model_dump().items() if v is not None}
            result = await service.update(item.id, update_dict)
            if result:
                results.append(result)
        
        logger.info(f"Batch updated {len(results)} homework_assignmentss successfully")
        return results
    except Exception as e:
        await db.rollback()
        logger.error(f"Error in batch update: {str(e)}", exc_info=True)
        raise HTTPException(status_code=500, detail=f"Batch update failed: {str(e)}")


@router.put("/{id}", response_model=Homework_assignmentsResponse)
async def update_homework_assignments(
    id: int,
    data: Homework_assignmentsUpdateData,
    db: AsyncSession = Depends(get_db),
):
    """Update an existing homework_assignments"""
    logger.debug(f"Updating homework_assignments {id} with data: {data}")

    service = Homework_assignmentsService(db)
    try:
        # Only include non-None values for partial updates
        update_dict = {k: v for k, v in data.model_dump().items() if v is not None}
        result = await service.update(id, update_dict)
        if not result:
            logger.warning(f"Homework_assignments with id {id} not found for update")
            raise HTTPException(status_code=404, detail="Homework_assignments not found")
        
        logger.info(f"Homework_assignments {id} updated successfully")
        return result
    except HTTPException:
        raise
    except ValueError as e:
        logger.error(f"Validation error updating homework_assignments {id}: {str(e)}")
        raise HTTPException(status_code=400, detail=str(e))
    except Exception as e:
        logger.error(f"Error updating homework_assignments {id}: {str(e)}", exc_info=True)
        raise HTTPException(status_code=500, detail=f"Internal server error: {str(e)}")


@router.delete("/batch")
async def delete_homework_assignmentss_batch(
    request: Homework_assignmentsBatchDeleteRequest,
    db: AsyncSession = Depends(get_db),
):
    """Delete multiple homework_assignmentss by their IDs"""
    logger.debug(f"Batch deleting {len(request.ids)} homework_assignmentss")
    
    service = Homework_assignmentsService(db)
    deleted_count = 0
    
    try:
        for item_id in request.ids:
            success = await service.delete(item_id)
            if success:
                deleted_count += 1
        
        logger.info(f"Batch deleted {deleted_count} homework_assignmentss successfully")
        return {"message": f"Successfully deleted {deleted_count} homework_assignmentss", "deleted_count": deleted_count}
    except Exception as e:
        await db.rollback()
        logger.error(f"Error in batch delete: {str(e)}", exc_info=True)
        raise HTTPException(status_code=500, detail=f"Batch delete failed: {str(e)}")


@router.delete("/{id}")
async def delete_homework_assignments(
    id: int,
    db: AsyncSession = Depends(get_db),
):
    """Delete a single homework_assignments by ID"""
    logger.debug(f"Deleting homework_assignments with id: {id}")
    
    service = Homework_assignmentsService(db)
    try:
        success = await service.delete(id)
        if not success:
            logger.warning(f"Homework_assignments with id {id} not found for deletion")
            raise HTTPException(status_code=404, detail="Homework_assignments not found")
        
        logger.info(f"Homework_assignments {id} deleted successfully")
        return {"message": "Homework_assignments deleted successfully", "id": id}
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Error deleting homework_assignments {id}: {str(e)}", exc_info=True)
        raise HTTPException(status_code=500, detail=f"Internal server error: {str(e)}")