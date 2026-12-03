import uuid

from extensions import PK_TYPE, db
from models.user import iso_utc, utcnow

TOKEN_STATUSES = (
    "waiting",
    "called",
    "serving",
    "completed",
    "skipped",
    "cancelled",
)
ACTIVE_TOKEN_STATUSES = ("waiting", "called", "serving")


class QueueToken(db.Model):
    __tablename__ = "queue_tokens"
    __table_args__ = (
        db.UniqueConstraint(
            "queue_id", "sequence_number", name="uq_queue_tokens_queue_seq"
        ),
        db.UniqueConstraint(
            "queue_id", "token_number", name="uq_queue_tokens_queue_number"
        ),
        db.Index(
            "idx_queue_tokens_queue_status_seq",
            "queue_id",
            "status",
            "sequence_number",
        ),
        db.Index("idx_queue_tokens_customer_status", "customer_id", "status"),
    )

    id = db.Column(PK_TYPE, primary_key=True, autoincrement=True)
    token_uid = db.Column(
        db.String(36),
        nullable=False,
        unique=True,
        default=lambda: str(uuid.uuid4()),
    )
    queue_id = db.Column(
        PK_TYPE,
        db.ForeignKey("queues.id", ondelete="CASCADE", onupdate="CASCADE"),
        nullable=False,
    )
    service_id = db.Column(
        PK_TYPE,
        db.ForeignKey("services.id", ondelete="RESTRICT", onupdate="CASCADE"),
        nullable=False,
        index=True,
    )
    customer_id = db.Column(
        PK_TYPE,
        db.ForeignKey("users.id", ondelete="CASCADE", onupdate="CASCADE"),
        nullable=False,
    )
    operating_date = db.Column(db.Date, nullable=False, index=True)
    sequence_number = db.Column(db.Integer, nullable=False)
    token_number = db.Column(db.String(32), nullable=False)
    status = db.Column(
        db.Enum(*TOKEN_STATUSES, name="token_status"),
        nullable=False,
        default="waiting",
    )
    notes = db.Column(db.String(500), nullable=True)
    estimated_wait_minutes = db.Column(db.Integer, nullable=False, default=0)

    joined_at = db.Column(db.DateTime, nullable=False, default=utcnow)
    called_at = db.Column(db.DateTime, nullable=True)
    serving_started_at = db.Column(db.DateTime, nullable=True)
    completed_at = db.Column(db.DateTime, nullable=True)
    skipped_at = db.Column(db.DateTime, nullable=True)
    cancelled_at = db.Column(db.DateTime, nullable=True)
    created_at = db.Column(db.DateTime, nullable=False, default=utcnow)
    updated_at = db.Column(
        db.DateTime, nullable=False, default=utcnow, onupdate=utcnow
    )

    queue = db.relationship("Queue", back_populates="tokens")
    service = db.relationship("Service", back_populates="tokens")
    customer = db.relationship("User", back_populates="tokens")

    def to_dict(self) -> dict:
        return {
            "id": self.id,
            "token_uid": self.token_uid,
            "queue_id": self.queue_id,
            "service_id": self.service_id,
            "customer_id": self.customer_id,
            "operating_date": self.operating_date.isoformat()
            if self.operating_date
            else None,
            "sequence_number": self.sequence_number,
            "token_number": self.token_number,
            "status": self.status,
            "notes": self.notes,
            "estimated_wait_minutes": self.estimated_wait_minutes,
            "joined_at": iso_utc(self.joined_at),
            "called_at": iso_utc(self.called_at),
            "serving_started_at": iso_utc(self.serving_started_at),
            "completed_at": iso_utc(self.completed_at),
            "skipped_at": iso_utc(self.skipped_at),
            "cancelled_at": iso_utc(self.cancelled_at),
            "created_at": iso_utc(self.created_at),
            "updated_at": iso_utc(self.updated_at),
        }
