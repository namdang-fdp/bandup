from collections.abc import Mapping
from typing import Annotated, Literal

from pydantic import BaseModel, ConfigDict, Field, SecretStr


class Settings(BaseModel):
    # Errors must not print a rejected secret.
    model_config = ConfigDict(frozen=True, hide_input_in_errors=True)

    service_key: Annotated[SecretStr, Field(alias="AI_SERVICE_KEY", min_length=32)]
    database_url: Annotated[SecretStr, Field(alias="AI_DATABASE_URL", min_length=1)]
    # Required on purpose: a deployment must never fall back to the fake by accident.
    provider: Annotated[Literal["fake"], Field(alias="AI_PROVIDER")]

    @classmethod
    def from_env(cls, env: Mapping[str, str]) -> Settings:
        return cls.model_validate(dict(env))
