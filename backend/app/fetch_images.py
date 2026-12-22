"""Optional: download the exercise photos to your own server.

    docker compose exec app python -m app.fetch_images

The dataset's text is public domain; the PHOTOS ARE NOT CLEARED. Their copyright status is
unknown (see the free-exercise-db README, "License & Attribution"). Use them privately only."""

import json
import urllib.request
from concurrent.futures import ThreadPoolExecutor

from .config import Settings
from .seed.load import CATALOG

COMMIT = "a304abf2afcf2d2e89db658431f2a1ae52b5ebf1"
BASE = f"https://raw.githubusercontent.com/yuhonas/free-exercise-db/{COMMIT}/exercises"


def main() -> None:
    images = Settings().images_dir
    jobs = [(e["source_ref"], n) for e in json.loads(CATALOG.read_text()) if e["source_ref"] for n in (0, 1)]

    def fetch(job) -> bool:
        ref, n = job
        target = images / ref / f"{n}.jpg"
        if target.exists():
            return True
        try:
            with urllib.request.urlopen(f"{BASE}/{ref}/{n}.jpg", timeout=30) as response:
                body = response.read()
        except OSError:
            return False
        target.parent.mkdir(parents=True, exist_ok=True)
        target.write_bytes(body)
        return True

    with ThreadPoolExecutor(8) as pool:
        ok = sum(pool.map(fetch, jobs))
    print(f"{ok}/{len(jobs)} photos in {images}. Run again to retry missing ones.")


if __name__ == "__main__":
    main()
