from core.database import Base
from datetime import datetime
from sqlalchemy import Boolean, Column, DateTime, Integer, String


class Exams(Base):
    __tablename__ = "exams"
    __table_args__ = {"extend_existing": True}

    id = Column(Integer, primary_key=True, index=True, autoincrement=True, nullable=False)
    user_id = Column(String, index=True, nullable=False)
    student_id = Column(Integer, index=True, nullable=True)
    subject = Column(String, nullable=False)
    title = Column(String, nullable=False)
    status = Column(String, nullable=True)
    source = Column(String, nullable=True)
    focus_topics = Column(String, nullable=True)
    ai_version = Column(String, nullable=True)
    current_version = Column(String, nullable=True)
    edited_by_teacher = Column(Boolean, nullable=True)
    delivery = Column(String, nullable=True)
    score = Column(Integer, nullable=True)
    total = Column(Integer, nullable=True)
    version_note = Column(String, nullable=True)
    created_at = Column(DateTime(timezone=True), default=datetime.now)
    updated_at = Column(DateTime(timezone=True), default=datetime.now, onupdate=datetime.now)