from core.database import Base
from datetime import datetime
from sqlalchemy import Boolean, Column, DateTime, Integer, String


class Lessons(Base):
    __tablename__ = "lessons"
    __table_args__ = {"extend_existing": True}

    id = Column(Integer, primary_key=True, index=True, autoincrement=True, nullable=False)
    user_id = Column(String, index=True, nullable=False)
    student_id = Column(Integer, index=True, nullable=True)
    subject = Column(String, nullable=False)
    topic = Column(String, nullable=False)
    is_today = Column(Boolean, nullable=True)
    source = Column(String, nullable=True)
    material_html = Column(String, nullable=True)
    material_image_bucket = Column(String, nullable=True)
    material_image_key = Column(String, nullable=True)
    applies_to_mastery = Column(Boolean, nullable=True)
    explanation = Column(String, nullable=True)
    explanation_style = Column(String, nullable=True)
    regen_count = Column(Integer, nullable=True)
    practice_set = Column(String, nullable=True)
    created_at = Column(DateTime(timezone=True), default=datetime.now)
    updated_at = Column(DateTime(timezone=True), default=datetime.now, onupdate=datetime.now)