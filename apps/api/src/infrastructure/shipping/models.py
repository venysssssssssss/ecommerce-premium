"""Value objects for shipping quotes."""

from __future__ import annotations

import re
from dataclasses import dataclass
from decimal import Decimal

_CEP_RE = re.compile(r"^\d{8}$")


def normalize_cep(cep: str) -> str:
    """Strip formatting from a Brazilian CEP, returning 8 digits.

    Raises ValueError if the result is not 8 digits.
    """
    digits = re.sub(r"\D", "", cep or "")
    if not _CEP_RE.match(digits):
        raise ValueError(f"invalid CEP: {cep!r}")
    return digits


@dataclass(frozen=True)
class ShippingPackage:
    """Physical dimensions/weight of the cart being shipped."""

    weight_grams: int
    length_cm: int = 20
    width_cm: int = 15
    height_cm: int = 10

    @property
    def weight_kg(self) -> float:
        return max(self.weight_grams, 1) / 1000.0


@dataclass(frozen=True)
class ShippingOption:
    """A single freight quote returned by a provider."""

    service: str  # e.g. "PAC", "SEDEX", "Econômico"
    carrier: str  # e.g. "Correios", "Melhor Envio"
    cost: Decimal
    days: int  # estimated delivery, business days

    def as_dict(self) -> dict[str, object]:
        return {
            "service": self.service,
            "carrier": self.carrier,
            "cost": float(self.cost),
            "days": self.days,
        }


@dataclass(frozen=True)
class CepAddress:
    """Result of a server-side CEP lookup."""

    cep: str
    street: str = ""
    neighborhood: str = ""
    city: str = ""
    state: str = ""

    def as_dict(self) -> dict[str, str]:
        return {
            "cep": self.cep,
            "street": self.street,
            "neighborhood": self.neighborhood,
            "city": self.city,
            "state": self.state,
        }
