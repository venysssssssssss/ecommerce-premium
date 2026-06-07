"""016 — Invite tokens table for persistent member invitations

Revision ID: 016_invite_tokens
Revises: 015_oauth_and_onboarding
Create Date: 2026-06-07

Adds:
- invite_tokens table (persistent invite flow)
"""
from typing import Sequence, Union

import sqlalchemy as sa
from alembic import op
from sqlalchemy.dialects.postgresql import UUID

# revision identifiers
revision: str = "016_invite_tokens"
down_revision: Union[str, None] = "015_oauth_and_onboarding"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.create_table(
        "invite_tokens",
        sa.Column("id", UUID(as_uuid=True), primary_key=True),
        sa.Column(
            "tenant_id",
            UUID(as_uuid=True),
            sa.ForeignKey("tenants.id", ondelete="CASCADE"),
            nullable=False,
        ),
        sa.Column("email", sa.String(255), nullable=False),
        sa.Column("role", sa.String(50), nullable=False, server_default="support"),
        sa.Column("token", sa.String(255), nullable=False, unique=True),
        sa.Column(
            "invited_by",
            UUID(as_uuid=True),
            sa.ForeignKey("users.id", ondelete="CASCADE"),
            nullable=False,
        ),
        sa.Column("expires_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("accepted_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column(
            "created_at",
            sa.DateTime(timezone=True),
            server_default=sa.func.now(),
            nullable=False,
        ),
    )
    op.create_index("ix_invite_token", "invite_tokens", ["token"])
    op.create_index("ix_invite_tenant", "invite_tokens", ["tenant_id"])
    op.create_index("ix_invite_email", "invite_tokens", ["email"])


def downgrade() -> None:
    op.drop_index("ix_invite_email", table_name="invite_tokens")
    op.drop_index("ix_invite_tenant", table_name="invite_tokens")
    op.drop_index("ix_invite_token", table_name="invite_tokens")
    op.drop_table("invite_tokens")
