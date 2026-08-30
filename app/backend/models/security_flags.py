from core.database import Base
from datetime import datetime
from sqlalchemy import Column, DateTime, Integer, String


class Security_flags(Base):
    __tablename__ = "security_flags"
    __table_args__ = {"extend_existing": True}

    id = Column(Integer, primary_key=True, index=True, autoincrement=True, nullable=False)
    profile_id = Column(Integer, index=True, nullable=False)
    kind = Column(String, nullable=False)
    occurrences = Column(Integer, nullable=True)
    window_label = Column(String, nullable=True)
    status = Column(String, nullable=True)
    detail = Column(String, nullable=True)
    reviewed_by = Column(String, nullable=True)
    review_note = Column(String, nullable=True)
    created_at = Column(DateTime(timezone=True), default=datetime.now)
    updated_at = Column(DateTime(timezone=True), default=datetime.now, onupdate=datetime.now)