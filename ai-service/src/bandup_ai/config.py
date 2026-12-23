from collections.abc import Mapping
from decimal import Decimal
from typing import Annotated, Literal

from pydantic import AfterValidator, BaseModel, ConfigDict, Field, SecretStr


def _https(url: SecretStr) -> SecretStr:
    if not url.get_secret_value().startswith("https://"):
        raise ValueError("must be an https URL")
    return url


class AzureSettings(BaseModel):
    # Errors must not print a rejected secret.
    model_config = ConfigDict(frozen=True, hide_input_in_errors=True)

    foundry_endpoint: Annotated[
        str, Field(alias="AZURE_FOUNDRY_ENDPOINT", pattern=r"^https://[A-Za-z0-9.-]+/?$")
    ]
    foundry_key: Annotated[SecretStr, Field(alias="AZURE_FOUNDRY_API_KEY", min_length=1)]
    speech_region: Annotated[str, Field(alias="AZURE_SPEECH_REGION", pattern=r"^[a-z0-9]+$")]
    speech_key: Annotated[SecretStr, Field(alias="AZURE_SPEECH_KEY", min_length=1)]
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
    provider: Annotated[Literal["fake", "azure"], Field(alias="AI_PROVIDER")]
    # Set exactly when the provider is azure.
    azure: AzureSettings | None = None

    @classmethod
    def from_env(cls, env: Mapping[str, str]) -> Settings:
        azure = (
            AzureSettings.model_validate(dict(env)) if env.get("AI_PROVIDER") == "azure" else None
        )
        return cls.model_validate({**env, "azure": azure})
