"""add_coverage_area_fields_to_assignments

Revision ID: ebb65a53dc11
Revises: c5e8b2a19d44
Create Date: 2026-12-15 21:57:12.374683

"""
from typing import Sequence, Union
import sqlmodel
from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = 'ebb65a53dc11'
down_revision: Union[str, Sequence[str], None] = 'c5e8b2a19d44'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    """Upgrade schema: add coverage area columns to assignments."""
    op.add_column("assignments", sa.Column("coverage_center_lat", sa.Float(), nullable=True))
    op.add_column("assignments", sa.Column("coverage_center_lng", sa.Float(), nullable=True))
    op.add_column("assignments", sa.Column("coverage_radius_meters", sa.Float(), nullable=True))


def downgrade() -> None:
    """Downgrade schema: remove coverage area columns from assignments."""
    op.drop_column("assignments", "coverage_radius_meters")
    op.drop_column("assignments", "coverage_center_lng")
    op.drop_column("assignments", "coverage_center_lat")
