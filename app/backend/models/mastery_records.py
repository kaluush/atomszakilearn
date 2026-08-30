from core.database import Base
from datetime import datetime
from sqlalchemy import Boolean, Column, DateTime, Integer, String


class Mastery_records(Base):
    __tablename__ = "mastery_records"
    __table_args__ = {"extend_existing": True}

    id = Column(Integer, primary_key=True, index=True, autoincrement=True, nullable=False)
    user_id = Column(String, index=True, nullable=False)
    student_id = Column(Integer, index=True, nullable=False)
    subject = Column(String, nullable=True)
    topic = Column(String, nullable=False)
    status = Column(String, nullable=True)
    correct_count = Column(Integer, nullable=True)
    attempt_count = Column(Integer, nullable=True)
    best_streak = Column(Integer, nullable=True)
    mastered_via_self_practice = Column(Boolean, nullable=True)
    counts_toward_official = Column(Boolean, nullable=True)
    last_concept_missed = Column(String, nullable=True)
    created_at = Column(DateTime(timezone=True), default=datetime.now)
    updated_at = Column(DateTime(timezone=True), default=datetime.now, onupdate=datetime.now)