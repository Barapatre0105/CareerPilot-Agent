"""enhance career preferences fields

Revision ID: 942ae38491a6
Revises: 6da28bcb8134
Create Date: 2026-12-14 19:03:26.521407

"""
import json
import re
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = '942ae38491a6'
down_revision: Union[str, Sequence[str], None] = '6da28bcb8134'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None

_SHIFT_MAP = {
    "Day": "Day Shift",
    "Night": "Night Shift",
    "Flexible": "Flexible Shift",
}

_JOB_TYPES = {"Full-time", "Part-time", "Internship", "Contract", "Freelance", "Temporary"}
_EMPLOYMENT_TYPES = {"Permanent", "Contractual", "Temporary", "Internship", "Freelance / Self-employed"}


def _parse_salary_range(raw: str | None) -> tuple[float | None, float | None]:
    if not raw:
        return None, None
    nums = [float(m) for m in re.findall(r"\d+(?:\.\d+)?", raw)]
    if not nums:
        return None, None
    if len(nums) == 1:
        return nums[0], nums[0]
    low, high = nums[0], nums[1]
    return (low, high) if low <= high else (high, low)


def upgrade() -> None:
    """Upgrade schema and backfill existing career preference data."""
    with op.batch_alter_table('career_preferences', schema=None) as batch_op:
        batch_op.add_column(sa.Column('current_industry', sa.String(length=255), nullable=True))
        batch_op.add_column(sa.Column('department', sa.String(length=255), nullable=True))
        batch_op.add_column(sa.Column('role_category', sa.String(length=255), nullable=True))
        batch_op.add_column(sa.Column('job_role', sa.String(length=255), nullable=True))
        batch_op.add_column(sa.Column('desired_job_type', sa.String(length=100), nullable=True))
        batch_op.add_column(sa.Column('desired_employment_type', sa.String(length=100), nullable=True))
        batch_op.add_column(
            sa.Column(
                'preferred_job_roles',
                sa.JSON(),
                nullable=False,
                server_default=sa.text("'[]'"),
            )
        )
        batch_op.add_column(
            sa.Column(
                'preferred_work_locations',
                sa.JSON(),
                nullable=False,
                server_default=sa.text("'[]'"),
            )
        )
        batch_op.add_column(sa.Column('preferred_salary_min', sa.Float(), nullable=True))
        batch_op.add_column(sa.Column('preferred_salary_max', sa.Float(), nullable=True))

    conn = op.get_bind()
    rows = conn.execute(
        sa.text(
            "SELECT id, desired_job_role, preferred_industry, preferred_employment_type, "
            "preferred_work_location, expected_ctc, preferred_shift FROM career_preferences"
        )
    ).mappings().all()

    for row in rows:
        roles = [row["desired_job_role"].strip()] if row["desired_job_role"] and row["desired_job_role"].strip() else []
        locations = (
            [loc.strip() for loc in row["preferred_work_location"].split(",") if loc.strip()][:10]
            if row["preferred_work_location"]
            else []
        )
        emp_val = row["preferred_employment_type"].strip() if row["preferred_employment_type"] else None
        desired_job_type = emp_val if emp_val in _JOB_TYPES else None
        desired_employment_type = emp_val if emp_val in _EMPLOYMENT_TYPES else None
        sal_min, sal_max = _parse_salary_range(row["expected_ctc"])
        shift = _SHIFT_MAP.get(row["preferred_shift"], row["preferred_shift"])

        conn.execute(
            sa.text(
                "UPDATE career_preferences SET "
                "current_industry = :current_industry, "
                "job_role = :job_role, "
                "desired_job_type = :desired_job_type, "
                "desired_employment_type = :desired_employment_type, "
                "preferred_job_roles = :preferred_job_roles, "
                "preferred_work_locations = :preferred_work_locations, "
                "preferred_salary_min = :preferred_salary_min, "
                "preferred_salary_max = :preferred_salary_max, "
                "preferred_shift = :preferred_shift "
                "WHERE id = :id"
            ),
            {
                "id": row["id"],
                "current_industry": row["preferred_industry"].strip() if row["preferred_industry"] else None,
                "job_role": row["desired_job_role"].strip() if row["desired_job_role"] else None,
                "desired_job_type": desired_job_type,
                "desired_employment_type": desired_employment_type,
                "preferred_job_roles": json.dumps(roles[:3]),
                "preferred_work_locations": json.dumps(locations[:10]),
                "preferred_salary_min": sal_min,
                "preferred_salary_max": sal_max,
                "preferred_shift": shift,
            },
        )


def downgrade() -> None:
    """Downgrade schema."""
    # ### commands auto generated by Alembic - please adjust! ###
    with op.batch_alter_table('career_preferences', schema=None) as batch_op:
        batch_op.drop_column('preferred_salary_max')
        batch_op.drop_column('preferred_salary_min')
        batch_op.drop_column('preferred_work_locations')
        batch_op.drop_column('preferred_job_roles')
        batch_op.drop_column('desired_employment_type')
        batch_op.drop_column('desired_job_type')
        batch_op.drop_column('job_role')
        batch_op.drop_column('role_category')
        batch_op.drop_column('department')
        batch_op.drop_column('current_industry')

    # ### end Alembic commands ###
