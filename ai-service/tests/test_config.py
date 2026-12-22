import pytest
from pydantic import ValidationError

from bandup_ai.config import Settings

ENV = {
    "AI_SERVICE_KEY": "k" * 32,
    "AI_DATABASE_URL": "postgresql+psycopg://user:hunter2@db/bandup",
    "AI_PROVIDER": "fake",
}


def test_reads_the_environment() -> None:
    settings = Settings.from_env(ENV)
    assert settings.service_key.get_secret_value() == "k" * 32
    assert settings.provider == "fake"


@pytest.mark.parametrize("name", ENV)
def test_every_variable_is_required(name: str) -> None:
    with pytest.raises(ValidationError):
        Settings.from_env({k: v for k, v in ENV.items() if k != name})


@pytest.mark.parametrize(
    "bad", [{"AI_SERVICE_KEY": "k" * 31}, {"AI_PROVIDER": "foundry"}, {"AI_SERVICE_KEY": ""}]
)
def test_refuses_unsafe_values(bad: dict[str, str]) -> None:
    with pytest.raises(ValidationError):
        Settings.from_env(ENV | bad)


def test_neither_repr_nor_errors_show_secrets() -> None:
    assert "hunter2" not in repr(Settings.from_env(ENV))
    assert "kkk" not in repr(Settings.from_env(ENV))
    with pytest.raises(ValidationError) as error:
        Settings.from_env(ENV | {"AI_SERVICE_KEY": "short-secret"})
    assert "short-secret" not in str(error.value)
