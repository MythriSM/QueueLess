from extensions import PK_TYPE, db
from models.user import iso_utc, utcnow


class Service(db.Model):
    __tablename__ = "services"

    id = db.Column(PK_TYPE, primary_key=True, autoincrement=True)
    name = db.Column(db.String(120), nullable=False, unique=True)
    code = db.Column(db.String(12), nullable=False, unique=True)
    description = db.Column(db.Text, nullable=False)
    average_service_minutes = db.Column(db.Integer, nullable=False, default=10)
    max_daily_tokens = db.Column(db.Integer, nullable=True)
    is_active = db.Column(db.Boolean, nullable=False, default=True, index=True)
    is_accepting_tokens = db.Column(db.Boolean, nullable=False, default=True)
    created_at = db.Column(db.DateTime, nullable=False, default=utcnow)
    updated_at = db.Column(
        db.DateTime, nullable=False, default=utcnow, onupdate=utcnow
    )

    queues = db.relationship(
        "Queue", back_populates="service", lazy="dynamic"
    )
    tokens = db.relationship(
        "QueueToken", back_populates="service", lazy="dynamic"
    )

    def to_dict(self) -> dict:
        return {
            "id": self.id,
            "name": self.name,
            "code": self.code,
            "description": self.description,
            "average_service_minutes": self.average_service_minutes,
            "max_daily_tokens": self.max_daily_tokens,
            "is_active": self.is_active,
            "is_accepting_tokens": self.is_accepting_tokens,
            "created_at": iso_utc(self.created_at),
            "updated_at": iso_utc(self.updated_at),
        }
