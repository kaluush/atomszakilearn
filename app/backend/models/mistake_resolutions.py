from core.database import Base
from datetime import datetime
from sqlalchemy import Column, DateTime, Integer, String


class Mistake_resolutions(Base):
    __tablename__ = "mistake_resolutions"
    __table_args__ = {"extend_existing": True}

    id = Column(Integer, primary_key=True, index=True, autoincrement=True, nullable=False)
    student_id = Column(Integer, index=True, nullable=False)
    concept = Column(String, nullable=False)
    subject = Column(String, nullable=True)
    misses_at_resolution = Column(Integer, nullable=True)
    occurrence = Column(Integer, nullable=True)
    note = Column(String, nullable=True)
    created_at = Column(DateTime(timezone=True), default=datetime.now)
    updated_at = Column(DateTime(timezone=True), default=datetime.now, onupdate=datetime.now)