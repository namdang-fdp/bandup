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
    "bad", [{"AI_SERVICE_KEY": "k" * 31}, {"AI_PROVIDER": "azure"}, {"AI_SERVICE_KEY": ""}]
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


@pytest.mark.parametrize(
    ("name", "field"),
    [
        ("AI_MEDIA_ORIGIN", "media_origin"),
        ("AI_BACKEND_URL", "backend_url"),
        ("AI_APP_ORIGIN", "app_origin"),
    ],
)
def test_an_origin_is_optional_and_only_an_origin(name: str, field: str) -> None:
    assert getattr(Settings.from_env(ENV | {name: ""}), field) is None
    assert getattr(Settings.from_env(ENV | {name: "http://minio:9000"}), field) == (
        "http://minio:9000"
    )
    for bad in ("http://minio:9000/a", "minio:9000", "http://a@minio", "file:///etc"):
        with pytest.raises(ValidationError):
            Settings.from_env(ENV | {name: bad})


def test_the_backend_can_be_whoever_serves() -> None:
    url = "http://bandup-{side}-backend:8080"
    settings = Settings.from_env(ENV | {"AI_BACKEND_URL": url, "AI_SIDE": "a"})
    assert (settings.backend_url, settings.side) == (url, "a")
    assert Settings.from_env(ENV | {"AI_SIDE": ""}).side is None
    for bad in ({"AI_SIDE": "c"}, {"AI_BACKEND_URL": "http://{other}:8080"}):
        with pytest.raises(ValidationError):
            Settings.from_env(ENV | bad)


def test_the_address_of_the_site_may_end_with_a_slash() -> None:
    """The other services accept it, and an origin that never matches would close the room."""
    settings = Settings.from_env(ENV | {"AI_APP_ORIGIN": "https://bandup.example/"})
    assert settings.app_origin == "https://bandup.example"
    with pytest.raises(ValidationError):
        Settings.from_env(ENV | {"AI_MEDIA_ORIGIN": "http://minio:9000/"})


REAL = ENV | {
    "AI_PROVIDER": "real",
    "AZURE_FOUNDRY_ENDPOINT": "https://bandup.openai.azure.com",
    "AZURE_FOUNDRY_API_KEY": "hidden-foundry",
    "AZURE_SPEECH_REGION": "southeastasia",
    "AZURE_SPEECH_KEY": "hidden-speech",
    "AZURE_SPEECH_REGION_S0": "koreacentral",
    "AZURE_SPEECH_KEY_S0": "hidden-paid-speech",
    "AWS_TRANSCRIBE_REGION": "ap-south-1",
    "AWS_ACCESS_KEY_ID": "hidden-aws-id",
    "AWS_SECRET_ACCESS_KEY": "hidden-aws-secret",
    "GROQ_API_KEY": "hidden-groq",
    "CLOUDFLARE_ACCOUNT_ID": "a" * 32,
    "CLOUDFLARE_AI_API_TOKEN": "hidden-cloudflare",
}


def test_reads_real() -> None:
    real = Settings.from_env(REAL).real
    assert real is not None
    assert real.foundry_endpoint == "https://bandup.openai.azure.com"
    assert real.foundry_key.get_secret_value() == "hidden-foundry"
    assert real.speech_region == "southeastasia"
    assert real.speech_key.get_secret_value() == "hidden-speech"
    assert real.speech_region_s0 == "koreacentral"
    assert real.speech_key_s0.get_secret_value() == "hidden-paid-speech"
    assert real.transcribe_region == "ap-south-1"
    assert real.aws_key_id.get_secret_value() == "hidden-aws-id"
    assert real.aws_secret.get_secret_value() == "hidden-aws-secret"
    assert real.groq_key.get_secret_value() == "hidden-groq"
    assert real.cloudflare_account_id == "a" * 32
    assert real.cloudflare_token.get_secret_value() == "hidden-cloudflare"


@pytest.mark.parametrize("name", REAL.keys() - ENV.keys())
def test_real_needs_every_variable(name: str) -> None:
    for env in ({k: v for k, v in REAL.items() if k != name}, REAL | {name: ""}):
        with pytest.raises(ValidationError, match=name):
            Settings.from_env(env)
    # Compose passes empty values to the fake.
    assert Settings.from_env(REAL | {name: "", "AI_PROVIDER": "fake"}).real is None


@pytest.mark.parametrize(
    "bad",
    [
        {"AZURE_FOUNDRY_ENDPOINT": "http://bandup.openai.azure.com"},
        {"AZURE_FOUNDRY_ENDPOINT": "https://bandup.openai.azure.com/openai/v1"},
        {"AZURE_SPEECH_REGION": "evil.com/"},
        {"AZURE_SPEECH_REGION_S0": "evil.com/"},
        {"AWS_TRANSCRIBE_REGION": "evil.com/"},
        {"CLOUDFLARE_ACCOUNT_ID": "a" * 31},
        {"CLOUDFLARE_ACCOUNT_ID": "../" + "a" * 29},
    ],
)
def test_refuses_bad_real_values(bad: dict[str, str]) -> None:
    with pytest.raises(ValidationError, match=next(iter(bad))) as error:
        Settings.from_env(REAL | bad)
    assert "hidden" not in str(error.value)


def test_real_secrets_are_not_shown() -> None:
    assert "hidden" not in repr(Settings.from_env(REAL))


def test_there_are_five_speaking_rooms_unless_told_otherwise() -> None:
    assert Settings.from_env(ENV).speaking_rooms == 5
    # Compose passes a missing variable as an empty one.
    assert Settings.from_env(ENV | {"SPEAKING_ROOMS": ""}).speaking_rooms == 5
    assert Settings.from_env(ENV | {"SPEAKING_ROOMS": "1"}).speaking_rooms == 1
    with pytest.raises(ValidationError):
        Settings.from_env(ENV | {"SPEAKING_ROOMS": "0"})


def test_nothing_is_read_aloud_until_there_is_a_region_and_a_voice() -> None:
    both = {"AWS_POLLY_REGION": "ap-southeast-1", "AWS_POLLY_VOICE": "Joanna"}
    for env in (ENV, REAL, ENV | dict.fromkeys(both, "")):
        assert Settings.from_env(env).polly_region is None
    settings = Settings.from_env(REAL | both)
    assert (settings.polly_region, settings.polly_voice) == ("ap-southeast-1", "Joanna")
    bad = [{name: value} for name, value in both.items()]
    bad += [both | {"AWS_POLLY_REGION": "evil.com/"}, both | {"AWS_POLLY_VOICE": "<speak>"}]
    for env in bad:
        with pytest.raises(ValidationError):
            Settings.from_env(REAL | env)


def test_words_are_read_only_with_a_voice_for_them_and_a_region() -> None:
    word = {"AWS_POLLY_WORD_VOICE": "Amy"}
    both = word | {"AWS_POLLY_REGION": "ap-south-1", "AWS_POLLY_VOICE": "Joanna"}
    # A voice alone is no error: the file that names it may run where nothing is read aloud.
    for env in (ENV, REAL, REAL | word, ENV | dict.fromkeys(both, "")):
        assert Settings.from_env(env).word_voice is None
    assert Settings.from_env(REAL | both).word_voice == "Amy"
    with pytest.raises(ValidationError):
        Settings.from_env(REAL | both | {"AWS_POLLY_WORD_VOICE": "<speak>"})
