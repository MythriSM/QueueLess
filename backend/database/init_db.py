import os
import sys
import pymysql
from dotenv import load_dotenv

BACKEND_DIR = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))
sys.path.insert(0, BACKEND_DIR)
load_dotenv(os.path.join(BACKEND_DIR, ".env"))

from app import create_app  # noqa: E402
from extensions import db  # noqa: E402
import models  # noqa: E402, F401


def ensure_mysql_database() -> None:
    if os.getenv("DATABASE_URL", "").startswith("sqlite"):
        return

    host = os.getenv("MYSQL_HOST", "localhost")
    port = int(os.getenv("MYSQL_PORT", "3306"))
    user = os.getenv("MYSQL_USER", "root")
    password = os.getenv("MYSQL_PASSWORD", "")
    database = os.getenv("MYSQL_DATABASE", "queueless_db")

    conn = pymysql.connect(
        host=host,
        port=port,
        user=user,
        password=password,
        charset="utf8mb4",
        autocommit=True,
    )
    try:
        with conn.cursor() as cursor:
            cursor.execute(
                f"CREATE DATABASE IF NOT EXISTS `{database}` "
                "CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;"
            )
    finally:
        conn.close()


def init_database() -> None:
    ensure_mysql_database()
    app = create_app()
    with app.app_context():
        db.create_all()
        print("Database schema initialized successfully.")


if __name__ == "__main__":
    init_database()
