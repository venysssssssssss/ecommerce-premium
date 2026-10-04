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
    # Surfaced on the storefront top strip; None/0 → no free-shipping claim.
    free_shipping_min_total: float | None = Field(default=None, ge=0)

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


# Canonical per-template tokens/fonts — mirror packages/ui/src/themes/presets.ts.
# The storefront merges these with any per-store overrides; keeping them in sync
# here ensures the public config API returns visually distinct themes per template.
PRESET_TOKENS: dict[str, dict[str, object]] = {
    "hangar": {
        "paper": "#0E1014", "paper_2": "#14171C", "card": "#1A1E25",
        "ink": "#E8E5DE", "ink_2": "#C0BCB2", "mute": "#6C6E74",
        "accent": "#F5C518", "accent_soft": "#3D3520", "accent_ink": "#0E1014",
        "alert": "#FF453A", "radius": 0, "paper_chroma": 0.02,
    },
    "obra": {
        "paper": "#E8E4DC", "paper_2": "#D8D2C5", "card": "#F2EFE8",
        "ink": "#0B0B0B", "ink_2": "#2A2725", "mute": "#5D5A55",
        "accent": "#FF5500", "accent_soft": "#FFE0CC", "accent_ink": "#FFFFFF",
        "alert": "#C12E1F", "radius": 0, "paper_chroma": 0.06,
    },
    "bossa": {
        "paper": "#F4EFE8", "paper_2": "#ECE5D8", "card": "#FBF7F0",
        "ink": "#1B1916", "ink_2": "#3D3A33", "mute": "#6E6960",
        "accent": "#E85A8A", "accent_soft": "#F8D5E0", "accent_ink": "#FFFFFF",
        "alert": "#C12E1F", "radius": 8, "paper_chroma": 0.03,
    },
}
PRESET_FONTS: dict[str, dict[str, str]] = {
    "hangar": {"display": "Space Grotesk", "body": "Space Grotesk", "mono": "IBM Plex Mono"},
    "obra": {"display": "Anton", "body": "IBM Plex Sans", "mono": "IBM Plex Mono"},
    "bossa": {"display": "DM Serif Display", "body": "DM Sans", "mono": "DM Mono"},
}
PRESET_VOICE: dict[str, str] = {
    "hangar": "comercial",
    "obra": "industrial",
    "bossa": "editorial",
}


def theme_config_for_template(template: str, wordmark: str) -> ThemeConfig:
    """Build a ThemeConfig populated with the canonical tokens for a template."""
    tokens = PRESET_TOKENS.get(template, PRESET_TOKENS["hangar"])
    fonts = PRESET_FONTS.get(template, PRESET_FONTS["hangar"])
    return ThemeConfig(
        template=template,  # type: ignore[arg-type]
        tokens=ThemeTokens(**tokens),  # type: ignore[arg-type]
        fonts=ThemeFonts(**fonts),
        wordmark=wordmark,
        voice=PRESET_VOICE.get(template, "comercial"),  # type: ignore[arg-type]
    )


def parse_store_settings(raw: object) -> StoreSettings:
    if not isinstance(raw, dict):
        return DEFAULT_STORE_SETTINGS
    try:
        return StoreSettings.model_validate(raw)
    except ValueError:
        return DEFAULT_STORE_SETTINGS
