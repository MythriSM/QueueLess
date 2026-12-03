class ApiError(Exception):
    """Structured API error that avoids leaking internal details."""

    def __init__(
        self,
        message: str,
        status_code: int = 400,
        details: dict | list | None = None,
    ):
        super().__init__(message)
        self.message = message
        self.status_code = status_code
        self.details = details

    def to_dict(self) -> dict:
        payload = {"error": self.message}
        if self.details is not None:
            payload["details"] = self.details
        return payload
