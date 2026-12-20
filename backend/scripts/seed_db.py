import sys
from pathlib import Path

BACKEND_ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(BACKEND_ROOT))

from app.db import SessionLocal, init_db  # noqa: E402
from app.seed import seed_if_empty  # noqa: E402


def main() -> None:
    init_db()
    db = SessionLocal()
    try:
        seed_if_empty(db)
        print("SA-101 database seeded.")
    finally:
        db.close()


if __name__ == "__main__":
    main()
