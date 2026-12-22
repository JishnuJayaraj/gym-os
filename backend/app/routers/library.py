"""Bootstrap, exercises, equipment, templates, programs and settings."""

import re
import uuid

from fastapi import APIRouter, Depends, HTTPException, Request
from fastapi.responses import FileResponse

from .. import models as m
from .. import schemas as s
from .. import serialize
from .deps import get_db, require_user

router = APIRouter(prefix="/api", dependencies=[Depends(require_user)])


def _new_id(name: str) -> str:
    return f"{re.sub(r'[^a-z0-9]+', '-', name.lower()).strip('-')[:40] or 'item'}-{uuid.uuid4().hex[:6]}"


def _photos(request: Request, ref: str) -> list[str]:
    folder = request.app.state.settings.images_dir / ref
    if not ref or not folder.is_dir():
        return []
    return [f"/api/images/{ref}/{p.name}" for p in sorted(folder.glob("*.jpg"))]


def _settings(db) -> s.AppSettings:
    row = db.get(m.Preference, "settings")
    return s.AppSettings.model_validate(row.value if row else {})


@router.get("/bootstrap")
def bootstrap(request: Request, db=Depends(get_db)):
    return {
        "settings": _settings(db).model_dump(),
        "muscles": [serialize.columns(x) for x in db.query(m.MuscleGroup)],
        "equipment_types": [serialize.columns(x) for x in db.query(m.EquipmentType)],
        "exercises": [serialize.exercise(x, _photos(request, x.source_ref)) for x in db.query(m.Exercise).order_by(m.Exercise.name)],
        "equipment": [serialize.columns(x) for x in db.query(m.EquipmentInstance).order_by(m.EquipmentInstance.name)],
        "templates": [serialize.template(x) for x in db.query(m.WorkoutTemplate).order_by(m.WorkoutTemplate.name)],
        "programs": [serialize.program(x) for x in db.query(m.Program).order_by(m.Program.name)],
        "sessions": serialize.all_sessions(db),
    }


@router.get("/images/{ref}/{filename}")
def image(ref: str, filename: str, request: Request):
    root = request.app.state.settings.images_dir.resolve()
    path = (root / ref / filename).resolve()
    if not path.is_relative_to(root) or not path.is_file():
        raise HTTPException(404)
    return FileResponse(path)


@router.put("/settings")
def put_settings(body: s.AppSettings, db=Depends(get_db)):
    db.merge(m.Preference(key="settings", value=body.model_dump()))
    db.commit()
    return body


def _check_exercises(db, ids) -> None:
    unknown = [i for i in set(ids) if db.get(m.Exercise, i) is None]
    if unknown:
        raise HTTPException(422, f"Unknown exercise: {', '.join(sorted(unknown))}")


def _apply_exercise(db, row: m.Exercise, body: s.ExerciseIn) -> None:
    if db.get(m.EquipmentType, body.equipment) is None:
        raise HTTPException(422, "Unknown equipment type.")
    muscles = {**{x: "secondary" for x in body.secondary}, **{x: "primary" for x in body.primary}}
    if any(db.get(m.MuscleGroup, x) is None for x in muscles):
        raise HTTPException(422, "Unknown muscle group.")
    for key, value in body.model_dump(exclude={"primary", "secondary"}).items():
        setattr(row, key, value)
    row.muscles.clear()
    db.flush()
    row.muscles.extend(m.ExerciseMuscle(muscle_id=k, role=v) for k, v in muscles.items())
    row.modified = True


@router.post("/exercises", status_code=201)
def create_exercise(body: s.ExerciseIn, db=Depends(get_db)):
    row = m.Exercise(id=_new_id(body.name), custom=True, source="Added by you", license="")
    db.add(row)
    with db.no_autoflush:
        _apply_exercise(db, row, body)
    db.commit()
    return {"id": row.id}


@router.put("/exercises/{exercise_id}")
def update_exercise(exercise_id: str, body: s.ExerciseIn, db=Depends(get_db)):
    row = db.get(m.Exercise, exercise_id)
    if row is None:
        raise HTTPException(404)
    _apply_exercise(db, row, body)
    db.commit()
    return {"id": row.id}


@router.patch("/exercises/{exercise_id}")
def flag_exercise(exercise_id: str, body: s.ExerciseFlags, db=Depends(get_db)):
    row = db.get(m.Exercise, exercise_id)
    if row is None:
        raise HTTPException(404)
    for key, value in body.model_dump(exclude_none=True).items():
        setattr(row, key, value)
    db.commit()
    return {"ok": True}


def _crud(path: str, model, schema, apply):
    @router.post(path, status_code=201)
    def create(body: schema, db=Depends(get_db)):
        row = model(id=_new_id(body.name))
        apply(db, row, body)
        db.add(row)
        db.commit()
        return {"id": row.id}

    @router.put(path + "/{item_id}")
    def update(item_id: str, body: schema, db=Depends(get_db)):
        row = db.get(model, item_id)
        if row is None:
            raise HTTPException(404)
        apply(db, row, body)
        db.commit()
        return {"id": row.id}


def _apply_equipment(db, row, body: s.EquipmentIn) -> None:
    for key, value in body.model_dump().items():
        setattr(row, key, value)


def _apply_template(db, row, body: s.TemplateIn) -> None:
    _check_exercises(db, [i for slot in body.slots for i in [slot.exercise_id, *slot.alternative_ids]])
    for key, value in body.model_dump(exclude={"slots"}).items():
        setattr(row, key, value)
    row.slots = [m.TemplateSlot(position=i, **slot.model_dump()) for i, slot in enumerate(body.slots)]


def _apply_program(db, row, body: s.ProgramIn) -> None:
    if any(db.get(m.WorkoutTemplate, d.template_id) is None for d in body.days):
        raise HTTPException(422, "Unknown workout template.")
    row.name, row.description = body.name, body.description
    row.days.clear()
    if row in db:
        db.flush()
    row.days.extend(m.ProgramDay(position=i, **d.model_dump()) for i, d in enumerate(body.days))


_crud("/equipment", m.EquipmentInstance, s.EquipmentIn, _apply_equipment)
_crud("/templates", m.WorkoutTemplate, s.TemplateIn, _apply_template)
_crud("/programs", m.Program, s.ProgramIn, _apply_program)


@router.delete("/templates/{item_id}")
def delete_template(item_id: str, db=Depends(get_db)):
    if db.query(m.ProgramDay).filter_by(template_id=item_id).first():
        raise HTTPException(409, "A program uses this workout. Remove it from the program or archive it.")
    row = db.get(m.WorkoutTemplate, item_id)
    if row:
        db.delete(row)
        db.commit()
    return {"ok": True}


@router.delete("/programs/{item_id}")
def delete_program(item_id: str, db=Depends(get_db)):
    row = db.get(m.Program, item_id)
    if row:
        db.delete(row)
        db.commit()
    return {"ok": True}
