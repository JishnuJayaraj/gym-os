from sqlalchemy.orm import Session

from . import models as m
from . import schemas as s


def columns(row) -> dict:
    return {c.name: getattr(row, c.name) for c in row.__table__.columns}


def exercise(row: m.Exercise, photos: list[str]) -> dict:
    data = columns(row)
    data["primary"] = sorted(x.muscle_id for x in row.muscles if x.role == "primary")
    data["secondary"] = sorted(x.muscle_id for x in row.muscles if x.role == "secondary")
    data["photos"] = photos
    return data


def template(row: m.WorkoutTemplate) -> dict:
    slots = [s.SlotIn.model_validate({k: getattr(x, k) for k in s.SlotIn.model_fields}).model_dump() for x in row.slots]
    return {**columns(row), "slots": slots}


def program(row: m.Program) -> dict:
    return {**columns(row), "days": [{"weekday": d.weekday, "template_id": d.template_id} for d in row.days]}


def session(row: m.WorkoutSession) -> dict:
    data = s.SessionIn.model_validate(row).model_dump()
    return {**data, "rev": row.rev}


def all_sessions(db: Session) -> list[dict]:
    rows = db.query(m.WorkoutSession).order_by(m.WorkoutSession.started_at.desc())
    return [session(r) for r in rows]
