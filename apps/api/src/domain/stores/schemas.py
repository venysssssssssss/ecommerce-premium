from __future__ import annotations

from typing import Literal

from pydantic import BaseModel, Field, field_validator, model_validator

HexColor = str


class ThemeTokens(BaseModel):
    paper: HexColor
    paper_2: HexColor
    card: HexColor
    ink: HexColor
    ink_2: HexColor
    mute: HexColor
    accent: HexColor
    accent_soft: HexColor
    accent_ink: HexColor
    alert: HexColor
    radius: int = Field(ge=0, le=64)
    paper_chroma: float = Field(ge=0, le=1)

    @field_validator(
        "paper",
        "paper_2",
        "card",
        "ink",
        "ink_2",
        "mute",
        "accent",
        "accent_soft",
        "accent_ink",
        "alert",
    )
    @classmethod
    def validate_hex_color(cls, value: str) -> str:
        if len(value) != 7 or not value.startswith("#"):
            raise ValueError("Color must use #RRGGBB format")
        try:
            int(value[1:], 16)
        except ValueError as exc:
            raise ValueError("Color must use #RRGGBB format") from exc
        return value.upper()


class ThemeFonts(BaseModel):
    display: str = Field(min_length=1, max_length=80)
    body: str = Field(min_length=1, max_length=80)
    mono: str = Field(min_length=1, max_length=80)


class ThemeConfig(BaseModel):
    template: Literal["hangar", "obra", "bossa", "custom"]
    tokens: ThemeTokens
    fonts: ThemeFonts
    wordmark: str = Field(min_length=1, max_length=120)
    voice: Literal["comercial", "industrial", "editorial"]
    mode: Literal["light", "dark"] = "light"


class WhatsAppConfig(BaseModel):
    enabled: bool = False
    number: str = Field(default="", max_length=32)


class MerchConfig(BaseModel):
    featured_categories: list[str] = Field(default_factory=list, max_length=12)
    proof_module: Literal["battery", "material", "ingredient"]
    urgency_rule: Literal["stock", "pickup", "edition"]
    payment_priority: list[Literal["pix", "card", "boleto"]] = Field(min_length=1, max_length=3)
    whatsapp: WhatsAppConfig = Field(default_factory=WhatsAppConfig)

    @field_validator("featured_categories")
    @classmethod
    def validate_category_slugs(cls, values: list[str]) -> list[str]:
        for value in values:
            if not value or len(value) > 80:
                raise ValueError("Category slug must be 1-80 characters")
        if len(set(values)) != len(values):
            raise ValueError("Featured categories cannot contain duplicates")
        return values

    @field_validator("payment_priority")
    @classmethod
    def validate_payment_priority(cls, values: list[str]) -> list[str]:
        if len(set(values)) != len(values):
            raise ValueError("Payment priority cannot contain duplicates")
        return values


class StoreSettings(BaseModel):
    theme: ThemeConfig
    merch: MerchConfig

    @model_validator(mode="after")
    def custom_template_allows_custom_tokens(self) -> StoreSettings:
        return self


DEFAULT_STORE_SETTINGS = StoreSettings(
    theme=ThemeConfig(
        template="hangar",
        tokens=ThemeTokens(
            paper="#0F0F11",
            paper_2="#17171A",
            card="#202024",
            ink="#E8E5DE",
            ink_2="#B8B2A8",
            mute="#7C7468",
            accent="#C56A3A",
            accent_soft="#F2D7C7",
            accent_ink="#0F0F11",
            alert="#F59E0B",
            radius=18,
            paper_chroma=0.04,
        ),
        fonts=ThemeFonts(
            display="Space Grotesk",
            body="Space Grotesk",
            mono="IBM Plex Mono",
        ),
        wordmark="FAST SHOPPING",
        voice="comercial",
    ),
    merch=MerchConfig(
        featured_categories=[],
        proof_module="battery",
        urgency_rule="stock",
        payment_priority=["pix", "card", "boleto"],
        whatsapp=WhatsAppConfig(enabled=False, number=""),
    ),
)


def parse_store_settings(raw: object) -> StoreSettings:
    if not isinstance(raw, dict):
        return DEFAULT_STORE_SETTINGS
    try:
        return StoreSettings.model_validate(raw)
    except ValueError:
        return DEFAULT_STORE_SETTINGS
