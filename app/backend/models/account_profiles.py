from core.database import Base
from datetime import datetime
from sqlalchemy import Boolean, Column, DateTime, Integer, String


class Account_profiles(Base):
    __tablename__ = "account_profiles"
    __table_args__ = {"extend_existing": True}

    id = Column(Integer, primary_key=True, index=True, autoincrement=True, nullable=False)
    display_name = Column(String, nullable=False)
    email = Column(String, nullable=True)
    role = Column(String, nullable=False)
    account_status = Column(String, nullable=True)
    teacher_verified = Column(Boolean, nullable=True)
    interface_language = Column(String, nullable=True)
    acquisition_channel = Column(String, nullable=True)
    campaign = Column(String, nullable=True)
    region = Column(String, nullable=True)
    signup_day = Column(String, nullable=True)
    last_active_day = Column(String, nullable=True)
    linked_student_id = Column(Integer, index=True, nullable=True)
    status_reason = Column(String, nullable=True)
    created_at = Column(DateTime(timezone=True), default=datetime.now)
    updated_at = Column(DateTime(timezone=True), default=datetime.now, onupdate=datetime.now)