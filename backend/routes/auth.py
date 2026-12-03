from flask import Blueprint, g, jsonify, request

from services.auth_service import (
    authenticate_user,
    register_customer,
    update_user_profile,
)
from utils.decorators import auth_required
from utils.validators import require_json_body

auth_bp = Blueprint("auth", __name__, url_prefix="/api/auth")


@auth_bp.post("/register")
def register():
    data = require_json_body(request.get_json(silent=True))
    result = register_customer(data)
    return jsonify(result), 201


@auth_bp.post("/login")
def customer_login():
    data = require_json_body(request.get_json(silent=True))
    result = authenticate_user(data, required_role="customer")
    return jsonify(result), 200


@auth_bp.post("/admin/login")
def admin_login():
    data = require_json_body(request.get_json(silent=True))
    result = authenticate_user(data, required_role="admin")
    return jsonify(result), 200


@auth_bp.get("/me")
@auth_required
def get_me():
    return jsonify({"user": g.current_user.to_dict()}), 200


@auth_bp.put("/profile")
@auth_required
def update_profile():
    data = require_json_body(request.get_json(silent=True))
    user = update_user_profile(g.current_user, data)
    return jsonify(
        {"message": "Profile updated successfully.", "user": user.to_dict()}
    ), 200


@auth_bp.post("/logout")
@auth_required
def logout():
    return jsonify({"message": "Logged out successfully."}), 200
