import shutil
from collections.abc import Iterator
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

import psycopg
import pytest
from conftest import MIGRATIONS

from bandup_ai.migrate import MigrationError, migrate

FILES = [
    "001_ledger.sql",
    "002_azure.sql",
    "003_groq_cloudflare.sql",
    "004_pronunciation.sql",
    "005_speech_providers.sql",
    "006_polly.sql",
]


@pytest.fixture
def empty_schema(provisioned_url: str) -> Iterator[str]:
    """The session database again, with ai_cost emptied before and re-migrated after."""
    plain = provisioned_url.replace("+psycopg", "")

    # bandup_ai may not create schemas, so drop only what is inside.
    def clear() -> None:
        with psycopg.connect(plain) as db:
            db.execute(
                "DROP TABLE IF EXISTS ai_cost.budget_alert, ai_cost.attempt, ai_cost.operation,"
                " ai_cost.price, ai_cost.migration_history"
            )

    clear()
    yield provisioned_url
    clear()
    migrate(provisioned_url, MIGRATIONS)


def test_applies_each_file_once(empty_schema: str) -> None:
    assert migrate(empty_schema, MIGRATIONS) == FILES
    assert migrate(empty_schema, MIGRATIONS) == []


def test_concurrent_runs_apply_it_once(empty_schema: str) -> None:
    with ThreadPoolExecutor(2) as pool:
        runs = list(pool.map(lambda _: migrate(empty_schema, MIGRATIONS), range(2)))
    assert sorted(runs) == [[], FILES]


def test_refuses_a_changed_or_missing_file(empty_schema: str, tmp_path: Path) -> None:
    copy = tmp_path / "migrations"
    shutil.copytree(MIGRATIONS, copy)
    migrate(empty_schema, copy)
    file = copy / "001_ledger.sql"
    file.write_text(file.read_text() + "\n")
    with pytest.raises(MigrationError, match="001_ledger.sql"):
        migrate(empty_schema, copy)
    file.rename(copy / "003_renamed.sql")
    with pytest.raises(MigrationError, match="001_ledger.sql"):
        migrate(empty_schema, copy)


def test_an_older_version_leaves_newer_files_alone(empty_schema: str, tmp_path: Path) -> None:
    copy = tmp_path / "migrations"
    shutil.copytree(MIGRATIONS, copy)
    (copy / "999_later.sql").write_text("SELECT 1;")
    assert migrate(empty_schema, copy) == [*FILES, "999_later.sql"]
    assert migrate(empty_schema, MIGRATIONS) == []


def test_waits_for_a_lock_only_for_a_moment(empty_schema: str, tmp_path: Path) -> None:
    migrate(empty_schema, MIGRATIONS)
    copy = tmp_path / "migrations"
    shutil.copytree(MIGRATIONS, copy)
    (copy / "999_later.sql").write_text("ALTER TABLE ai_cost.price ADD COLUMN later int;")
    with psycopg.connect(empty_schema.replace("+psycopg", "")) as busy:
        busy.execute("SELECT 1 FROM ai_cost.price")
        with pytest.raises(psycopg.errors.LockNotAvailable):
            migrate(empty_schema, copy)


def test_a_failing_file_leaves_nothing_behind(empty_schema: str, tmp_path: Path) -> None:
    copy = tmp_path / "migrations"
    shutil.copytree(MIGRATIONS, copy)
    (copy / "003_broken.sql").write_text("CREATE TABLE ai_cost.half (id int); SELECT nonsense;")
    with pytest.raises(psycopg.Error):
        migrate(empty_schema, copy)
    assert migrate(empty_schema, MIGRATIONS) == FILES


def test_its_role_sees_only_the_costs(provisioned_url: str) -> None:
    with psycopg.connect(provisioned_url.replace("+psycopg", "")) as db:
        rows = db.execute(
            "SELECT nspname FROM pg_namespace"
            " WHERE nspname NOT LIKE 'pg\\_%' AND has_schema_privilege(oid, 'USAGE')"
        ).fetchall()
        assert {name for (name,) in rows} == {"ai_cost", "information_schema", "public"}
        with pytest.raises(psycopg.errors.InsufficientPrivilege):
            db.execute("SELECT 1 FROM auth.session")
