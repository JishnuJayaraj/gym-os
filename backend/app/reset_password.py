"""Forgot the password?  docker compose exec app python -m app.reset_password"""

from . import models as m
from .config import Settings
from .db import make_engine, make_sessionmaker

with make_sessionmaker(make_engine(Settings().db_path))() as db:
    db.query(m.AuthToken).delete()
    db.query(m.Auth).delete()
    db.commit()
print("Password removed. Open the app and choose a new one.")
