import os
from pathlib import Path


class Settings:
    def __init__(self) -> None:
        self.data_dir = Path(os.getenv("DATA_DIR", Path(__file__).resolve().parents[2] / "data"))
        self.db_path = self.data_dir / "gym.sqlite3"
        self.images_dir = self.data_dir / "images"
        self.static_dir = Path(os.getenv("STATIC_DIR", Path(__file__).resolve().parents[2] / "frontend/dist"))
        self.app_password = os.getenv("APP_PASSWORD", "")
        self.cookie_secure = os.getenv("COOKIE_SECURE", "false").lower() == "true"
        self.session_days = int(os.getenv("SESSION_DAYS", "90"))
