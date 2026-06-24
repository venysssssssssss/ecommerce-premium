from __future__ import annotations

import re
from dataclasses import dataclass
from typing import Any
from uuid import uuid4

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from apps.api.src.api.v1.dependencies.auth import require_auth, require_permission, require_store
from apps.api.src.core.database import get_db
from apps.api.src.infrastructure.db.models import MessageTemplate, Store

router = APIRouter(
    dependencies=[Depends(require_auth), Depends(require_permission("manage_settings"))]
)

ALLOWED_VARIABLES = {
    "customer_name",
    "order_number",
    "payment_link",
    "pix_code",
    "product_name",
    "store_name",
}
PLACEHOLDER_RE = re.compile(r"{{\s*([a-zA-Z_][a-zA-Z0-9_]*)\s*}}")


@dataclass(frozen=True)
class DefaultTemplate:
    key: str
    name: str
    body: str


DEFAULT_TEMPLATES: tuple[DefaultTemplate, ...] = (
    DefaultTemplate(
        "product_recommendation",
        "Produto recomendado",
        "{{customer_name}}, boa opção para sua próxima compra na {{store_name}}: "
        "{{product_name}}. Veja aqui: {{payment_link}}",
    ),
    DefaultTemplate(
        "abandoned_cart",
        "Carrinho abandonado",
        "{{customer_name}}, seu carrinho na {{store_name}} ainda está reservado. "
        "Finalize em poucos cliques: {{payment_link}}",
    ),
    DefaultTemplate(
        "pix_pending",
        "Pedido aguardando Pix",
        "{{customer_name}}, o pedido {{order_number}} aguarda pagamento Pix. "
        "Use o código {{pix_code}} ou pague pelo link: {{payment_link}}",
    ),
    DefaultTemplate(
        "order_paid",
        "Pedido pago",
        "Pagamento confirmado, {{customer_name}}. "
        "O pedido {{order_number}} entrou em preparo na {{store_name}}.",
    ),
    DefaultTemplate(
        "ready_for_pickup",
        "Pronto para retirada",
        "{{customer_name}}, o pedido {{order_number}} está pronto para retirada na {{store_name}}.",
    ),
    DefaultTemplate(
        "flash_promo",
        "Promoção relâmpago",
        "Oferta por tempo limitado na {{store_name}}: {{product_name}}. "
        "Compre aqui: {{payment_link}}",
    ),
    DefaultTemplate(
        "post_sale_review",
        "Pós-venda/review",
        "{{customer_name}}, como foi o pedido {{order_number}}? "
        "Avalie sua compra e ajude a {{store_name}} a vender melhor.",
    ),
)
DEFAULT_BY_KEY = {template.key: template for template in DEFAULT_TEMPLATES}


class TemplateUpdate(BaseModel):
    body: str = Field(min_length=1, max_length=2000)


class TemplateRender(BaseModel):
    variables: dict[str, str] = Field(default_factory=dict)


def _placeholders(body: str) -> set[str]:
    return {match.group(1) for match in PLACEHOLDER_RE.finditer(body)}


def _validate_template_body(body: str) -> None:
    invalid = sorted(_placeholders(body) - ALLOWED_VARIABLES)
    if invalid:
        raise HTTPException(
            status_code=422,
            detail=f"Variável inválida: {', '.join(invalid)}",
        )


def _render(body: str, variables: dict[str, str], store: Store) -> str:
    values = {name: variables.get(name, "") for name in ALLOWED_VARIABLES}
    values["store_name"] = variables.get("store_name") or store.name

    def replace(match: re.Match[str]) -> str:
        key = match.group(1)
        return values.get(key, "")

    rendered = PLACEHOLDER_RE.sub(replace, body)
    return rendered.replace("undefined", "").strip()


def _template_payload(
    default: DefaultTemplate,
    custom: MessageTemplate | None,
) -> dict[str, Any]:
    body = custom.body if custom else default.body
    return {
        "id": str(custom.id) if custom else default.key,
        "key": default.key,
        "name": custom.name if custom else default.name,
        "body": body,
        "default_body": default.body,
        "allowed_variables": sorted(ALLOWED_VARIABLES),
        "is_custom": custom is not None,
        "updated_at": custom.updated_at.isoformat() if custom else None,
    }


async def _custom_templates(db: AsyncSession, store: Store) -> dict[str, MessageTemplate]:
    result = await db.execute(
        select(MessageTemplate).where(MessageTemplate.store_id == store.id)
    )
    return {template.key: template for template in result.scalars().all()}


def _default_or_404(key: str) -> DefaultTemplate:
    default = DEFAULT_BY_KEY.get(key)
    if default is None:
        raise HTTPException(status_code=404, detail="Template não encontrado")
    return default


@router.get("/message-templates")
async def list_message_templates(
    db: AsyncSession = Depends(get_db),
    store: Store = Depends(require_store),
) -> dict[str, Any]:
    custom_by_key = await _custom_templates(db, store)
    return {
        "data": [
            _template_payload(default, custom_by_key.get(default.key))
            for default in DEFAULT_TEMPLATES
        ]
    }


@router.patch("/message-templates/{key}")
async def update_message_template(
    key: str,
    body: TemplateUpdate,
    db: AsyncSession = Depends(get_db),
    store: Store = Depends(require_store),
) -> dict[str, Any]:
    default = _default_or_404(key)
    _validate_template_body(body.body)

    result = await db.execute(
        select(MessageTemplate).where(
            MessageTemplate.store_id == store.id,
            MessageTemplate.key == key,
        )
    )
    template = result.scalar_one_or_none()
    if template is None:
        template = MessageTemplate(
            id=uuid4(),
            store_id=store.id,
            key=key,
            name=default.name,
            body=body.body,
        )
        db.add(template)
    else:
        template.body = body.body
        template.name = default.name
    await db.commit()
    await db.refresh(template)
    return {"data": _template_payload(default, template)}


@router.post("/message-templates/{key}/render")
async def render_message_template(
    key: str,
    body: TemplateRender,
    db: AsyncSession = Depends(get_db),
    store: Store = Depends(require_store),
) -> dict[str, Any]:
    default = _default_or_404(key)
    custom_by_key = await _custom_templates(db, store)
    payload = _template_payload(default, custom_by_key.get(key))
    return {"data": {"message": _render(payload["body"], body.variables, store)}}


@router.post("/message-templates/{key}/restore")
async def restore_message_template(
    key: str,
    db: AsyncSession = Depends(get_db),
    store: Store = Depends(require_store),
) -> dict[str, Any]:
    default = _default_or_404(key)
    result = await db.execute(
        select(MessageTemplate).where(
            MessageTemplate.store_id == store.id,
            MessageTemplate.key == key,
        )
    )
    template = result.scalar_one_or_none()
    if template is not None:
        await db.delete(template)
        await db.commit()
    return {"data": _template_payload(default, None)}


FASTSHOPPING_EMAIL_LAYOUT = """<!DOCTYPE html>
<html>
<head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Notificação FastShopping</title>
    <style>
        body {
            font-family: 'Hanken Grotesk', Arial, system-ui, sans-serif;
            background-color: #F8F8FA;
            color: #0A0A0B;
            margin: 0;
            padding: 0;
            -webkit-font-smoothing: antialiased;
        }
        .container {
            max-width: 600px;
            margin: 40px auto;
            background-color: #FFFFFF;
            border: 1px solid #E5E5EA;
            border-radius: 18px;
            overflow: hidden;
            box-shadow: 0 4px 16px rgba(10, 10, 11, 0.06);
        }
        .header {
            background: #FFFFFF;
            padding: 30px 24px;
            border-bottom: 1px solid #E5E5EA;
        }
        .brand {
            display: inline-flex;
            align-items: center;
            gap: 12px;
            text-decoration: none;
            color: #0A0A0B;
        }
        .mark {
            width: 34px;
            height: 34px;
            display: inline-block;
        }
        .wordmark {
            font-family: 'Bricolage Grotesque', Arial, system-ui, sans-serif;
            font-size: 26px;
            font-weight: 800;
            letter-spacing: -0.04em;
            color: #0A0A0B;
        }
        .wordmark strong { color: #00875C; }
        .content {
            padding: 36px 30px;
            line-height: 1.62;
            color: #161619;
            font-size: 16px;
        }
        .content a, .content .cta {
            color: #00875C;
            font-weight: 700;
        }
        .footer {
            padding: 20px 30px;
            background-color: #F8F8FA;
            border-top: 1px solid #E5E5EA;
            text-align: center;
            font-family: 'JetBrains Mono', ui-monospace, monospace;
            font-size: 11px;
            color: #6E6E78;
        }
        .footer a {
            color: #00875C;
            text-decoration: none;
        }
    </style>
</head>
<body>
    <div class="container">
        <div class="header">
            <span class="brand">
                <svg class="mark" viewBox="0 0 48 48" role="img" aria-label="FastShopping">
                    <rect x="6" y="26" width="10" height="16" rx="5"
                        transform="skewX(-13)" fill="#0A0A0B"/>
                    <rect x="19" y="17" width="10" height="25" rx="5"
                        transform="skewX(-13)" fill="#0A0A0B"/>
                    <rect x="32" y="8" width="10" height="34" rx="5"
                        transform="skewX(-13)" fill="#00E599"/>
                </svg>
                <span class="wordmark">Fast<strong>Shopping</strong></span>
            </span>
        </div>
        <div class="content">
            {{CONTENT}}
        </div>
        <div class="footer">
            <p>Você recebeu este e-mail da loja <strong>{{STORE_NAME}}</strong>.</p>
            <p>FastShopping &copy; 2026 &middot; Direto ao ponto.</p>
        </div>
    </div>
</body>
</html>
"""


def render_email_html(content: str, store_name: str) -> str:
    """Render a text/markdown body inside the branded HTML email layout."""
    paragraphs = content.replace("\n\n", "</p><p>").replace("\n", "<br>")
    html_content = f"<p>{paragraphs}</p>"
    return FASTSHOPPING_EMAIL_LAYOUT.replace("{{CONTENT}}", html_content).replace(
        "{{STORE_NAME}}", store_name
    )


@router.post("/message-templates/{key}/preview-email")
async def preview_email_template(
    key: str,
    body: TemplateRender,
    db: AsyncSession = Depends(get_db),
    store: Store = Depends(require_store),
) -> dict[str, str]:
    """Render the email template content inside the HTML brand layout and return it."""
    default = _default_or_404(key)
    custom_by_key = await _custom_templates(db, store)
    payload = _template_payload(default, custom_by_key.get(key))
    rendered_text = _render(payload["body"], body.variables, store)

    html = render_email_html(rendered_text, store.name)
    return {"html": html}

