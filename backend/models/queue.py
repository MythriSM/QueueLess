from extensions import PK_TYPE, db
from models.user import iso_utc, utcnow


class Queue(db.Model):
    __tablename__ = "queues"
    __table_args__ = (
        db.UniqueConstraint(
            "service_id", "operating_date", name="uq_queues_service_date"
        ),
        db.Index("idx_queues_date_status", "operating_date", "status"),
    )

    id = db.Column(PK_TYPE, primary_key=True, autoincrement=True)
    service_id = db.Column(
        PK_TYPE,
        db.ForeignKey("services.id", ondelete="RESTRICT", onupdate="CASCADE"),
        nullable=False,
    )
    operating_date = db.Column(db.Date, nullable=False)
    status = db.Column(
        db.Enum("open", "paused", "closed", name="queue_status"),
        nullable=False,
        default="open",
    )
    last_token_seq = db.Column(db.Integer, nullable=False, default=0)
    current_serving_token_id = db.Column(PK_TYPE, nullable=True)
    created_at = db.Column(db.DateTime, nullable=False, default=utcnow)
    updated_at = db.Column(
        db.DateTime, nullable=False, default=utcnow, onupdate=utcnow
    )

    service = db.relationship("Service", back_populates="queues")
    tokens = db.relationship(
        "QueueToken",
        back_populates="queue",
        lazy="dynamic",
        cascade="all, delete-orphan",
    )

    def to_dict(self) -> dict:
        return {
            "id": self.id,
            "service_id": self.service_id,
            "operating_date": self.operating_date.isoformat()
            if self.operating_date
            else None,
            "status": self.status,
            "last_token_seq": self.last_token_seq,
            "current_serving_token_id": self.current_serving_token_id,
            "created_at": iso_utc(self.created_at),
            "updated_at": iso_utc(self.updated_at),
        }
