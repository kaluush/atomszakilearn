from core.database import Base
from datetime import datetime
from sqlalchemy import Boolean, Column, DateTime, Integer, String


class Isbar_skills(Base):
    __tablename__ = "isbar_skills"
    __table_args__ = {"extend_existing": True}

    id = Column(Integer, primary_key=True, index=True, autoincrement=True, nullable=False)
    user_id = Column(String, index=True, nullable=False)
    goal_id = Column(Integer, index=True, nullable=False)
    position = Column(Integer, nullable=True)
    level = Column(Integer, nullable=True)
    title = Column(String, nullable=False)
    concept = Column(String, nullable=True)
    topic_id = Column(String, index=True, nullable=True)
    minutes_estimate = Column(Integer, nullable=True)
    status = Column(String, nullable=True)
    attempts = Column(Integer, nullable=True)
    hints_used = Column(Integer, nullable=True)
    mastered_day = Column(String, nullable=True)
    review_stage = Column(Integer, nullable=True)
    next_review_day = Column(String, nullable=True)
    retained_count = Column(Integer, nullable=True)
    failed_reviews = Column(Integer, nullable=True)
    seen_prompts = Column(String, nullable=True)
    stuck_rounds = Column(Integer, nullable=True)
    explanation_flagged = Column(Boolean, nullable=True)
    created_at = Column(DateTime(timezone=True), default=datetime.now)
    updated_at = Column(DateTime(timezone=True), default=datetime.now, onupdate=datetime.now)