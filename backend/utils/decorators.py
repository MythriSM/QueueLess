from functools import wraps
from flask import g
from flask_jwt_extended import get_jwt_identity, verify_jwt_in_request

from extensions import db
from models.user import User
from utils.errors import ApiError


def _load_authenticated_user() -> User:
    verify_jwt_in_request()
    identity = get_jwt_identity()
    try:
        user_id = int(identity)
    except (TypeError, ValueError):
        raise ApiError("Invalid authentication token.", 401)

    user = db.session.get(User, user_id)
    if not user:
        raise ApiError("Authenticated user no longer exists.", 401)
    if not user.is_active:
        raise ApiError("Your account has been deactivated.", 403)

    g.current_user = user
    return user


def auth_required(fn):
    @wraps(fn)
    def wrapper(*args, **kwargs):
        _load_authenticated_user()
        return fn(*args, **kwargs)

    return wrapper


def customer_required(fn):
    @wraps(fn)
    def wrapper(*args, **kwargs):
        user = _load_authenticated_user()
        if user.role != "customer":
            raise ApiError("Customer access required.", 403)
        return fn(*args, **kwargs)

    return wrapper


def admin_required(fn):
    @wraps(fn)
    def wrapper(*args, **kwargs):
        user = _load_authenticated_user()
        if user.role != "admin":
            raise ApiError("Administrator privileges required.", 403)
        return fn(*args, **kwargs)

    return wrapper
