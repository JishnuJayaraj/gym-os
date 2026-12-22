"""Export, import, database backup/restore and reset."""

import csv
import io
import sqlite3
import tempfile
from datetime import UTC, datetime
from pathlib import Path

from alembic.script import ScriptDirectory
from fastapi import APIRouter, Depends, HTTPException, Request, UploadFile
from fastapi.responses import FileResponse, JSONResponse, StreamingResponse
from sqlalchemy.exc import SQLAlchemyError
from starlette.background import BackgroundTask

from .. import models as m
from .. import schemas as s
from ..db import Base, alembic_config, migrate
from ..seed.load import seed
from .deps import get_db, require_user

router = APIRouter(prefix="/api/data", dependencies=[Depends(require_user)])
FORMAT = "gym-os-export"
PRIVATE = {"auth", "auth_tokens"}
MAX_UPLOAD = 100 * 1024 * 1024


def _stamp() -> str:
    return datetime.now(UTC).strftime("%Y%m%d-%H%M%S")


def _download(name: str) -> dict:
    return {"Content-Disposition": f'attachment; filename="{name}"'}


def _tables():
    return [t for t in Base.metadata.sorted_tables if t.name not in PRIVATE]


@router.get("/export.json")
def export_json(db=Depends(get_db)):
    tables = {t.name: [dict(r) for r in db.execute(t.select()).mappings()] for t in _tables()}
    return JSONResponse({"format": FORMAT, "version": 1, "tables": tables},
                        headers=_download(f"gym-os-{_stamp()}.json"))


def _safe(value):
    """Stops spreadsheet programs from running cell text as a formula."""
    if isinstance(value, str) and value[:1] in ("=", "+", "-", "@", "\t", "\r"):
        return "'" + value
    return value


@router.get("/history.csv")
def history_csv(db=Depends(get_db)):
    names = {e.id: e.name for e in db.query(m.Exercise)}
    machines = {e.id: e.name for e in db.query(m.EquipmentInstance)}
    out = io.StringIO()
    writer = csv.writer(out)
    writer.writerow(["date", "workout", "exercise", "machine", "set", "warmup", "weight_kg", "reps", "rir",
                     "seconds", "distance_m", "notes"])
    for session in db.query(m.WorkoutSession).order_by(m.WorkoutSession.started_at):
        for ex in session.exercises:
            for i, st in enumerate((x for x in ex.sets if x.done), 1):
                writer.writerow([_safe(v) for v in (
                    session.started_at, session.name, names.get(ex.exercise_id), machines.get(ex.equipment_id, ""),
                    i, int(st.warmup), st.weight_kg, st.reps, st.rir, st.seconds, st.distance_m, ex.notes)])
    return StreamingResponse(iter([out.getvalue()]), media_type="text/csv",
                             headers=_download(f"gym-os-history-{_stamp()}.csv"))


@router.post("/import")
async def import_json(request: Request, db=Depends(get_db)):
    """Replaces all data with the contents of a JSON export."""
    try:
        payload = await request.json()
        assert payload["format"] == FORMAT and payload["version"] == 1
        tables = payload["tables"]
        assert all(t.name in tables for t in _tables())
    except Exception:
        raise HTTPException(422, "This is not a Gym OS export file.") from None
    try:
        for table in reversed(_tables()):
            db.execute(table.delete())
        for table in _tables():
            if tables[table.name]:
                db.execute(table.insert(), tables[table.name])
        db.commit()
    except (SQLAlchemyError, TypeError, ValueError):
        db.rollback()
        raise HTTPException(422, "The export file is damaged. Nothing was changed.") from None
    return {"ok": True}


def _copy(source: Path, target: Path) -> None:
    src, dst = sqlite3.connect(source), sqlite3.connect(target, timeout=10)
    try:
        src.backup(dst)
    finally:
        src.close()
        dst.close()


def _temp() -> Path:
    handle = tempfile.NamedTemporaryFile(suffix=".sqlite3", delete=False)
    handle.close()
    return Path(handle.name)


@router.get("/backup.sqlite3")
def backup(request: Request):
    path = _temp()
    _copy(request.app.state.settings.db_path, path)
    conn = sqlite3.connect(path)
    conn.execute("DELETE FROM auth")
    conn.execute("DELETE FROM auth_tokens")
    conn.commit()
    conn.execute("VACUUM")
    conn.close()
    return FileResponse(path, headers=_download(f"gym-os-{_stamp()}.sqlite3"), background=BackgroundTask(path.unlink))


def _validate(path: Path, engine) -> None:
    revisions = {r.revision for r in ScriptDirectory.from_config(alembic_config(engine)).walk_revisions()}
    try:
        conn = sqlite3.connect(f"file:{path}?mode=ro", uri=True)
        try:
            assert conn.execute("PRAGMA integrity_check").fetchone()[0] == "ok"
            assert conn.execute("SELECT version_num FROM alembic_version").fetchone()[0] in revisions
            found = {r[0] for r in conn.execute("SELECT name FROM sqlite_master WHERE type='table'")}
            assert {"exercises", "workout_sessions", "auth", "auth_tokens"} <= found
            # A backup from this app has no triggers or views; refuse files that carry any.
            assert not conn.execute("SELECT 1 FROM sqlite_master WHERE type IN ('trigger','view')").fetchone()
        finally:
            conn.close()
    except (sqlite3.DatabaseError, AssertionError, TypeError):
        raise HTTPException(422, "This is not a usable Gym OS backup. Nothing was changed.") from None


@router.post("/restore")
def restore(file: UploadFile, request: Request, db=Depends(get_db)):
    state = request.app.state
    path = _temp()
    try:
        data = file.file.read(MAX_UPLOAD + 1)
        if len(data) > MAX_UPLOAD:
            raise HTTPException(413, "The file is too large.")
        path.write_bytes(data)
        _validate(path, state.engine)
        password = db.get(m.Auth, 1).password_hash
        db.close()
        state.engine.dispose()
        _copy(state.settings.db_path, state.settings.data_dir / "before-restore.sqlite3")
        _copy(path, state.settings.db_path)
        migrate(state.engine)
        with state.sessions() as fresh:
            fresh.query(m.AuthToken).delete()
            fresh.merge(m.Auth(id=1, password_hash=password))
            fresh.commit()
    finally:
        path.unlink(missing_ok=True)
    return {"ok": True}


@router.post("/reset")
def reset(body: s.Confirm, request: Request, db=Depends(get_db)):
    """Deletes all data except the password and restores the preset plans."""
    if body.confirm != "RESET":
        raise HTTPException(422, "Type RESET to confirm.")
    _copy(request.app.state.settings.db_path, request.app.state.settings.data_dir / "before-reset.sqlite3")
    for table in reversed(_tables()):
        db.execute(table.delete())
    db.commit()
    seed(db)
    return {"ok": True}
