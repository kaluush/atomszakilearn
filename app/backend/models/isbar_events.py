from core.database import Base
from datetime import datetime
from sqlalchemy import Column, DateTime, Integer, String


class Isbar_events(Base):
    __tablename__ = "isbar_events"
    __table_args__ = {"extend_existing": True}

    id = Column(Integer, primary_key=True, index=True, autoincrement=True, nullable=False)
    user_id = Column(String, index=True, nullable=False)
    learner_id = Column(Integer, index=True, nullable=True)
    goal_id = Column(Integer, index=True, nullable=True)
    skill_id = Column(Integer, index=True, nullable=True)
    concept = Column(String, nullable=True)
    kind = Column(String, nullable=False)
    outcome = Column(String, nullable=True)
    detail = Column(String, nullable=True)
    minutes = Column(Integer, nullable=True)
    day = Column(String, nullable=True)
    created_at = Column(DateTime(timezone=True), default=datetime.now)
    updated_at = Column(DateTime(timezone=True), default=datetime.now, onupdate=datetime.now)