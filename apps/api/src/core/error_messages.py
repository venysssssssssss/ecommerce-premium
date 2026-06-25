"""PT-BR error codes and standardized error response helpers.

Provides a single source of truth for all backend error messages in
Brazilian Portuguese, and helper functions to build standardized
{"error": "code", "message": "user_friendly", "details": {...}} responses.

Usage:
    from apps.api.src.core.error_messages import raise_not_found, raise_forbidden
    raise_not_found("Produto", product_id)
"""

from __future__ import annotations

from typing import Any

from fastapi import HTTPException

# ── Error message dictionary (PT-BR) ──────────────────────────────────────

_ERRORS: dict[str, str] = {
    # Auth
    "auth.invalid_credentials": "Email ou senha inválidos.",
    "auth.rate_limited": "Muitas tentativas. Aguarde alguns instantes e tente novamente.",
    "auth.token_expired": "Token expirado. Solicite um novo link de recuperação.",
    "auth.token_invalid": "Token inválido ou já utilizado.",
    "auth.email_not_found": "Usuário com este e-mail não encontrado.",
    "auth.email_exists": "Este e-mail já está cadastrado.",
    "auth.access_denied": "Acesso restrito à equipe administrativa.",
    "auth.forbidden": "Você não tem permissão para acessar este recurso.",
    "auth.unauthorized": "Autenticação necessária. Faça login para continuar.",
    "auth.store_header_missing": "Cabeçalho X-Store-Slug é obrigatório.",
    "auth.store_not_found": "Loja não encontrada.",
    "auth.no_store_access": "Você não tem acesso a esta loja.",
    "auth.missing_permission": "Permissão ausente: {permission}.",
    "auth.invalid_refresh_token": "Token de atualização inválido.",
    "auth.user_not_found": "Usuário não encontrado.",

    # Resource not found
    "not_found.product": "Produto não encontrado.",
    "not_found.order": "Pedido não encontrado.",
    "not_found.customer": "Cliente não encontrado.",
    "not_found.category": "Categoria não encontrada.",
    "not_found.brand": "Marca não encontrada.",
    "not_found.variant": "Variante não encontrada.",
    "not_found.review": "Avaliação não encontrada.",
    "not_found.coupon": "Cupom não encontrado.",
    "not_found.promotion": "Promoção não encontrada.",
    "not_found.inventory": "Nível de estoque não encontrado.",
    "not_found.plan": "Plano não encontrado.",
    "not_found.user": "Usuário não encontrado.",

    # Conflict / business rules
    "conflict.slug_exists": "Já existe um registro com este slug.",
    "conflict.sku_exists": "Já existe uma variante com este SKU.",
    "conflict.category_has_children": (
        "Não é possível excluir categoria com subcategorias. Remova as categorias filhas primeiro."
    ),
    "conflict.category_has_products": (
        "Não é possível excluir categoria com produtos associados. Reatribua os produtos primeiro."
    ),

    # Validation
    "validation.invalid_uuid": "Formato de ID inválido: {field}.",
    "validation.invalid_csv": "Apenas arquivos CSV são aceitos.",
    "validation.invalid_encoding": "O arquivo deve estar codificado em UTF-8.",
    "validation.required_field": "O campo '{field}' é obrigatório.",
    "validation.invalid_price": "Preço inválido.",
    "validation.invalid_email": "Formato de e-mail inválido.",
    "validation.password_weak": "A senha deve ter no mínimo 8 caracteres.",
    "auth.password_too_weak": (
        "A senha é muito fraca. Deve ter pelo menos 8 caracteres, uma letra maiúscula, "
        "uma minúscula, um número e um caractere especial."
    ),

    # Rate limiting
    "rate_limit.login": "Muitas tentativas de login. Aguarde 1 minuto.",
    "rate_limit.register": "Muitas tentativas de cadastro. Aguarde 1 minuto.",
    "rate_limit.resend_verification": "Muitas tentativas de reenvio de e-mail. Aguarde 1 minuto.",
    "rate_limit.forgot_password": "Muitas solicitações de recuperação. Aguarde 5 minutos.",
    "rate_limit.export": "Muitas exportações. Aguarde 1 minuto.",
    "rate_limit.generic": "Muitas requisições. Aguarde alguns instantes.",

    # Generic
    "generic.internal_error": "Erro interno do servidor. Tente novamente mais tarde.",
    "generic.not_found": "Recurso não encontrado.",
    "generic.unauthorized": "Não autorizado.",
    "generic.forbidden": "Acesso negado.",
    "generic.conflict": "Conflito de dados.",
    "generic.validation_error": "Dados inválidos.",

    # Order specific
    "order.not_cancelable": "Este pedido não pode ser cancelado no status atual.",
    "order.invalid_transition": "Transição de status inválida: de '{current}' para '{target}'.",

    # Product specific
    "product.limit_reached": "Limite de produtos atingido para o seu plano.",
    "order.limit_reached": "Limite de pedidos atingido para o seu plano.",

    # Payment
    "payment.stripe_not_configured": "Integração com Stripe não configurada.",
    "payment.stripe_no_customer": "Cliente Stripe não encontrado para este tenant.",
    "payment.price_not_configured": "Preço Stripe não configurado para este plano.",

    # LGPD
    "lgpd.user_not_found": "Usuário com este e-mail não encontrado.",
    "lgpd.anon_success": "Dados pessoais foram anonimizados conforme LGPD Art. 18.",
    "lgpd.export_success": "Dados exportados conforme LGPD Art. 18.",
}


def _fmt(msg: str, **kwargs: Any) -> str:
    """Format an error message with keyword arguments."""
    return msg.format(**kwargs)


def error_response(
    code: str,
    status_code: int,
    details: dict[str, Any] | None = None,
    **fmt_kwargs: Any,
) -> HTTPException:
    """Build a standardized HTTPException with PT-BR error message.

    Args:
        code: Error code key from _ERRORS dict (e.g. "not_found.product")
        status_code: HTTP status code
        details: Optional additional details dict
        **fmt_kwargs: Format arguments for the message template

    Returns:
        HTTPException with standardized body
    """
    message = _ERRORS.get(code, _ERRORS["generic.internal_error"])
    if fmt_kwargs:
        message = _fmt(message, **fmt_kwargs)

    return HTTPException(
        status_code=status_code,
        detail={
            "error": code,
            "message": message,
            "details": details or {},
        },
    )


# ── Convenience helpers ───────────────────────────────────────────────────

def raise_not_found(entity: str, entity_id: str = "") -> HTTPException:
    """Raise a 404 with PT-BR message. Falls back to generic if entity is unknown."""
    code = f"not_found.{entity.lower()}" if entity.lower() in _ERRORS else "not_found"
    msg_code = code if code in _ERRORS else "generic.not_found"
    message = _ERRORS.get(msg_code, _ERRORS["generic.not_found"])
    return HTTPException(
        status_code=404,
        detail={
            "error": "not_found",
            "message": message,
            "details": {"entity": entity, "entity_id": entity_id} if entity_id else {},
        },
    )


def raise_forbidden(permission: str = "") -> HTTPException:
    """Raise a 403 with PT-BR message."""
    if permission:
        return error_response(
            "auth.missing_permission", 403, {"permission": permission}, permission=permission
        )
    return error_response("auth.forbidden", 403)


def raise_unauthorized() -> HTTPException:
    return error_response("auth.unauthorized", 401)


def raise_conflict(code: str, status_code: int = 409, **fmt_kwargs: Any) -> HTTPException:
    return error_response(code, status_code, **fmt_kwargs)


def raise_validation_error(code: str, status_code: int = 422, **fmt_kwargs: Any) -> HTTPException:
    return error_response(code, status_code, **fmt_kwargs)


def raise_rate_limited(code: str, retry_after: int = 60) -> HTTPException:
    exc = error_response(code, 429)
    exc.headers = {"Retry-After": str(retry_after)}
    return exc
