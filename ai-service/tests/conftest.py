import secrets
from collections.abc import AsyncIterator, Iterator
from pathlib import Path

import pytest
from sqlalchemy import text
from sqlalchemy.ext.asyncio import AsyncEngine, create_async_engine
from testcontainers.community.postgres import PostgresContainer

from bandup_ai.ledger import Ledger
from bandup_ai.migrate import migrate

ROOT = Path(__file__).parents[2]
MIGRATIONS = ROOT / "ai-service" / "migrations"


@pytest.fixture(scope="session")
def provisioned_url() -> Iterator[str]:
    """PostgreSQL 18 prepared by the repository's real provisioning script, not yet migrated."""
    password = secrets.token_hex(16)
    container = (
        PostgresContainer(
            "postgres:18", username="bootstrap", password=secrets.token_hex(16), dbname="bandup"
        )
        .with_env("APP_DB_PASSWORD", password)
        # Throwaway data: keep it in memory and skip disk syncs.
        .with_tmpfs_mount("/var/lib/postgresql")
        .with_command("postgres -c fsync=off -c synchronous_commit=off")
        .with_volume_mapping(str(ROOT / "auth" / "provision.sql"), "/provision.sql", "ro")
    )
    with container:
        # The script uses psql commands, so a driver cannot run it.
        code, output = container.exec(
            ["psql", "-X", "-U", "bootstrap", "-d", "bandup", "-f", "/provision.sql"]
        )
        assert code == 0, output.decode()
        host, port = container.get_container_host_ip(), container.get_exposed_port(5432)
        yield f"postgresql+psycopg://bandup_app:{password}@{host}:{port}/bandup"


@pytest.fixture(scope="session")
def database_url(provisioned_url: str) -> str:
    migrate(provisioned_url, MIGRATIONS)
    return provisioned_url


@pytest.fixture
async def engine(database_url: str) -> AsyncIterator[AsyncEngine]:
    engine = create_async_engine(database_url)
    async with engine.begin() as connection:
        await connection.execute(
            text("TRUNCATE ai_cost.operation, ai_cost.attempt, ai_cost.budget_alert")
        )
    yield engine
    await engine.dispose()


@pytest.fixture
def ledger(engine: AsyncEngine) -> Ledger:
    return Ledger(engine)
