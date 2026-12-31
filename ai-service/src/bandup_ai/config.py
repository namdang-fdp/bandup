from collections.abc import Mapping
from typing import Annotated, Literal, Self

from pydantic import AfterValidator, BaseModel, ConfigDict, Field, SecretStr, model_validator

ORIGIN = r"^https?://[A-Za-z0-9.-]+(:[0-9]+)?$"
# {side} stands for the backend that serves now, see platform.deployment.
BACKEND = r"^https?://[A-Za-z0-9.-]*(\{side\})?[A-Za-z0-9.-]+(:[0-9]+)?$"
AWS_REGION = r"^[a-z]{2}(-[a-z]+)+-[0-9]$"
OPTIONAL = (
    "AI_MEDIA_ORIGIN",
    "AI_BACKEND_URL",
    "AI_APP_ORIGIN",
    "AI_SIDE",
    "AWS_POLLY_REGION",
    "AWS_POLLY_VOICE",
    "AWS_POLLY_WORD_VOICE",
)


def _bare(origin: str | None) -> str | None:
    """Browsers name an origin without the slash that people like to add."""
    return origin.removesuffix("/") if origin else origin


class RealSettings(BaseModel):
    # Errors must not print a rejected secret.
    model_config = ConfigDict(frozen=True, hide_input_in_errors=True)

    foundry_endpoint: Annotated[
        str, Field(alias="AZURE_FOUNDRY_ENDPOINT", pattern=r"^https://[A-Za-z0-9.-]+/?$")
    ]
    foundry_key: Annotated[SecretStr, Field(alias="AZURE_FOUNDRY_API_KEY", min_length=1)]
    speech_region: Annotated[str, Field(alias="AZURE_SPEECH_REGION", pattern=r"^[a-z0-9]+$")]
    speech_key: Annotated[SecretStr, Field(alias="AZURE_SPEECH_KEY", min_length=1)]
    # The paid key (S0), for learners when the free one is taken or used up.
    speech_region_s0: Annotated[str, Field(alias="AZURE_SPEECH_REGION_S0", pattern=r"^[a-z0-9]+$")]
    speech_key_s0: Annotated[SecretStr, Field(alias="AZURE_SPEECH_KEY_S0", min_length=1)]
    transcribe_region: Annotated[str, Field(alias="AWS_TRANSCRIBE_REGION", pattern=AWS_REGION)]
    aws_key_id: Annotated[SecretStr, Field(alias="AWS_ACCESS_KEY_ID", min_length=1)]
    aws_secret: Annotated[SecretStr, Field(alias="AWS_SECRET_ACCESS_KEY", min_length=1)]
    groq_key: Annotated[SecretStr, Field(alias="GROQ_API_KEY", min_length=1)]
    # Part of a URL.
    cloudflare_account_id: Annotated[
        str, Field(alias="CLOUDFLARE_ACCOUNT_ID", pattern=r"^[0-9a-f]{32}$")
    ]
    cloudflare_token: Annotated[SecretStr, Field(alias="CLOUDFLARE_AI_API_TOKEN", min_length=1)]


class Settings(BaseModel):
    model_config = ConfigDict(frozen=True, hide_input_in_errors=True)

    service_key: Annotated[SecretStr, Field(alias="AI_SERVICE_KEY", min_length=32)]
    database_url: Annotated[SecretStr, Field(alias="AI_DATABASE_URL", min_length=1)]
    # Required on purpose: a deployment must never fall back to the fake by accident.
    provider: Annotated[Literal["fake", "real"], Field(alias="AI_PROVIDER")]
    # The only place that media files are read from. Without it their endpoints refuse to work.
    media_origin: Annotated[str | None, Field(alias="AI_MEDIA_ORIGIN", pattern=ORIGIN)] = None
    # Spring, and the site that may open the speaking room. Without both there is no room.
    backend_url: Annotated[str | None, Field(alias="AI_BACKEND_URL", pattern=BACKEND)] = None
    app_origin: Annotated[
        str | None,
        Field(alias="AI_APP_ORIGIN", pattern=ORIGIN.replace("$", "/?$")),
        AfterValidator(_bare),
    ] = None
    # During a release two of this service run. Browsers name the one that has their room.
    side: Annotated[Literal["a", "b"] | None, Field(alias="AI_SIDE")] = None
    # Where Amazon Polly reads aloud, and as whom. Without both nothing is read aloud. The fake
    # needs them too, so that a machine without them looks like production before it is turned on.
    polly_region: Annotated[str | None, Field(alias="AWS_POLLY_REGION", pattern=AWS_REGION)] = None
    # Only a voice that has the neural engine in that region works.
    polly_voice: Annotated[
        str | None, Field(alias="AWS_POLLY_VOICE", pattern=r"^[A-Z][A-Za-z]{1,30}$")
    ] = None
    # Reads the words of public decks, in the same region. Without one of the two it does not.
    polly_word_voice: Annotated[
        str | None, Field(alias="AWS_POLLY_WORD_VOICE", pattern=r"^[A-Z][A-Za-z]{1,30}$")
    ] = None
    # Open at once, about 15 MB of memory each. Spring lets as many in: give both the same number.
    speaking_rooms: Annotated[int, Field(alias="SPEAKING_ROOMS", ge=1, le=50)] = 5
    # Set exactly when the provider is real.
    real: RealSettings | None = None

    @property
    def word_voice(self) -> str | None:
        return self.polly_word_voice if self.polly_region else None

    @model_validator(mode="after")
    def _reads_somewhere_as_somebody(self) -> Self:
        if (self.polly_region is None) != (self.polly_voice is None):
            raise ValueError("AWS_POLLY_REGION and AWS_POLLY_VOICE belong together")
        return self

    @classmethod
    def from_env(cls, env: Mapping[str, str]) -> Settings:
        real = RealSettings.model_validate(dict(env)) if env.get("AI_PROVIDER") == "real" else None
        # Compose passes a missing variable as an empty one.
        optional = {name: env.get(name) or None for name in OPTIONAL}
        rooms = env.get("SPEAKING_ROOMS") or cls.model_fields["speaking_rooms"].default
        return cls.model_validate({**env, **optional, "SPEAKING_ROOMS": rooms, "real": real})
