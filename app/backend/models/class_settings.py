from core.database import Base
from datetime import datetime
from sqlalchemy import Boolean, Column, DateTime, Integer, String


class Class_settings(Base):
    __tablename__ = "class_settings"
    __table_args__ = {"extend_existing": True}

    id = Column(Integer, primary_key=True, index=True, autoincrement=True, nullable=False)
    class_name = Column(String, nullable=False)
    default_focus = Column(String, nullable=True)
    guiding_attempts = Column(Integer, nullable=True)
    show_improving_to_students = Column(Boolean, nullable=True)
    hw_today_pct = Column(Integer, nullable=True)
    hw_improving_pct = Column(Integer, nullable=True)
    hw_past_pct = Column(Integer, nullable=True)
    hw_mastery_pct = Column(Integer, nullable=True)
    hw_difficulty = Column(Integer, nullable=True)
    created_at = Column(DateTime(timezone=True), default=datetime.now)
    updated_at = Column(DateTime(timezone=True), default=datetime.now, onupdate=datetime.now)