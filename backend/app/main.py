from contextlib import asynccontextmanager

from fastapi import FastAPI, Request
from fastapi.responses import FileResponse, JSONResponse
from sqlalchemy import text

from . import models as m
from . import security
from .config import Settings
from .db import make_engine, make_sessionmaker, migrate
from .routers import auth, data, library, sessions
from .seed.load import seed

CSP = ("default-src 'self'; img-src 'self' data: blob:; style-src 'self' 'unsafe-inline'; "
       "object-src 'none'; frame-ancestors 'none'; base-uri 'self'; form-action 'self'")
MAX_BODY = 110 * 1024 * 1024


def create_app(settings: Settings | None = None) -> FastAPI:
    settings = settings or Settings()

    @asynccontextmanager
    async def lifespan(app: FastAPI):
        settings.data_dir.mkdir(parents=True, exist_ok=True)
        migrate(app.state.engine)
        with app.state.sessions() as db:
            seed(db)
            if settings.app_password and db.get(m.Auth, 1) is None:
                db.add(m.Auth(id=1, password_hash=security.hash_password(settings.app_password)))
                db.commit()
        yield
        app.state.engine.dispose()

    app = FastAPI(title="Gym OS", lifespan=lifespan, docs_url=None, redoc_url=None, openapi_url=None)
    app.state.settings = settings
    app.state.engine = make_engine(settings.db_path)
    app.state.sessions = make_sessionmaker(app.state.engine)
    app.state.throttle = security.LoginThrottle()

    @app.middleware("http")
    async def guard(request: Request, call_next):
        if request.url.path.startswith("/api/"):
            # A custom header cannot be sent cross-site without a CORS preflight, which we never allow.
            if request.method not in ("GET", "HEAD") and request.headers.get("x-gym") != "1":
                return JSONResponse({"detail": "Missing request header."}, status_code=403)
            length = request.headers.get("content-length", "0")
            if not length.isdigit() or int(length) > MAX_BODY:
                return JSONResponse({"detail": "Request too large."}, status_code=413)
        response = await call_next(request)
        response.headers["X-Content-Type-Options"] = "nosniff"
        response.headers["Referrer-Policy"] = "same-origin"
        response.headers["Content-Security-Policy"] = CSP
        if request.url.path.startswith("/api/") and not request.url.path.startswith("/api/images/"):
            response.headers["Cache-Control"] = "no-store"
        return response

    @app.get("/api/health")
    def health():
        with app.state.sessions() as db:
            db.execute(text("SELECT 1"))
        return {"status": "ok"}

    for router in (auth.router, library.router, sessions.router, data.router):
        app.include_router(router)

    @app.get("/{path:path}", include_in_schema=False)
    def spa(path: str):
        root = settings.static_dir.resolve()
        target = (root / path).resolve()
        if path.startswith("api/") or not (root / "index.html").is_file():
            return JSONResponse({"detail": "Not found."}, status_code=404)
        if path and target.is_relative_to(root) and target.is_file():
            # Built assets have a hash in their name. Everything else must be revalidated, or a CDN keeps an old sw.js.
            cache = "public, max-age=31536000, immutable" if path.startswith("assets/") else "no-cache"
            return FileResponse(target, headers={"Cache-Control": cache})
        if "." in path.rsplit("/", 1)[-1]:
            # A missing file, not a page: answering with HTML would let the service worker keep it as a script.
            return JSONResponse({"detail": "Not found."}, status_code=404)
        return FileResponse(root / "index.html", headers={"Cache-Control": "no-cache"})

    return app


app = create_app()
