from fastapi import APIRouter, Depends, HTTPException, Request, Response

from .. import models as m
from .. import schemas as s
from .. import security
from .deps import get_db, require_user

router = APIRouter(prefix="/api/auth")


@router.get("/status")
def status(request: Request, db=Depends(get_db)):
    return {"configured": db.get(m.Auth, 1) is not None, "logged_in": security.is_logged_in(db, request)}


def _login(request: Request, response: Response, db):
    cfg = request.app.state.settings
    security.start_session(db, response, cfg.session_days, cfg.cookie_secure)


@router.post("/setup")
def setup(body: s.Password, request: Request, response: Response, db=Depends(get_db)):
    if db.get(m.Auth, 1) is not None:
        raise HTTPException(409, "A password is already set.")
    db.add(m.Auth(id=1, password_hash=security.hash_password(body.password)))
    db.commit()
    _login(request, response, db)
    return {"ok": True}


@router.post("/login")
def login(body: s.Password, request: Request, response: Response, db=Depends(get_db)):
    throttle = request.app.state.throttle
    throttle.check()
    row = db.get(m.Auth, 1)
    if row is None or not security.verify_password(body.password, row.password_hash):
        throttle.fail()
        raise HTTPException(401, "Wrong password.")
    _login(request, response, db)
    return {"ok": True}


@router.post("/logout")
def logout(request: Request, response: Response, db=Depends(get_db)):
    security.end_session(db, request, response)
    return {"ok": True}


@router.post("/password", dependencies=[Depends(require_user)])
def change_password(body: s.PasswordChange, request: Request, response: Response, db=Depends(get_db)):
    row = db.get(m.Auth, 1)
    if not security.verify_password(body.current, row.password_hash):
        raise HTTPException(403, "Current password is wrong.")
    row.password_hash = security.hash_password(body.new)
    db.query(m.AuthToken).delete()
    db.commit()
    _login(request, response, db)
    return {"ok": True}
