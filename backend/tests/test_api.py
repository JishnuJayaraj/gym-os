import pytest
from fastapi.testclient import TestClient

from app.config import Settings
from app.main import create_app

H = {"X-Gym": "1"}


@pytest.fixture
def client(tmp_path, monkeypatch):
    monkeypatch.setenv("DATA_DIR", str(tmp_path))
    monkeypatch.setenv("STATIC_DIR", str(tmp_path / "none"))
    with TestClient(create_app(Settings()), headers=H) as c:
        yield c


@pytest.fixture
def auth(client):
    assert client.post("/api/auth/setup", json={"password": "correct horse"}).status_code == 200
    return client


def doc(sid="s1", weight=20, status="active"):
    return {
        "id": sid, "status": status, "name": "Test", "template_id": None, "program_id": None,
        "started_at": "2026-01-05T17:00:00.000Z", "ended_at": None, "notes": "", "warmup": [], "cooldown": [],
        "exercises": [{
            "id": "e1", "exercise_id": "leg-press", "equipment_id": None, "alternative_ids": [], "sets_target": 1,
            "rep_min": 8, "rep_max": 12, "rest_s": 90, "rir_target": 2, "notes": "=1+1", "skipped": False,
            "pain": False, "bad_form": False,
            "sets": [{"id": "a", "warmup": False, "weight_kg": weight, "reps": 10, "rir": 2, "seconds": None,
                      "distance_m": None, "done": True, "done_at": None}],
        }],
    }


def put(c, d, base=0, **kw):
    return c.put(f"/api/sessions/{d['id']}", json={"base_rev": base, "session": d, **kw})


def test_auth_is_required_and_csrf_header_enforced(client):
    assert client.get("/api/health").json() == {"status": "ok"}
    assert client.get("/api/bootstrap").status_code == 401
    assert client.post("/api/auth/setup", json={"password": "correct horse"}, headers={"X-Gym": ""}).status_code == 403
    assert client.post("/api/auth/setup", json={"password": "short"}).status_code == 422
    client.post("/api/auth/setup", json={"password": "correct horse"})
    assert client.post("/api/auth/setup", json={"password": "another one!"}).status_code == 409
    client.post("/api/auth/logout")
    assert client.get("/api/bootstrap").status_code == 401
    assert client.post("/api/auth/login", json={"password": "wrong password"}).status_code == 401
    assert client.post("/api/auth/login", json={"password": "correct horse"}).status_code == 200


def test_seed(auth):
    data = auth.get("/api/bootstrap").json()
    assert len(data["exercises"]) >= 250
    assert {p["id"] for p in data["programs"]} >= {"beginner-3", "beginner-2", "upper-lower", "ppl"}
    assert data["settings"]["active_program_id"] == "beginner-3"


def test_sync_revisions(auth):
    assert put(auth, doc()).json() == {"rev": 1}
    assert put(auth, doc()).json() == {"rev": 1}  # retry after a lost response
    assert put(auth, doc(weight=25), base=1).json() == {"rev": 2}
    stale = put(auth, doc(weight=30), base=1)
    assert stale.status_code == 409 and stale.json()["server"]["rev"] == 2
    assert put(auth, doc(weight=30), base=1, force=True).json() == {"rev": 3}
    saved = auth.get("/api/bootstrap").json()["sessions"][0]
    assert saved["exercises"][0]["sets"][0]["weight_kg"] == 30
    auth.delete("/api/sessions/s1")
    assert put(auth, doc(), base=3).status_code == 410


def test_validation(auth):
    bad = doc()
    bad["exercises"][0]["exercise_id"] = "nope"
    assert put(auth, bad).status_code == 422
    assert put(auth, doc(weight=-1)).status_code == 422


def test_export_import_and_csv(auth):
    put(auth, doc())
    export = auth.get("/api/data/export.json").json()
    assert "auth" not in export["tables"]
    assert "'=1+1" in auth.get("/api/data/history.csv").text
    auth.delete("/api/sessions/s1")
    assert auth.post("/api/data/import", json=export).status_code == 200
    assert len(auth.get("/api/bootstrap").json()["sessions"]) == 1
    export["tables"]["workout_sets"][0]["nonsense"] = 1
    export["tables"]["workout_sets"][0]["session_exercise_pk"] = 999
    assert auth.post("/api/data/import", json=export).status_code == 422
    assert len(auth.get("/api/bootstrap").json()["sessions"]) == 1


def test_backup_restore_reset(auth):
    put(auth, doc())
    backup = auth.get("/api/data/backup.sqlite3").content
    assert auth.post("/api/data/reset", json={"confirm": "no"}).status_code == 422
    assert auth.post("/api/data/reset", json={"confirm": "RESET"}).status_code == 200
    assert auth.get("/api/bootstrap").json()["sessions"] == []
    bad = auth.post("/api/data/restore", files={"file": ("x", b"garbage")})
    assert bad.status_code == 422
    assert auth.post("/api/data/restore", files={"file": ("b", backup)}).status_code == 200
    assert auth.get("/api/bootstrap").status_code == 401  # signed out, password kept
    assert auth.post("/api/auth/login", json={"password": "correct horse"}).status_code == 200
    assert len(auth.get("/api/bootstrap").json()["sessions"]) == 1


def test_templates_programs_and_custom_exercise(auth):
    ex = {"name": "My Press", "equipment": "machine", "pattern": "horizontal_push", "split": "push",
          "mechanic": "compound", "primary": ["chest"]}
    new = auth.post("/api/exercises", json=ex).json()["id"]
    assert auth.put(f"/api/exercises/{new}", json={**ex, "secondary": ["triceps"]}).status_code == 200
    slot = {"exercise_id": new, "sets": 2, "rep_min": 8, "rep_max": 12, "rest_s": 90, "rir": 2}
    tid = auth.post("/api/templates", json={"name": "T", "slots": [slot]}).json()["id"]
    assert auth.put(f"/api/templates/{tid}", json={"name": "T2", "slots": [slot, slot]}).status_code == 200
    program = {"name": "P", "days": [{"weekday": 0, "template_id": tid}]}
    pid = auth.post("/api/programs", json=program).json()["id"]
    assert auth.put(f"/api/programs/{pid}", json=program).status_code == 200
    assert auth.delete(f"/api/templates/{tid}").status_code == 409
    auth.delete(f"/api/programs/{pid}")
    assert auth.delete(f"/api/templates/{tid}").status_code == 200


def test_static_files_and_caching(tmp_path, monkeypatch):
    static = tmp_path / "static"
    (static / "assets").mkdir(parents=True)
    (static / "index.html").write_text("<html>app</html>")
    (static / "sw.js").write_text("// sw")
    (static / "assets/index-abc.js").write_text("// js")
    monkeypatch.setenv("DATA_DIR", str(tmp_path))
    monkeypatch.setenv("STATIC_DIR", str(static))
    with TestClient(create_app(Settings())) as c:
        for page in ("/", "/plans"):
            assert c.get(page).text == "<html>app</html>"
            assert c.get(page).headers["cache-control"] == "no-cache"
        assert c.get("/sw.js").headers["cache-control"] == "no-cache"
        assert "immutable" in c.get("/assets/index-abc.js").headers["cache-control"]
        # A missing file must not be answered with the page: the service worker would keep it as a script.
        assert c.get("/assets/index-old.js").status_code == 404
        assert c.get("/icon-none.png").status_code == 404
