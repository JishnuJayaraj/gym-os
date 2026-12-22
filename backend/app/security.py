import hashlib
import hmac
import secrets
import time

from fastapi import HTTPException, Request, Response
from sqlalchemy.orm import Session

from . import models as m

COOKIE = "gym_session"
_N, _R, _P = 2**14, 8, 1


def hash_password(password: str) -> str:
    salt = secrets.token_bytes(16)
    digest = hashlib.scrypt(password.encode(), salt=salt, n=_N, r=_R, p=_P)
    return f"scrypt${salt.hex()}${digest.hex()}"


def verify_password(password: str, stored: str) -> bool:
    _, salt, digest = stored.split("$")
    actual = hashlib.scrypt(password.encode(), salt=bytes.fromhex(salt), n=_N, r=_R, p=_P)
    return hmac.compare_digest(actual.hex(), digest)


def _digest(token: str) -> str:
    return hashlib.sha256(token.encode()).hexdigest()


class LoginThrottle:
    """At most 10 wrong passwords per 5 minutes (single-user app, so global)."""

    def __init__(self) -> None:
        self.failures: list[float] = []

    def check(self) -> None:
        cutoff = time.time() - 300
        self.failures = [t for t in self.failures if t > cutoff]
        if len(self.failures) >= 10:
            raise HTTPException(429, "Too many attempts. Try again in a few minutes.")

    def fail(self) -> None:
        self.failures.append(time.time())


def start_session(db: Session, response: Response, days: int, secure: bool) -> None:
    token = secrets.token_urlsafe(32)
    db.query(m.AuthToken).filter(m.AuthToken.expires_at < time.time()).delete()
    db.add(m.AuthToken(token_hash=_digest(token), expires_at=time.time() + days * 86400))
    db.commit()
    response.set_cookie(COOKIE, token, max_age=days * 86400, httponly=True, samesite="strict", secure=secure, path="/")


def end_session(db: Session, request: Request, response: Response) -> None:
    token = request.cookies.get(COOKIE)
    if token:
        db.query(m.AuthToken).filter_by(token_hash=_digest(token)).delete()
        db.commit()
    response.delete_cookie(COOKIE, path="/")


def is_logged_in(db: Session, request: Request) -> bool:
    token = request.cookies.get(COOKIE)
    if not token:
        return False
    row = db.get(m.AuthToken, _digest(token))
    return row is not None and row.expires_at > time.time()
