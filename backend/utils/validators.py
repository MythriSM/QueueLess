import re
from utils.errors import ApiError

EMAIL_REGEX = re.compile(r"^[^@\s]+@[^@\s]+\.[^@\s]+$")
SERVICE_CODE_REGEX = re.compile(r"^[A-Z0-9]{2,12}$")
PHONE_REGEX = re.compile(r"^[+\d\s().-]{7,30}$")


def require_json_body(data) -> dict:
    if not isinstance(data, dict):
        raise ApiError("Request body must be a valid JSON object.", 400)
    return data


def validate_email(email: str | None) -> str:
    value = (email or "").strip().lower()
    if not value or len(value) > 191 or not EMAIL_REGEX.match(value):
        raise ApiError("Please provide a valid email address.", 400)
    return value


def validate_password(password: str | None, field_name: str = "Password") -> str:
    if not isinstance(password, str) or len(password) < 8:
        raise ApiError(f"{field_name} must be at least 8 characters long.", 400)
    if len(password) > 128:
        raise ApiError(f"{field_name} cannot exceed 128 characters.", 400)
    return password


def validate_full_name(name: str | None) -> str:
    value = (name or "").strip()
    if len(value) < 2 or len(value) > 120:
        raise ApiError("Full name must be between 2 and 120 characters.", 400)
    return value


def validate_phone(phone: str | None) -> str | None:
    if phone is None:
        return None
    value = phone.strip()
    if not value:
        return None
    if not PHONE_REGEX.match(value):
        raise ApiError("Please provide a valid phone number.", 400)
    return value


def validate_service_payload(data: dict, partial: bool = False) -> dict:
    cleaned = {}

    if not partial or "name" in data:
        name = (data.get("name") or "").strip()
        if len(name) < 2 or len(name) > 120:
            raise ApiError("Service name must be between 2 and 120 characters.", 400)
        cleaned["name"] = name

    if not partial or "code" in data:
        code = (data.get("code") or "").strip().upper()
        if not SERVICE_CODE_REGEX.match(code):
            raise ApiError(
                "Service code must be 2 to 12 uppercase letters or numbers (e.g., GEN, BIL).",
                400,
            )
        cleaned["code"] = code

    if not partial or "description" in data:
        description = (data.get("description") or "").strip()
        if len(description) < 5 or len(description) > 2000:
            raise ApiError(
                "Service description must be between 5 and 2000 characters.", 400
            )
        cleaned["description"] = description

    if not partial or "average_service_minutes" in data:
        raw_avg = data.get("average_service_minutes", 10)
        try:
            avg = int(raw_avg)
        except (TypeError, ValueError):
            raise ApiError("Average service duration must be a valid integer.", 400)
        if avg < 1 or avg > 240:
            raise ApiError(
                "Average service duration must be between 1 and 240 minutes.", 400
            )
        cleaned["average_service_minutes"] = avg

    if "max_daily_tokens" in data:
        raw_max = data.get("max_daily_tokens")
        if raw_max is None or raw_max == "":
            cleaned["max_daily_tokens"] = None
        else:
            try:
                max_tokens = int(raw_max)
            except (TypeError, ValueError):
                raise ApiError("Max daily tokens must be an integer or empty.", 400)
            if max_tokens < 1 or max_tokens > 10000:
                raise ApiError(
                    "Max daily tokens must be between 1 and 10000.", 400
                )
            cleaned["max_daily_tokens"] = max_tokens

    if "is_active" in data:
        if not isinstance(data["is_active"], bool):
            raise ApiError("is_active must be a boolean.", 400)
        cleaned["is_active"] = data["is_active"]

    if "is_accepting_tokens" in data:
        if not isinstance(data["is_accepting_tokens"], bool):
            raise ApiError("is_accepting_tokens must be a boolean.", 400)
        cleaned["is_accepting_tokens"] = data["is_accepting_tokens"]

    return cleaned
