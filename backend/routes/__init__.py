from routes.admin import admin_bp
from routes.auth import auth_bp
from routes.customer import customer_bp
from routes.public import public_bp

__all__ = ["public_bp", "auth_bp", "customer_bp", "admin_bp"]
