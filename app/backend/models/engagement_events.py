from core.database import Base
from datetime import datetime
from sqlalchemy import Column, DateTime, Integer, String


class Engagement_events(Base):
    __tablename__ = "engagement_events"
    __table_args__ = {"extend_existing": True}

    id = Column(Integer, primary_key=True, index=True, autoincrement=True, nullable=False)
    profile_id = Column(Integer, index=True, nullable=False)
    role = Column(String, nullable=False)
    area = Column(String, nullable=False)
    subject = Column(String, nullable=True)
    topic = Column(String, nullable=True)
    minutes = Column(Integer, nullable=True)
    interface_language = Column(String, nullable=True)
    day = Column(String, nullable=False)
    created_at = Column(DateTime(timezone=True), default=datetime.now)
    updated_at = Column(DateTime(timezone=True), default=datetime.now, onupdate=datetime.now)