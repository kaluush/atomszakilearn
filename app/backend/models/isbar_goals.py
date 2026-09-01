from core.database import Base
from datetime import datetime
from sqlalchemy import Column, DateTime, Integer, String


class Isbar_goals(Base):
    __tablename__ = "isbar_goals"
    __table_args__ = {"extend_existing": True}

    id = Column(Integer, primary_key=True, index=True, autoincrement=True, nullable=False)
    user_id = Column(String, index=True, nullable=False)
    learner_id = Column(Integer, index=True, nullable=True)
    subject = Column(String, nullable=True)
    topic_id = Column(String, index=True, nullable=True)
    goal_text = Column(String, nullable=False)
    status = Column(String, nullable=True)
    current_level = Column(Integer, nullable=True)
    start_skill = Column(String, nullable=True)
    known_skills = Column(String, nullable=True)
    weak_skills = Column(String, nullable=True)
    gap_skills = Column(String, nullable=True)
    path_status = Column(String, nullable=True)
    created_day = Column(String, nullable=True)
    created_at = Column(DateTime(timezone=True), default=datetime.now)
    updated_at = Column(DateTime(timezone=True), default=datetime.now, onupdate=datetime.now)