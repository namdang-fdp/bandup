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


AZURE = ENV | {
    "AI_PROVIDER": "azure",
    "AZURE_FOUNDRY_ENDPOINT": "https://bandup.openai.azure.com",
    "AZURE_FOUNDRY_API_KEY": "hidden-foundry",
    "AZURE_SPEECH_REGION": "southeastasia",
    "AZURE_SPEECH_KEY": "hidden-speech",
    "AI_MONTHLY_ALERT_USD": "5",
    "AI_ALERT_WEBHOOK_URL": "https://discord.com/api/webhooks/1/hidden-hook",
}


def test_reads_azure() -> None:
    azure = Settings.from_env(AZURE).azure
    assert azure is not None
    assert azure.foundry_endpoint == "https://bandup.openai.azure.com"
    assert azure.foundry_key.get_secret_value() == "hidden-foundry"
    assert azure.speech_region == "southeastasia"
    assert azure.speech_key.get_secret_value() == "hidden-speech"
    assert azure.monthly_alert_usd == 5
    assert azure.alert_webhook_url.get_secret_value().endswith("hidden-hook")


@pytest.mark.parametrize("name", AZURE.keys() - ENV.keys())
def test_azure_needs_every_variable(name: str) -> None:
    for env in ({k: v for k, v in AZURE.items() if k != name}, AZURE | {name: ""}):
        with pytest.raises(ValidationError, match=name):
            Settings.from_env(env)
    # Compose passes empty values to the fake.
    assert Settings.from_env(AZURE | {name: "", "AI_PROVIDER": "fake"}).azure is None


@pytest.mark.parametrize(
    "bad",
    [
        {"AZURE_FOUNDRY_ENDPOINT": "http://bandup.openai.azure.com"},
        {"AZURE_FOUNDRY_ENDPOINT": "https://bandup.openai.azure.com/openai/v1"},
        {"AI_ALERT_WEBHOOK_URL": "http://discord.com/hidden-hook"},
        {"AZURE_SPEECH_REGION": "evil.com/"},
        {"AI_MONTHLY_ALERT_USD": "0"},
        {"AI_MONTHLY_ALERT_USD": "5.001"},
        {"AI_MONTHLY_ALERT_USD": "NaN"},
    ],
)
def test_refuses_bad_azure_values(bad: dict[str, str]) -> None:
    with pytest.raises(ValidationError, match=next(iter(bad))) as error:
        Settings.from_env(AZURE | bad)
    assert "hidden" not in str(error.value)


def test_azure_secrets_are_not_shown() -> None:
    assert "hidden" not in repr(Settings.from_env(AZURE))
