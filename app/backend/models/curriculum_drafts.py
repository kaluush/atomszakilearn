from core.database import Base
from datetime import datetime
from sqlalchemy import Boolean, Column, DateTime, Integer, String


class Curriculum_drafts(Base):
    __tablename__ = "curriculum_drafts"
    __table_args__ = {"extend_existing": True}

    id = Column(Integer, primary_key=True, index=True, autoincrement=True, nullable=False)
    subject = Column(String, nullable=False)
    topic = Column(String, nullable=False)
    concept = Column(String, nullable=False)
    sequence_order = Column(Integer, nullable=True)
    draft_body = Column(String, nullable=True)
    rationale = Column(String, nullable=True)
    status = Column(String, nullable=True)
    live = Column(Boolean, nullable=True)
    reviewed_by = Column(String, nullable=True)
    reviewer_note = Column(String, nullable=True)
    ai_model = Column(String, nullable=True)
    learners_stuck = Column(Integer, nullable=True)
    created_at = Column(DateTime(timezone=True), default=datetime.now)
    updated_at = Column(DateTime(timezone=True), default=datetime.now, onupdate=datetime.now)