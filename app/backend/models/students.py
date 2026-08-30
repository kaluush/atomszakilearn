from core.database import Base
from datetime import datetime
from sqlalchemy import Boolean, Column, DateTime, Integer, String


class Students(Base):
    __tablename__ = "students"
    __table_args__ = {"extend_existing": True}

    id = Column(Integer, primary_key=True, index=True, autoincrement=True, nullable=False)
    name = Column(String, nullable=False)
    avatar = Column(String, nullable=True)
    grade = Column(String, nullable=True)
    subjects = Column(String, nullable=True)
    login_username = Column(String, nullable=True)
    guiding_attempts = Column(Integer, nullable=True)
    focus_overrides = Column(String, nullable=True)
    show_improving = Column(String, nullable=True)
    parent_link_status = Column(String, nullable=True)
    parent_contact = Column(String, nullable=True)
    created_by_role = Column(String, nullable=True)
    starting_point = Column(String, nullable=True)
    class_id = Column(Integer, index=True, nullable=True)
    hw_mix_override = Column(Boolean, nullable=True)
    hw_today_pct = Column(Integer, nullable=True)
    hw_improving_pct = Column(Integer, nullable=True)
    hw_past_pct = Column(Integer, nullable=True)
    hw_mastery_pct = Column(Integer, nullable=True)
    hw_difficulty = Column(Integer, nullable=True)
    created_at = Column(DateTime(timezone=True), default=datetime.now)
    updated_at = Column(DateTime(timezone=True), default=datetime.now, onupdate=datetime.now)