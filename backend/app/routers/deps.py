from fastapi import Depends, HTTPException, Request


def get_db(request: Request):
    with request.app.state.sessions() as db:
        yield db


def require_user(request: Request, db=Depends(get_db)):
    from ..security import is_logged_in

    if not is_logged_in(db, request):
        raise HTTPException(401, "Please sign in.")
