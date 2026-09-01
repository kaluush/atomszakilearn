from core.database import Base
from datetime import datetime
from sqlalchemy import Boolean, Column, DateTime, Integer, String


class Homework_versions(Base):
    __tablename__ = "homework_versions"
    __table_args__ = {"extend_existing": True}

    id = Column(Integer, primary_key=True, index=True, autoincrement=True, nullable=False)
    homework_id = Column(Integer, index=True, nullable=False)
    student_id = Column(Integer, index=True, nullable=False)
    questions = Column(String, nullable=True)
    status = Column(String, nullable=True)
    answers = Column(String, nullable=True)
    score = Column(Integer, nullable=True)
    total = Column(Integer, nullable=True)
    attempt_no = Column(Integer, nullable=True)
    session_count = Column(Integer, nullable=True)
    active_minutes = Column(Integer, nullable=True)
    revision_count = Column(Integer, nullable=True)
    teacher_feedback = Column(String, nullable=True)
    entered_on_paper = Column(Boolean, nullable=True)
    submitted_at = Column(String, nullable=True)
    gen_error = Column(String, nullable=True)
    created_at = Column(DateTime(timezone=True), default=datetime.now)
    updated_at = Column(DateTime(timezone=True), default=datetime.now, onupdate=datetime.now)