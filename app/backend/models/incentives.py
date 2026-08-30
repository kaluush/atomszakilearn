from core.database import Base
from datetime import datetime
from sqlalchemy import Boolean, Column, DateTime, Integer, String


class Incentives(Base):
    __tablename__ = "incentives"
    __table_args__ = {"extend_existing": True}

    id = Column(Integer, primary_key=True, index=True, autoincrement=True, nullable=False)
    user_id = Column(String, index=True, nullable=False)
    student_id = Column(Integer, index=True, nullable=True)
    owner_role = Column(String, nullable=True)
    kind = Column(String, nullable=True)
    goal = Column(String, nullable=False)
    incentive = Column(String, nullable=False)
    effort_based = Column(Boolean, nullable=True)
    active = Column(Boolean, nullable=True)
    created_at = Column(DateTime(timezone=True), default=datetime.now)
    updated_at = Column(DateTime(timezone=True), default=datetime.now, onupdate=datetime.now)