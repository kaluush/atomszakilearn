from core.database import Base
from datetime import datetime
from sqlalchemy import Boolean, Column, DateTime, Integer, String


class Exam_attempts(Base):
    __tablename__ = "exam_attempts"
    __table_args__ = {"extend_existing": True}

    id = Column(Integer, primary_key=True, index=True, autoincrement=True, nullable=False)
    user_id = Column(String, index=True, nullable=False)
    exam_id = Column(Integer, index=True, nullable=True)
    student_id = Column(Integer, index=True, nullable=False)
    subject = Column(String, nullable=True)
    topic = Column(String, nullable=True)
    concept = Column(String, nullable=True)
    question_index = Column(Integer, nullable=True)
    question = Column(String, nullable=True)
    student_answer = Column(String, nullable=True)
    correct_answer = Column(String, nullable=True)
    is_correct = Column(Boolean, nullable=True)
    feedback = Column(String, nullable=True)
    guiding_rounds = Column(Integer, nullable=True)
    resolved_after_tutoring = Column(Boolean, nullable=True)
    created_at = Column(DateTime(timezone=True), default=datetime.now)
    updated_at = Column(DateTime(timezone=True), default=datetime.now, onupdate=datetime.now)