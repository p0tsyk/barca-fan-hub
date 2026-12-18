"""JWT auth: is_active у пользователей и таблица refresh_tokens.

Revision ID: 0001_jwt_auth
Revises:
Create Date: 2026-12-18
"""
from alembic import context, op
import sqlalchemy as sa

revision = "0001_jwt_auth"
down_revision = None
branch_labels = None
depends_on = None


def upgrade():
    # В offline-режиме (alembic upgrade --sql) соединение mock: инспектор недоступен.
    if context.is_offline_mode():
        op.add_column("users", sa.Column(
            "is_active", sa.Boolean(), nullable=False, server_default=sa.true()))
        op.create_table(
            "refresh_tokens",
            sa.Column("id", sa.Integer(), primary_key=True),
            sa.Column("user_id", sa.Integer(),
                      sa.ForeignKey("users.id", ondelete="CASCADE"),
                      nullable=False, index=True),
            sa.Column("token_hash", sa.String(64), nullable=False, unique=True,
                      index=True),
            sa.Column("expires_at", sa.DateTime(timezone=True), nullable=False),
            sa.Column("revoked", sa.Boolean(), nullable=False,
                      server_default=sa.false()),
            sa.Column("created_at", sa.DateTime(timezone=True),
                      server_default=sa.func.now()),
        )
        return

    bind = op.get_bind()
    inspector = sa.inspect(bind)

    columns = {c["name"] for c in inspector.get_columns("users")}
    if "is_active" not in columns:
        op.add_column(
            "users",
            sa.Column("is_active", sa.Boolean(), nullable=False,
                      server_default=sa.true()),
        )

    if "refresh_tokens" not in set(inspector.get_table_names()):
        op.create_table(
            "refresh_tokens",
            sa.Column("id", sa.Integer(), primary_key=True),
            sa.Column("user_id", sa.Integer(),
                      sa.ForeignKey("users.id", ondelete="CASCADE"),
                      nullable=False, index=True),
            sa.Column("token_hash", sa.String(64), nullable=False, unique=True,
                      index=True),
            sa.Column("expires_at", sa.DateTime(timezone=True), nullable=False),
            sa.Column("revoked", sa.Boolean(), nullable=False,
                      server_default=sa.false()),
            sa.Column("created_at", sa.DateTime(timezone=True),
                      server_default=sa.func.now()),
        )


def downgrade():
    op.drop_table("refresh_tokens")
    op.drop_column("users", "is_active")
