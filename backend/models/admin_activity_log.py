from extensions import PK_TYPE, db
from models.user import iso_utc, utcnow


class AdminActivityLog(db.Model):
    __tablename__ = "admin_activity_logs"

    id = db.Column(PK_TYPE, primary_key=True, autoincrement=True)
    admin_id = db.Column(
        PK_TYPE,
        db.ForeignKey("users.id", ondelete="CASCADE", onupdate="CASCADE"),
        nullable=False,
        index=True,
    )
    action = db.Column(db.String(64), nullable=False, index=True)
    target_type = db.Column(db.String(40), nullable=False)
    target_id = db.Column(PK_TYPE, nullable=True)
    details = db.Column(db.Text, nullable=True)
    created_at = db.Column(db.DateTime, nullable=False, default=utcnow, index=True)

    admin = db.relationship("User", back_populates="activity_logs")

    def to_dict(self) -> dict:
        return {
            "id": self.id,
            "admin_id": self.admin_id,
            "admin_name": self.admin.full_name if self.admin else None,
            "action": self.action,
            "target_type": self.target_type,
            "target_id": self.target_id,
            "details": self.details,
            "created_at": iso_utc(self.created_at),
        }
