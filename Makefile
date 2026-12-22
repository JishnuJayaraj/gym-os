.PHONY: setup api web test up update backup
setup:            ## local development dependencies
	python3 -m venv .venv && .venv/bin/pip install -r backend/requirements-dev.txt
	cd frontend && npm ci
api:              ## API on :8000
	cd backend && ../.venv/bin/uvicorn app.main:app --reload --port 8000
web:              ## UI on :5173, proxies /api to :8000
	cd frontend && npm run dev
test:
	cd backend && ../.venv/bin/pytest -q
	cd frontend && npm test && npm run build
up:
	docker compose up -d --build
update:
	git pull && docker compose up -d --build
backup:           ## copy of the live database into ./data
	mkdir -p data && docker compose exec -T app python -c "import sqlite3; s=sqlite3.connect('/data/gym.sqlite3'); d=sqlite3.connect('/tmp/b.db'); s.backup(d); d.close()" && docker compose cp app:/tmp/b.db data/gym-backup.sqlite3
