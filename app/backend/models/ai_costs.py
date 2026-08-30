from core.database import Base
from datetime import datetime
from sqlalchemy import Column, DateTime, Float, Integer, String


class Ai_costs(Base):
    __tablename__ = "ai_costs"
    __table_args__ = {"extend_existing": True}

    id = Column(Integer, primary_key=True, index=True, autoincrement=True, nullable=False)
    feature = Column(String, nullable=False)
    model = Column(String, nullable=True)
    day = Column(String, nullable=False)
    calls = Column(Integer, nullable=True)
    tokens = Column(Integer, nullable=True)
    cost_usd = Column(Float, nullable=False)
    created_at = Column(DateTime(timezone=True), default=datetime.now)
    updated_at = Column(DateTime(timezone=True), default=datetime.now, onupdate=datetime.now)