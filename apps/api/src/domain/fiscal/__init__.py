"""Fiscal document domain — pluggable NF-e provider.

Implements a clean adapter interface (`FiscalProvider`) so a real NF-e
provider (e.g. Focus NFe, Bling, eNotas) can be plugged in later without
changing the domain or API layers.

Sprint E2N C7 — stub provider returns "pending" for every request.
"""

from __future__ import annotations

from abc import ABC, abstractmethod
from dataclasses import dataclass, field
from datetime import datetime
from enum import StrEnum
from typing import Any


class FiscalStatus(StrEnum):
    PENDING = "pending"
    PROCESSING = "processing"
    AUTHORIZED = "authorized"
    REJECTED = "rejected"
    CANCELLED = "cancelled"


@dataclass
class FiscalDocument:
    """Represents a fiscal document (NF-e / NFC-e / NFS-e)."""

    order_id: str
    status: FiscalStatus = FiscalStatus.PENDING
    document_number: str | None = None
    access_key: str | None = None  # 44-digit NF-e access key
    xml_url: str | None = None
    pdf_url: str | None = None
    provider_ref: str | None = None  # external ID in the provider system
    error_message: str | None = None
    issued_at: datetime | None = None
    metadata: dict[str, Any] = field(default_factory=dict)


class FiscalProvider(ABC):
    """Abstract base for NF-e emission providers.

    Implement this interface to integrate a real fiscal provider.
    The adapter must handle: emit, cancel, status check, and PDF retrieval.
    """

    @abstractmethod
    async def emit(self, order_id: str, payload: dict[str, Any]) -> FiscalDocument:
        """Request NF-e emission for an order. Returns doc with at least status."""
        ...

    @abstractmethod
    async def cancel(self, document: FiscalDocument, reason: str) -> FiscalDocument:
        """Cancel a previously authorized NF-e."""
        ...

    @abstractmethod
    async def check_status(self, document: FiscalDocument) -> FiscalDocument:
        """Poll the provider for the current status of a pending document."""
        ...

    @abstractmethod
    async def get_pdf_url(self, document: FiscalDocument) -> str | None:
        """Return a download URL for the DANFE PDF, or None if unavailable."""
        ...


class StubFiscalProvider(FiscalProvider):
    """Stub provider — always returns PENDING.

    Used when no real fiscal provider is configured.
    The admin UI shows "pending provider" for every request.
    """

    async def emit(self, order_id: str, payload: dict[str, Any]) -> FiscalDocument:
        return FiscalDocument(
            order_id=order_id,
            status=FiscalStatus.PENDING,
            error_message=(
                "Nenhum provedor fiscal configurado. Configure um provedor para emitir NF-e."
            ),
            metadata={"provider": "stub"},
        )

    async def cancel(self, document: FiscalDocument, reason: str) -> FiscalDocument:
        document.status = FiscalStatus.PENDING
        document.error_message = "Cancelamento indisponível — provedor fiscal não configurado."
        return document

    async def check_status(self, document: FiscalDocument) -> FiscalDocument:
        document.status = FiscalStatus.PENDING
        return document

    async def get_pdf_url(self, document: FiscalDocument) -> str | None:
        return None


def get_fiscal_provider() -> FiscalProvider:
    """Factory that returns the active fiscal provider.

    Currently always returns the stub. When a real provider is integrated,
    this factory should read from settings/env (e.g. FISCAL_PROVIDER=focusnfe)
    and return the appropriate adapter.
    """
    # TODO: Read settings.fiscal_provider and instantiate the real adapter
    return StubFiscalProvider()
