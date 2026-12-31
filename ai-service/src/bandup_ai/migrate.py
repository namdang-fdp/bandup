"""Apply the numbered SQL files once each. Run with: python -m bandup_ai.migrate"""

import hashlib
import os
import sys
from pathlib import Path

import psycopg

LOCK = 160016


class MigrationError(Exception):
    pass


def migrate(url: str, directory: Path) -> list[str]:
    files = [(f.name, f.read_text(encoding="utf-8")) for f in sorted(directory.glob("*.sql"))]
    if not files:
        raise MigrationError(f"No migrations in {directory}")
    checksums = {name: hashlib.sha256(sql.encode()).hexdigest() for name, sql in files}
    with psycopg.connect(url.replace("+psycopg", "", 1), connect_timeout=5) as db:
        db.execute("SELECT pg_advisory_xact_lock(%s)", [LOCK])
        db.execute(
            "CREATE TABLE IF NOT EXISTS ai_cost.migration_history ("
            " name text PRIMARY KEY,"
            " checksum text NOT NULL,"
            " applied_at timestamptz NOT NULL DEFAULT now())"
        )
        applied: dict[str, str] = dict(
            db.execute("SELECT name, checksum FROM ai_cost.migration_history").fetchall()
        )
        for name, checksum in applied.items():
            # A newer release may have added files after ours: they only add to the schema.
            if checksums.get(name) != checksum and name <= files[-1][0]:
                raise MigrationError(f"{name} was changed or removed after it was applied")
        pending = [(name, sql) for name, sql in files if name not in applied]
        # The previous version still serves. Better to fail than to make it wait behind us.
        db.execute("SET LOCAL lock_timeout = '5s'")
        for name, sql in pending:
            db.execute(sql.encode())
            db.execute(
                "INSERT INTO ai_cost.migration_history (name, checksum) VALUES (%s, %s)",
                [name, checksums[name]],
            )
    return [name for name, _ in pending]


def main() -> int:
    try:
        applied = migrate(os.environ["AI_DATABASE_URL"], Path("migrations"))
    except MigrationError as error:
        print(f"AI migration refused: {error}", file=sys.stderr)
        return 1
    except Exception as error:  # Driver messages can contain the connection string.
        print(f"AI migration failed: {type(error).__name__}", file=sys.stderr)
        return 1
    print(f"AI migrations applied: {', '.join(applied) or 'none pending'}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
