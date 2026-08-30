from core.database import Base
from datetime import datetime
from sqlalchemy import Column, DateTime, Integer, String


class Activity_logs(Base):
    __tablename__ = "activity_logs"
    __table_args__ = {"extend_existing": True}

    id = Column(Integer, primary_key=True, index=True, autoincrement=True, nullable=False)
    user_id = Column(String, index=True, nullable=False)
    student_id = Column(Integer, index=True, nullable=False)
    subject = Column(String, nullable=True)
    topic = Column(String, nullable=True)
    kind = Column(String, nullable=True)
    detail = Column(String, nullable=True)
    day_label = Column(String, nullable=True)
    time_of_day = Column(String, nullable=True)
    clock = Column(String, nullable=True)
    minutes = Column(Integer, nullable=True)
    regenerations = Column(Integer, nullable=True)
    created_at = Column(DateTime(timezone=True), default=datetime.now)
    updated_at = Column(DateTime(timezone=True), default=datetime.now, onupdate=datetime.now)