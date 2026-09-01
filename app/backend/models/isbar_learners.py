from core.database import Base
from datetime import datetime
from sqlalchemy import Boolean, Column, DateTime, Integer, String


class Isbar_learners(Base):
    __tablename__ = "isbar_learners"
    __table_args__ = {"extend_existing": True}

    id = Column(Integer, primary_key=True, index=True, autoincrement=True, nullable=False)
    user_id = Column(String, index=True, nullable=False)
    display_name = Column(String, nullable=False)
    language = Column(String, nullable=True)
    session_pref = Column(Integer, nullable=True)
    subscription_status = Column(String, nullable=True)
    trial_start_day = Column(String, nullable=True)
    first_goal_day = Column(String, nullable=True)
    last_active_day = Column(String, nullable=True)
    needs_support = Column(Boolean, nullable=True)
    created_at = Column(DateTime(timezone=True), default=datetime.now)
    updated_at = Column(DateTime(timezone=True), default=datetime.now, onupdate=datetime.now)