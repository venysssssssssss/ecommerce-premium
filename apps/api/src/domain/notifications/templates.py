from __future__ import annotations

from dataclasses import dataclass
from typing import Any

from apps.api.src.domain.notifications.models import NotificationChannel, NotificationEvent


@dataclass
class NotificationTemplate:
    """A notification template keyed by channel and event type."""

    template_id: str
    channel: NotificationChannel
    event_type: str  # matches NotificationEvent values or custom event types
    subject_template: str
    body_template: str
    locale: str = "pt-BR"

    # Simple {var} substitution (not Jinja2, to keep it dependency-free).
    # For Jinja2, set use_jinja2=True and install jinja2.
    use_jinja2: bool = False


class TemplateEngine:
    """Renders notification templates with variable substitution.

    Supports both simple ``{var}`` formatting and optional Jinja2 rendering.
    """

    def render(self, template: NotificationTemplate, context: dict[str, Any]) -> tuple[str, str]:
        """Return (subject, body) after substituting context variables."""
        if template.use_jinja2:
            return self._render_jinja2(template, context)
        return self._render_simple(template, context)

    def _render_simple(
        self, template: NotificationTemplate, context: dict[str, Any]
    ) -> tuple[str, str]:
        # Use str.format_map with a default dict so missing keys are left as-is.
        ctx = _SafeFormatMap(context)
        subject = template.subject_template.format_map(ctx)
        body = template.body_template.format_map(ctx)
        return subject, body

    def _render_jinja2(
        self, template: NotificationTemplate, context: dict[str, Any]
    ) -> tuple[str, str]:
        try:
            from jinja2 import BaseLoader, Environment, StrictUndefined
        except ImportError:
            return self._render_simple(template, context)

        env = Environment(loader=BaseLoader(), undefined=StrictUndefined)
        subject = env.from_string(template.subject_template).render(**context)
        body = env.from_string(template.body_template).render(**context)
        return subject, body


class _SafeFormatMap(dict[str, Any]):
    """dict subclass that returns the placeholder itself for missing keys."""

    def __missing__(self, key: str) -> str:
        return "{" + key + "}"


# ============================================================
# Pre-defined templates
# ============================================================

DEFAULT_TEMPLATES: list[NotificationTemplate] = [
    # -- OrderCreated ----------------------------------------------------------
    NotificationTemplate(
        template_id="order_created_email",
        channel=NotificationChannel.EMAIL,
        event_type=NotificationEvent.ORDER_CREATED,
        subject_template="[FAST SHOPPING] Pedido #{order_number} recebido!",
        body_template=(
            "Olá {customer_name},\n\n"
            "Seu pedido #{order_number} foi recebido e está aguardando pagamento.\n\n"
            "Resumo:\n"
            "  {items_summary}\n"
            "  Total: R$ {total}\n\n"
            "Forma de pagamento: {payment_method}\n"
            "Prazo de entrega: {delivery_estimate}\n\n"
            "Acompanhe seu pedido: {tracking_url}\n\n"
            "Atenciosamente,\n"
            "Equipe FAST SHOPPING"
        ),
    ),
    NotificationTemplate(
        template_id="order_created_whatsapp",
        channel=NotificationChannel.WHATSAPP,
        event_type=NotificationEvent.ORDER_CREATED,
        subject_template="",
        body_template=(
            "🛒 *Pedido #{order_number} recebido!*\n\n"
            "Olá {customer_name}, recebemos seu pedido.\n"
            "Total: R$ {total}\n"
            "Pagamento: {payment_method}\n\n"
            "Acompanhe: {tracking_url}"
        ),
    ),
    # -- OrderPaid -------------------------------------------------------------
    NotificationTemplate(
        template_id="order_paid_email",
        channel=NotificationChannel.EMAIL,
        event_type=NotificationEvent.ORDER_PAID,
        subject_template="[FAST SHOPPING] Pagamento confirmado - Pedido #{order_number}",
        body_template=(
            "Olá {customer_name},\n\n"
            "O pagamento do pedido #{order_number} foi confirmado.\n\n"
            "Seu pedido está sendo preparado e em breve será enviado.\n"
            "Prazo de entrega: {delivery_estimate}\n\n"
            "Acompanhe: {tracking_url}\n\n"
            "Atenciosamente,\n"
            "Equipe FAST SHOPPING"
        ),
    ),
    NotificationTemplate(
        template_id="order_paid_whatsapp",
        channel=NotificationChannel.WHATSAPP,
        event_type=NotificationEvent.ORDER_PAID,
        subject_template="",
        body_template=(
            "✅ *Pagamento confirmado!*\n\n"
            "Pedido #{order_number} pago.\n"
            "Entrega: {delivery_estimate}\n"
            "Acompanhe: {tracking_url}"
        ),
    ),
    # -- OrderShipped ----------------------------------------------------------
    NotificationTemplate(
        template_id="order_shipped_email",
        channel=NotificationChannel.EMAIL,
        event_type=NotificationEvent.ORDER_SHIPPED,
        subject_template="[FAST SHOPPING] Seu pedido #{order_number} foi enviado!",
        body_template=(
            "Olá {customer_name},\n\n"
            "Seu pedido #{order_number} foi enviado!\n\n"
            "Código de rastreio: {tracking_code}\n"
            "Transportadora: {carrier}\n"
            "Previsão de entrega: {delivery_estimate}\n\n"
            "Acompanhe: {tracking_url}\n\n"
            "Atenciosamente,\n"
            "Equipe FAST SHOPPING"
        ),
    ),
    NotificationTemplate(
        template_id="order_shipped_whatsapp",
        channel=NotificationChannel.WHATSAPP,
        event_type=NotificationEvent.ORDER_SHIPPED,
        subject_template="",
        body_template=(
            "📦 *Pedido enviado!*\n\n"
            "Pedido #{order_number}\n"
            "Rastreio: {tracking_code}\n"
            "Transportadora: {carrier}\n"
            "Chega: {delivery_estimate}"
        ),
    ),
    # -- OrderCanceled ---------------------------------------------------------
    NotificationTemplate(
        template_id="order_canceled_email",
        channel=NotificationChannel.EMAIL,
        event_type=NotificationEvent.ORDER_CANCELED,
        subject_template="[FAST SHOPPING] Pedido #{order_number} cancelado",
        body_template=(
            "Olá {customer_name},\n\n"
            "O pedido #{order_number} foi cancelado.\n"
            "Motivo: {cancel_reason}\n\n"
            "Se o pagamento já foi realizado, o estorno será processado em até 7 dias úteis.\n\n"
            "Qualquer dúvida, entre em contato conosco.\n\n"
            "Atenciosamente,\n"
            "Equipe FAST SHOPPING"
        ),
    ),
    NotificationTemplate(
        template_id="order_canceled_whatsapp",
        channel=NotificationChannel.WHATSAPP,
        event_type=NotificationEvent.ORDER_CANCELED,
        subject_template="",
        body_template=(
            "❌ *Pedido #{order_number} cancelado*\n\n"
            "Motivo: {cancel_reason}\n"
            "Estorno em até 7 dias úteis."
        ),
    ),
    # -- WelcomeNewCustomer -----------------------------------------------------
    NotificationTemplate(
        template_id="welcome_email",
        channel=NotificationChannel.EMAIL,
        event_type="welcome_new_customer",
        subject_template="Bem-vindo(a) à FAST SHOPPING, {customer_name}!",
        body_template=(
            "Olá {customer_name},\n\n"
            "Seja bem-vindo(a) à FAST SHOPPING!\n\n"
            "Aqui você encontra celulares, acessórios e eletrônicos com os melhores preços "
            "e entrega rápida para todo o Brasil.\n\n"
            "Aproveite {discount_coupon} na sua primeira compra com o cupom: *{coupon_code}*\n\n"
            "Acesse: {store_url}\n\n"
            "Atenciosamente,\n"
            "Equipe FAST SHOPPING"
        ),
    ),
    NotificationTemplate(
        template_id="welcome_whatsapp",
        channel=NotificationChannel.WHATSAPP,
        event_type="welcome_new_customer",
        subject_template="",
        body_template=(
            "🎉 *Bem-vindo(a) à FAST SHOPPING, {customer_name}!*\n\n"
            "Celulares e acessórios com os melhores preços.\n"
            "Use o cupom *{coupon_code}* na primeira compra!\n\n"
            "👉 {store_url}"
        ),
    ),
]


def get_default_template(
    event_type: str,
    channel: NotificationChannel,
) -> NotificationTemplate | None:
    """Look up a pre-defined template by event type and channel."""
    for tpl in DEFAULT_TEMPLATES:
        if tpl.event_type == event_type and tpl.channel == channel:
            return tpl
    return None
