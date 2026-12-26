from collections.abc import Mapping
from decimal import Decimal
from typing import Annotated, Literal

from pydantic import AfterValidator, BaseModel, ConfigDict, Field, SecretStr

ORIGIN = r"^https?://[A-Za-z0-9.-]+(:[0-9]+)?$"
OPTIONAL = ("AI_MEDIA_ORIGIN", "AI_BACKEND_URL", "AI_APP_ORIGIN")


def _https(url: SecretStr) -> SecretStr:
    if not url.get_secret_value().startswith("https://"):
        raise ValueError("must be an https URL")
    return url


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
    groq_key: Annotated[SecretStr, Field(alias="GROQ_API_KEY", min_length=1)]
    # Part of a URL.
    cloudflare_account_id: Annotated[
        str, Field(alias="CLOUDFLARE_ACCOUNT_ID", pattern=r"^[0-9a-f]{32}$")
    ]
    cloudflare_token: Annotated[SecretStr, Field(alias="CLOUDFLARE_AI_API_TOKEN", min_length=1)]
    monthly_alert_usd: Annotated[
        Decimal, Field(alias="AI_MONTHLY_ALERT_USD", gt=0, max_digits=14, decimal_places=2)
    ]
    alert_webhook_url: Annotated[
        SecretStr, Field(alias="AI_ALERT_WEBHOOK_URL"), AfterValidator(_https)
    ]


class Settings(BaseModel):
    model_config = ConfigDict(frozen=True, hide_input_in_errors=True)

    service_key: Annotated[SecretStr, Field(alias="AI_SERVICE_KEY", min_length=32)]
    database_url: Annotated[SecretStr, Field(alias="AI_DATABASE_URL", min_length=1)]
    # Required on purpose: a deployment must never fall back to the fake by accident.
    provider: Annotated[Literal["fake", "real"], Field(alias="AI_PROVIDER")]
    # The only place that media files are read from. Without it their endpoints refuse to work.
    media_origin: Annotated[str | None, Field(alias="AI_MEDIA_ORIGIN", pattern=ORIGIN)] = None
    # Spring, and the site that may open the speaking room. Without both there is no room.
    backend_url: Annotated[str | None, Field(alias="AI_BACKEND_URL", pattern=ORIGIN)] = None
    app_origin: Annotated[
        str | None,
        Field(alias="AI_APP_ORIGIN", pattern=ORIGIN.replace("$", "/?$")),
        AfterValidator(_bare),
    ] = None
    # Set exactly when the provider is real.
    real: RealSettings | None = None

    @classmethod
    def from_env(cls, env: Mapping[str, str]) -> Settings:
        real = RealSettings.model_validate(dict(env)) if env.get("AI_PROVIDER") == "real" else None
        # Compose passes a missing variable as an empty one.
        optional = {name: env.get(name) or None for name in OPTIONAL}
        return cls.model_validate({**env, **optional, "real": real})
