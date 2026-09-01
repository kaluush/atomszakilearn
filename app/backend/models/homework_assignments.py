from core.database import Base
from datetime import datetime
from sqlalchemy import Boolean, Column, DateTime, Integer, String


class Homework_assignments(Base):
    __tablename__ = "homework_assignments"
    __table_args__ = {"extend_existing": True}

    id = Column(Integer, primary_key=True, index=True, autoincrement=True, nullable=False)
    class_id = Column(Integer, index=True, nullable=True)
    title = Column(String, nullable=False)
    subject = Column(String, nullable=False)
    topic = Column(String, nullable=True)
    instructions = Column(String, nullable=True)
    mode = Column(String, nullable=True)
    status = Column(String, nullable=True)
    common_questions = Column(String, nullable=True)
    question_count = Column(Integer, nullable=True)
    target_minutes = Column(Integer, nullable=True)
    personalized_count = Column(Integer, nullable=True)
    hw_today_pct = Column(Integer, nullable=True)
    hw_improving_pct = Column(Integer, nullable=True)
    hw_past_pct = Column(Integer, nullable=True)
    hw_mastery_pct = Column(Integer, nullable=True)
    hw_difficulty = Column(Integer, nullable=True)
    student_ids = Column(String, nullable=True)
    assigned_date = Column(String, nullable=True)
    due_date = Column(String, nullable=True)
    attempts_allowed = Column(Integer, nullable=True)
    delivery = Column(String, nullable=True)
    ai_grading_approval = Column(Boolean, nullable=True)
    created_at = Column(DateTime(timezone=True), default=datetime.now)
    updated_at = Column(DateTime(timezone=True), default=datetime.now, onupdate=datetime.now)