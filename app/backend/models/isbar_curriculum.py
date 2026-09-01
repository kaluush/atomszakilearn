from core.database import Base
from datetime import datetime
from sqlalchemy import Boolean, Column, DateTime, Integer, String


class Isbar_curriculum(Base):
    __tablename__ = "isbar_curriculum"
    __table_args__ = {"extend_existing": True}

    id = Column(Integer, primary_key=True, index=True, autoincrement=True, nullable=False)
    goal_key = Column(String, nullable=False)
    subject = Column(String, nullable=True)
    topic_id = Column(String, index=True, nullable=True)
    position = Column(Integer, nullable=True)
    level = Column(Integer, nullable=True)
    title = Column(String, nullable=False)
    concept = Column(String, nullable=True)
    minutes_estimate = Column(Integer, nullable=True)
    teacher_note = Column(String, nullable=True)
    status = Column(String, nullable=True)
    flagged = Column(Boolean, nullable=True)
    reviewed_by = Column(String, nullable=True)
    reviewed_day = Column(String, nullable=True)
    created_at = Column(DateTime(timezone=True), default=datetime.now)
    updated_at = Column(DateTime(timezone=True), default=datetime.now, onupdate=datetime.now)