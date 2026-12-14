from sqlalchemy.orm import DeclarativeBase


class Base(DeclarativeBase):
    """Base class for all SQLAlchemy ORM models."""


# Import all model modules after Base is defined so Alembic discovers every table.
import app.models.agent_task  # noqa: E402, F401
import app.models.conversation  # noqa: E402, F401
import app.models.document  # noqa: E402, F401
import app.models.message  # noqa: E402, F401
import app.models.tool_log  # noqa: E402, F401
import app.models.user  # noqa: E402, F401
import app.models.user_profile  # noqa: E402, F401
import app.models.resume  # noqa: E402, F401
import app.models.job  # noqa: E402, F401
import app.models.job_match  # noqa: E402, F401
import app.models.saved_job  # noqa: E402, F401
import app.models.application  # noqa: E402, F401
import app.models.job_alert  # noqa: E402, F401
import app.models.notification  # noqa: E402, F401
import app.models.profile_sections  # noqa: E402, F401
