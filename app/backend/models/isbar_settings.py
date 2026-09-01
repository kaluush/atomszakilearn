from core.database import Base
from datetime import datetime
from sqlalchemy import Boolean, Column, DateTime, Integer, String


class Isbar_settings(Base):
    __tablename__ = "isbar_settings"
    __table_args__ = {"extend_existing": True}

    id = Column(Integer, primary_key=True, index=True, autoincrement=True, nullable=False)
    review_intervals = Column(String, nullable=False)
    absence_light_days = Column(Integer, nullable=True)
    absence_strong_days = Column(Integer, nullable=True)
    retention_alert_pct = Column(Integer, nullable=True)
    support_alert_count = Column(Integer, nullable=True)
    confusion_alert_count = Column(Integer, nullable=True)
    languages = Column(String, nullable=True)
    billing_enabled = Column(Boolean, nullable=True)
    pricing_mode = Column(String, nullable=True)
    trial_days = Column(Integer, nullable=True)
    price_cents = Column(Integer, nullable=True)
    currency = Column(String, nullable=True)
    created_at = Column(DateTime(timezone=True), default=datetime.now)
    updated_at = Column(DateTime(timezone=True), default=datetime.now, onupdate=datetime.now)