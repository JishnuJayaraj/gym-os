"""A workout is synced as one document with a revision number.

The phone keeps the whole session and PUTs it with the revision it last saw. A retry of the same
content is accepted, a change on top of a stale revision is a 409 with the server copy."""

from fastapi import APIRouter, Depends, HTTPException
from fastapi.responses import JSONResponse

from .. import models as m
from .. import schemas as s
from .. import serialize
from .deps import get_db, require_user

router = APIRouter(prefix="/api/sessions", dependencies=[Depends(require_user)])


def _write(row: m.WorkoutSession, body: s.SessionIn) -> None:
    for key, value in body.model_dump(exclude={"id", "exercises"}).items():
        setattr(row, key, value)
    row.exercises = [
        m.SessionExercise(
            position=i,
            **ex.model_dump(exclude={"sets"}),
            sets=[m.WorkoutSet(position=j, **st.model_dump()) for j, st in enumerate(ex.sets)],
        )
        for i, ex in enumerate(body.exercises)
    ]


@router.put("/{session_id}")
def put_session(session_id: str, body: s.SessionPut, db=Depends(get_db)):
    doc = body.session
    if doc.id != session_id:
        raise HTTPException(422, "Session id does not match.")
    if db.get(m.DeletedSession, session_id):
        if not body.force:
            raise HTTPException(410, "This workout was deleted.")
        db.query(m.DeletedSession).filter_by(id=session_id).delete()
    unknown = [e.exercise_id for e in doc.exercises if db.get(m.Exercise, e.exercise_id) is None]
    if unknown:
        raise HTTPException(422, f"Unknown exercise: {', '.join(unknown)}")

    row = db.get(m.WorkoutSession, session_id)
    if row is None:
        row = m.WorkoutSession(id=session_id, rev=0)
        db.add(row)
    else:
        current = serialize.session(row)
        rev = current.pop("rev")
        if current == doc.model_dump():
            return {"rev": rev}
        if body.base_rev != rev and not body.force:
            return JSONResponse({"detail": "Changed elsewhere.", "server": {**current, "rev": rev}}, status_code=409)
    _write(row, doc)
    row.rev += 1
    db.commit()
    return {"rev": row.rev}


def _delete(db, session_id: str) -> None:
    row = db.get(m.WorkoutSession, session_id)
    if row:
        db.delete(row)
    db.merge(m.DeletedSession(id=session_id))


@router.delete("/{session_id}")
def delete_session(session_id: str, db=Depends(get_db)):
    _delete(db, session_id)
    db.commit()
    return {"ok": True}


@router.delete("")
def delete_before(before: str, db=Depends(get_db)):
    """Deletes completed workouts that started before the given date (YYYY-MM-DD)."""
    if len(before) != 10:
        raise HTTPException(422, "Use a date like 2026-01-31.")
    ids = [r.id for r in db.query(m.WorkoutSession).filter(
        m.WorkoutSession.started_at < before, m.WorkoutSession.status == "completed")]
    for session_id in ids:
        _delete(db, session_id)
    db.commit()
    return {"deleted": len(ids)}
