# Gym OS

A self-hosted gym coach and workout tracker for one person, built for use on a phone.

## Run it on your mini PC

```bash
git clone https://github.com/JishnuJayaraj/gym-os.git
cd gym-os
cp .env.example .env          # optional
docker compose up -d --build
```

Open `http://<mini-pc-ip>:8000` on your phone and choose a password.
Set `APP_PASSWORD` in `.env` instead if anyone else can reach the port before you do.

## Use HTTPS (strongly recommended)

The gym is not your home network, and phones only allow offline start-up, "install app", and
keeping the screen awake on **HTTPS**. The easiest way to get both is
[Tailscale](https://tailscale.com) on the mini PC and the phone:

```bash
sudo tailscale serve --bg 8000     # gives https://<machine>.<tailnet>.ts.net
```

Then set `BIND_ADDRESS=127.0.0.1` and `COOKIE_SECURE=true` in `.env`, run `docker compose up -d`,
open the HTTPS address and choose **Add to Home Screen**. Do not forward the port on your router.

## Behind a reverse proxy or on Dokploy

Build the `Dockerfile`, route HTTPS to container port `8000` and set `COOKIE_SECURE=true`. Mount a
**named volume at `/data`**, otherwise every deploy deletes your data. Run one replica and update it
**stop-first**: two containers must not write to the same SQLite file.

A login proxy such as Cloudflare Access works. When its sign-in expires, workouts are still saved on
the phone and the app shows a **Sign in** button.

## A gym visit

1. Home → **Start workout** shows the exercises; **Start now** begins. Tick off the warm-up.
2. For each exercise: watch the figure, check weight and reps, tap **Done**. Tap the figure for details.
3. The rest timer starts by itself. **⋯** has the rest: swap, which machine, extra sets, skip.
4. **Finish** → **Finish & save**. The **✕** ends a workout at any point; it asks only if sets would be lost.

Last time's weights are filled in. When every set reaches the top of the rep range, the app
suggests the next weight step; it never changes anything without your tap.

## Offline behaviour

| Works offline | Needs the server |
| --- | --- |
| Starting, logging and finishing workouts; editing history; library; charts | Plans, machines, exercise edits, settings, favorites, export/import |

Sets are saved on the phone first and sync when the server answers again. The badge shows
*Synced*, *Saving…* or *Saved on phone*. If two devices changed the same workout, the app asks
which version to keep. Use one browser tab at a time.

Limits: without HTTPS, reloading the page offline does not work (logging in an open tab does).
The rest-timer sound may not play while the phone is locked; the remaining time is still correct
when you return. iPhones do not support vibration from web apps.

## Exercise pictures

The app draws an animated figure for every exercise, with the working muscles lit. Similar exercises
share an animation, so it shows **the movement, not every detail of your machine**. The poses are in
`frontend/src/lib/movements.ts`. Phones set to reduce motion show a still picture.
You can add your own photo to any exercise or machine. Optionally, on your own server:

```bash
docker compose exec app python -m app.fetch_images
```

downloads start/end photos from [free-exercise-db](https://github.com/yuhonas/free-exercise-db).
Its text is public domain, **but the photos are not cleared**: their copyright status is unknown.
Keep them private.

## Data, backup, password

Everything is in one SQLite file in the `gym-data` Docker volume. It survives restarts and
updates. Nothing is deleted automatically.

- Settings → *Your data*: CSV, JSON, database download, import, restore, delete old, reset.
- `make backup` copies the database to `./data/`. Keep a copy off the mini PC.
- Forgot the password: `docker compose exec app python -m app.reset_password`
- Update: `make update`

## Development

```bash
make setup
make api    # terminal 1
make web    # terminal 2, http://localhost:5173
make test
```

`scripts/e2e.cjs` is a browser test (Playwright) for a running app with an **empty** database.
`scripts/build_catalog.py` rebuilds the exercise catalog from the dataset.

Layout: `backend/app` (FastAPI, SQLAlchemy, Alembic in `backend/alembic`), `frontend/src`
(React, TypeScript, Tailwind). Training rules are in `frontend/src/lib/logic.ts`, offline sync in
`frontend/src/lib/store.ts`.

The app gives general training guidance, not medical advice. Stop if something hurts.
