from flask_jwt_extended import create_access_token
from sqlalchemy.exc import IntegrityError

from extensions import db
from models.user import User
from utils.errors import ApiError
from utils.validators import (
    validate_email,
    validate_full_name,
    validate_password,
    validate_phone,
)


def register_customer(data: dict) -> dict:
    full_name = validate_full_name(data.get("full_name"))
    email = validate_email(data.get("email"))
    password = validate_password(data.get("password"), "Password")
    phone = validate_phone(data.get("phone"))

    if User.query.filter_by(email=email).first():
        raise ApiError("An account with this email already exists.", 409)

    user = User(
        full_name=full_name,
        email=email,
        phone=phone,
        role="customer",
        is_active=True,
    )
    user.set_password(password)

    try:
        db.session.add(user)
        db.session.commit()
    except IntegrityError:
        db.session.rollback()
        raise ApiError("An account with this email already exists.", 409)

    token = create_access_token(
        identity=str(user.id), additional_claims={"role": user.role}
    )
    return {"access_token": token, "user": user.to_dict()}


def authenticate_user(data: dict, required_role: str | None = None) -> dict:
    email = validate_email(data.get("email"))
    password = data.get("password")
    if not isinstance(password, str) or not password:
        raise ApiError("Password is required.", 400)

    user = User.query.filter_by(email=email).first()
    if not user or not user.check_password(password):
        raise ApiError("Invalid email or password.", 401)

    if not user.is_active:
        raise ApiError("This account has been deactivated. Contact support.", 403)

    if required_role and user.role != required_role:
        if required_role == "admin":
            raise ApiError("Administrator account required for this portal.", 403)
        raise ApiError("Please sign in using the administrator portal.", 403)

    token = create_access_token(
        identity=str(user.id), additional_claims={"role": user.role}
    )
    return {"access_token": token, "user": user.to_dict()}


def update_user_profile(user: User, data: dict) -> User:
    if "full_name" in data:
        user.full_name = validate_full_name(data.get("full_name"))
    if "phone" in data:
        user.phone = validate_phone(data.get("phone"))

    if "new_password" in data and data.get("new_password"):
        current_password = data.get("current_password")
        if not current_password or not user.check_password(current_password):
            raise ApiError("Current password is incorrect.", 400)
        new_pw = validate_password(data.get("new_password"), "New password")
        user.set_password(new_pw)

    db.session.commit()
    return user
