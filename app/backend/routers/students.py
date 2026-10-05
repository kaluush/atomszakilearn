import json
import logging
from typing import List, Optional

from datetime import datetime, date

from fastapi import APIRouter, Body, Depends, HTTPException, Query
from pydantic import BaseModel
from sqlalchemy.ext.asyncio import AsyncSession

from core.database import get_db
from dependencies.auth import get_current_user
from services.students import StudentsService

# Set up logging
logger = logging.getLogger(__name__)

router = APIRouter(prefix="/api/v1/entities/students", tags=["students"], dependencies=[Depends(get_current_user)])


# ---------- Pydantic Schemas ----------
class StudentsData(BaseModel):
    """Entity data schema (for create/update)"""
    name: str
    avatar: str = None
    grade: str = None
    subjects: str = None
    login_username: str = None
    guiding_attempts: int = None
    focus_overrides: str = None
    show_improving: str = None
    parent_link_status: str = None
    parent_contact: str = None
    created_by_role: str = None
    starting_point: str = None
    class_id: int = None
    hw_mix_override: bool = None
    hw_today_pct: int = None
    hw_improving_pct: int = None
    hw_past_pct: int = None
    hw_mastery_pct: int = None
    hw_difficulty: int = None


class StudentsUpdateData(BaseModel):
    """Update entity data (partial updates allowed)"""
    name: Optional[str] = None
    avatar: Optional[str] = None
    grade: Optional[str] = None
    subjects: Optional[str] = None
    login_username: Optional[str] = None
    guiding_attempts: Optional[int] = None
    focus_overrides: Optional[str] = None
    show_improving: Optional[str] = None
    parent_link_status: Optional[str] = None
    parent_contact: Optional[str] = None
    created_by_role: Optional[str] = None
    starting_point: Optional[str] = None
    class_id: Optional[int] = None
    hw_mix_override: Optional[bool] = None
    hw_today_pct: Optional[int] = None
    hw_improving_pct: Optional[int] = None
    hw_past_pct: Optional[int] = None
    hw_mastery_pct: Optional[int] = None
    hw_difficulty: Optional[int] = None


class StudentsResponse(BaseModel):
    """Entity response schema"""
    id: int
    name: str
    avatar: Optional[str] = None
    grade: Optional[str] = None
    subjects: Optional[str] = None
    login_username: Optional[str] = None
    guiding_attempts: Optional[int] = None
    focus_overrides: Optional[str] = None
    show_improving: Optional[str] = None
    parent_link_status: Optional[str] = None
    parent_contact: Optional[str] = None
    created_by_role: Optional[str] = None
    starting_point: Optional[str] = None
    class_id: Optional[int] = None
    hw_mix_override: Optional[bool] = None
    hw_today_pct: Optional[int] = None
    hw_improving_pct: Optional[int] = None
    hw_past_pct: Optional[int] = None
    hw_mastery_pct: Optional[int] = None
    hw_difficulty: Optional[int] = None
    created_at: Optional[datetime] = None
    updated_at: Optional[datetime] = None

    class Config:
        from_attributes = True


class StudentsListResponse(BaseModel):
    """List response schema"""
    items: List[StudentsResponse]
    total: int
    skip: int
    limit: int


class StudentsBatchCreateRequest(BaseModel):
    """Batch create request"""
    items: List[StudentsData]


class StudentsBatchUpdateItem(BaseModel):
    """Batch update item"""
    id: int
    updates: StudentsUpdateData


class StudentsBatchUpdateRequest(BaseModel):
    """Batch update request"""
    items: List[StudentsBatchUpdateItem]


class StudentsBatchDeleteRequest(BaseModel):
    """Batch delete request"""
    ids: List[int]


# ---------- Routes ----------
@router.get("", response_model=StudentsListResponse)
async def query_studentss(
    query: str = Query(None, description='Query conditions as JSON, e.g. {"id":2} or {"id":{"$gte":2}}'),
    sort: str = Query(None, description="Sort field (prefix with '-' for descending)"),
    skip: int = Query(0, ge=0, description="Number of records to skip"),
    limit: int = Query(20, ge=1, le=2000, description="Max number of records to return"),
    fields: str = Query(None, description="Comma-separated list of fields to return"),
    db: AsyncSession = Depends(get_db),
):
    """Query studentss with filtering, sorting, and pagination"""
    logger.debug(f"Querying studentss: query={query}, sort={sort}, skip={skip}, limit={limit}, fields={fields}")
    
    service = StudentsService(db)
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
        logger.debug(f"Found {result['total']} studentss")
        return result
    except HTTPException:
        raise
    except ValueError as e:
        logger.warning(f"Invalid students query: {str(e)}")
        raise HTTPException(status_code=400, detail=str(e))
    except Exception as e:
        logger.error(f"Error querying studentss: {str(e)}", exc_info=True)
        raise HTTPException(status_code=500, detail=f"Internal server error: {str(e)}")


@router.get("/all", response_model=StudentsListResponse)
async def query_studentss_all(
    query: str = Query(None, description='Query conditions as JSON, e.g. {"id":2} or {"id":{"$gte":2}}'),
    sort: str = Query(None, description="Sort field (prefix with '-' for descending)"),
    skip: int = Query(0, ge=0, description="Number of records to skip"),
    limit: int = Query(20, ge=1, le=2000, description="Max number of records to return"),
    fields: str = Query(None, description="Comma-separated list of fields to return"),
    db: AsyncSession = Depends(get_db),
):
    # Query studentss with filtering, sorting, and pagination without user limitation
    logger.debug(f"Querying studentss: query={query}, sort={sort}, skip={skip}, limit={limit}, fields={fields}")

    service = StudentsService(db)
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
        logger.debug(f"Found {result['total']} studentss")
        return result
    except HTTPException:
        raise
    except ValueError as e:
        logger.warning(f"Invalid students query: {str(e)}")
        raise HTTPException(status_code=400, detail=str(e))
    except Exception as e:
        logger.error(f"Error querying studentss: {str(e)}", exc_info=True)
        raise HTTPException(status_code=500, detail=f"Internal server error: {str(e)}")


@router.get("/{id}", response_model=StudentsResponse)
async def get_students(
    id: int,
    fields: str = Query(None, description="Comma-separated list of fields to return"),
    db: AsyncSession = Depends(get_db),
):
    """Get a single students by ID"""
    logger.debug(f"Fetching students with id: {id}, fields={fields}")
    
    service = StudentsService(db)
    try:
        result = await service.get_by_id(id)
        if not result:
            logger.warning(f"Students with id {id} not found")
            raise HTTPException(status_code=404, detail="Students not found")
        
        return result
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Error fetching students {id}: {str(e)}", exc_info=True)
        raise HTTPException(status_code=500, detail=f"Internal server error: {str(e)}")


@router.post("", response_model=StudentsResponse, status_code=201)
async def create_students(
    data: StudentsData,
    db: AsyncSession = Depends(get_db),
):
    """Create a new students"""
    logger.debug(f"Creating new students with data: {data}")
    
    service = StudentsService(db)
    try:
        result = await service.create(data.model_dump())
        if not result:
            raise HTTPException(status_code=400, detail="Failed to create students")
        
        logger.info(f"Students created successfully with id: {result.id}")
        return result
    except ValueError as e:
        logger.error(f"Validation error creating students: {str(e)}")
        raise HTTPException(status_code=400, detail=str(e))
    except Exception as e:
        logger.error(f"Error creating students: {str(e)}", exc_info=True)
        raise HTTPException(status_code=500, detail=f"Internal server error: {str(e)}")


@router.post("/batch", response_model=List[StudentsResponse], status_code=201)
async def create_studentss_batch(
    request: StudentsBatchCreateRequest,
    db: AsyncSession = Depends(get_db),
):
    """Create multiple studentss in a single request"""
    logger.debug(f"Batch creating {len(request.items)} studentss")
    
    service = StudentsService(db)
    results = []
    
    try:
        for item_data in request.items:
            result = await service.create(item_data.model_dump())
            if result:
                results.append(result)
        
        logger.info(f"Batch created {len(results)} studentss successfully")
        return results
    except Exception as e:
        await db.rollback()
        logger.error(f"Error in batch create: {str(e)}", exc_info=True)
        raise HTTPException(status_code=500, detail=f"Batch create failed: {str(e)}")


@router.put("/batch", response_model=List[StudentsResponse])
async def update_studentss_batch(
    request: StudentsBatchUpdateRequest,
    db: AsyncSession = Depends(get_db),
):
    """Update multiple studentss in a single request"""
    logger.debug(f"Batch updating {len(request.items)} studentss")
    
    service = StudentsService(db)
    results = []
    
    try:
        for item in request.items:
            # Only include non-None values for partial updates
            update_dict = {k: v for k, v in item.updates.model_dump().items() if v is not None}
            result = await service.update(item.id, update_dict)
            if result:
                results.append(result)
        
        logger.info(f"Batch updated {len(results)} studentss successfully")
        return results
    except Exception as e:
        await db.rollback()
        logger.error(f"Error in batch update: {str(e)}", exc_info=True)
        raise HTTPException(status_code=500, detail=f"Batch update failed: {str(e)}")


@router.put("/{id}", response_model=StudentsResponse)
async def update_students(
    id: int,
    data: StudentsUpdateData,
    db: AsyncSession = Depends(get_db),
):
    """Update an existing students"""
    logger.debug(f"Updating students {id} with data: {data}")

    service = StudentsService(db)
    try:
        # Only include non-None values for partial updates
        update_dict = {k: v for k, v in data.model_dump().items() if v is not None}
        result = await service.update(id, update_dict)
        if not result:
            logger.warning(f"Students with id {id} not found for update")
            raise HTTPException(status_code=404, detail="Students not found")
        
        logger.info(f"Students {id} updated successfully")
        return result
    except HTTPException:
        raise
    except ValueError as e:
        logger.error(f"Validation error updating students {id}: {str(e)}")
        raise HTTPException(status_code=400, detail=str(e))
    except Exception as e:
        logger.error(f"Error updating students {id}: {str(e)}", exc_info=True)
        raise HTTPException(status_code=500, detail=f"Internal server error: {str(e)}")


@router.delete("/batch")
async def delete_studentss_batch(
    request: StudentsBatchDeleteRequest,
    db: AsyncSession = Depends(get_db),
):
    """Delete multiple studentss by their IDs"""
    logger.debug(f"Batch deleting {len(request.ids)} studentss")
    
    service = StudentsService(db)
    deleted_count = 0
    
    try:
        for item_id in request.ids:
            success = await service.delete(item_id)
            if success:
                deleted_count += 1
        
        logger.info(f"Batch deleted {deleted_count} studentss successfully")
        return {"message": f"Successfully deleted {deleted_count} studentss", "deleted_count": deleted_count}
    except Exception as e:
        await db.rollback()
        logger.error(f"Error in batch delete: {str(e)}", exc_info=True)
        raise HTTPException(status_code=500, detail=f"Batch delete failed: {str(e)}")


@router.delete("/{id}")
async def delete_students(
    id: int,
    db: AsyncSession = Depends(get_db),
):
    """Delete a single students by ID"""
    logger.debug(f"Deleting students with id: {id}")
    
    service = StudentsService(db)
    try:
        success = await service.delete(id)
        if not success:
            logger.warning(f"Students with id {id} not found for deletion")
            raise HTTPException(status_code=404, detail="Students not found")
        
        logger.info(f"Students {id} deleted successfully")
        return {"message": "Students deleted successfully", "id": id}
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Error deleting students {id}: {str(e)}", exc_info=True)
        raise HTTPException(status_code=500, detail=f"Internal server error: {str(e)}")