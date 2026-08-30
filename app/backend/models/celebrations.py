from core.database import Base
from datetime import datetime
from sqlalchemy import Boolean, Column, DateTime, Integer, String


class Celebrations(Base):
    __tablename__ = "celebrations"
    __table_args__ = {"extend_existing": True}

    id = Column(Integer, primary_key=True, index=True, autoincrement=True, nullable=False)
    user_id = Column(String, index=True, nullable=False)
    student_id = Column(Integer, index=True, nullable=False)
    subject = Column(String, nullable=True)
    topic = Column(String, nullable=True)
    kind = Column(String, nullable=False)
    message = Column(String, nullable=True)
    from_role = Column(String, nullable=True)
    ai_drafted = Column(Boolean, nullable=True)
    seen_by_student = Column(Boolean, nullable=True)
    public_shoutout = Column(Boolean, nullable=True)
    hide_score = Column(Boolean, nullable=True)
    created_at = Column(DateTime(timezone=True), default=datetime.now)
    updated_at = Column(DateTime(timezone=True), default=datetime.now, onupdate=datetime.now)