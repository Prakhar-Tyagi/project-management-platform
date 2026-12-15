"""rename_task_status_done_to_completed

Revision ID: 51652d4dc169
Revises: f5744c3e6578
Create Date: 2026-12-15 23:52:00.000000

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = "51652d4dc169"
down_revision: Union[str, Sequence[str], None] = "f5744c3e6578"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    """Replace 'Done' task status with 'Completed'."""
    with op.batch_alter_table("tasks", schema=None) as batch_op:
        batch_op.alter_column(
            "status",
            existing_type=sa.Enum(
                "Todo", "In Progress", "Done", name="taskstatus", native_enum=False
            ),
            type_=sa.Enum(
                "Todo",
                "In Progress",
                "Done",
                "Completed",
                name="taskstatus",
                native_enum=False,
            ),
            existing_nullable=False,
        )

    op.execute("UPDATE tasks SET status = 'Completed' WHERE status = 'Done'")

    with op.batch_alter_table("tasks", schema=None) as batch_op:
        batch_op.alter_column(
            "status",
            existing_type=sa.Enum(
                "Todo",
                "In Progress",
                "Done",
                "Completed",
                name="taskstatus",
                native_enum=False,
            ),
            type_=sa.Enum(
                "Todo",
                "In Progress",
                "Completed",
                name="taskstatus",
                native_enum=False,
            ),
            existing_nullable=False,
        )


def downgrade() -> None:
    """Revert 'Completed' task status back to 'Done'."""
    with op.batch_alter_table("tasks", schema=None) as batch_op:
        batch_op.alter_column(
            "status",
            existing_type=sa.Enum(
                "Todo",
                "In Progress",
                "Completed",
                name="taskstatus",
                native_enum=False,
            ),
            type_=sa.Enum(
                "Todo",
                "In Progress",
                "Done",
                "Completed",
                name="taskstatus",
                native_enum=False,
            ),
            existing_nullable=False,
        )

    op.execute("UPDATE tasks SET status = 'Done' WHERE status = 'Completed'")

    with op.batch_alter_table("tasks", schema=None) as batch_op:
        batch_op.alter_column(
            "status",
            existing_type=sa.Enum(
                "Todo",
                "In Progress",
                "Done",
                "Completed",
                name="taskstatus",
                native_enum=False,
            ),
            type_=sa.Enum(
                "Todo", "In Progress", "Done", name="taskstatus", native_enum=False
            ),
            existing_nullable=False,
        )
