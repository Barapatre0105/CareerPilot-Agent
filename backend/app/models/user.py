from datetime import datetime
from typing import TYPE_CHECKING

from sqlalchemy import DateTime, Integer, String, func
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.database.base import Base

if TYPE_CHECKING:
    from app.models.application import Application
    from app.models.conversation import Conversation
    from app.models.document import Document
    from app.models.job_alert import JobAlert
    from app.models.job_match import JobMatch
    from app.models.notification import Notification
    from app.models.profile_sections import (
        CareerPreference,
        PersonalDetail,
        ProfileAchievement,
        ProfileCareerBreak,
        ProfileCertification,
        ProfileEducation,
        ProfileEmployment,
        ProfileFreelance,
        ProfileInternship,
        ProfileITSkill,
        ProfileLanguage,
        ProfileMembership,
        ProfilePatent,
        ProfileProject,
        ProfilePublication,
        ProfileReference,
        ProfileSkill,
        ProfileTraining,
        ProfileVolunteer,
    )
    from app.models.resume import Resume
    from app.models.saved_job import SavedJob
    from app.models.user_profile import UserProfile


class User(Base):
    """Registered application user."""

    __tablename__ = "users"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    name: Mapped[str] = mapped_column(String(120), nullable=False)
    email: Mapped[str] = mapped_column(String(255), unique=True, index=True, nullable=False)
    hashed_password: Mapped[str] = mapped_column(String(255), nullable=False)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), nullable=False
    )

    conversations: Mapped[list["Conversation"]] = relationship(
        back_populates="user", cascade="all, delete-orphan"
    )
    documents: Mapped[list["Document"]] = relationship(
        back_populates="user", cascade="all, delete-orphan"
    )
    profile: Mapped["UserProfile | None"] = relationship(
        back_populates="user", uselist=False, cascade="all, delete-orphan"
    )
    resumes: Mapped[list["Resume"]] = relationship(
        back_populates="user", cascade="all, delete-orphan"
    )
    job_matches: Mapped[list["JobMatch"]] = relationship(
        back_populates="user", cascade="all, delete-orphan"
    )
    saved_jobs: Mapped[list["SavedJob"]] = relationship(
        back_populates="user", cascade="all, delete-orphan"
    )
    applications: Mapped[list["Application"]] = relationship(
        back_populates="user", cascade="all, delete-orphan"
    )
    job_alerts: Mapped[list["JobAlert"]] = relationship(
        back_populates="user", cascade="all, delete-orphan"
    )
    notifications: Mapped[list["Notification"]] = relationship(
        back_populates="user", cascade="all, delete-orphan"
    )

    profile_skills: Mapped[list["ProfileSkill"]] = relationship(
        back_populates="user", cascade="all, delete-orphan"
    )
    employments: Mapped[list["ProfileEmployment"]] = relationship(
        back_populates="user", cascade="all, delete-orphan"
    )
    educations: Mapped[list["ProfileEducation"]] = relationship(
        back_populates="user", cascade="all, delete-orphan"
    )
    it_skills: Mapped[list["ProfileITSkill"]] = relationship(
        back_populates="user", cascade="all, delete-orphan"
    )
    projects: Mapped[list["ProfileProject"]] = relationship(
        back_populates="user", cascade="all, delete-orphan"
    )
    certifications: Mapped[list["ProfileCertification"]] = relationship(
        back_populates="user", cascade="all, delete-orphan"
    )
    achievements: Mapped[list["ProfileAchievement"]] = relationship(
        back_populates="user", cascade="all, delete-orphan"
    )
    publications: Mapped[list["ProfilePublication"]] = relationship(
        back_populates="user", cascade="all, delete-orphan"
    )
    patents: Mapped[list["ProfilePatent"]] = relationship(
        back_populates="user", cascade="all, delete-orphan"
    )
    trainings: Mapped[list["ProfileTraining"]] = relationship(
        back_populates="user", cascade="all, delete-orphan"
    )
    career_preference: Mapped["CareerPreference | None"] = relationship(
        back_populates="user", uselist=False, cascade="all, delete-orphan"
    )
    personal_detail: Mapped["PersonalDetail | None"] = relationship(
        back_populates="user", uselist=False, cascade="all, delete-orphan"
    )
    languages: Mapped[list["ProfileLanguage"]] = relationship(
        back_populates="user", cascade="all, delete-orphan"
    )
    internships: Mapped[list["ProfileInternship"]] = relationship(
        back_populates="user", cascade="all, delete-orphan"
    )
    freelance_experiences: Mapped[list["ProfileFreelance"]] = relationship(
        back_populates="user", cascade="all, delete-orphan"
    )
    volunteer_experiences: Mapped[list["ProfileVolunteer"]] = relationship(
        back_populates="user", cascade="all, delete-orphan"
    )
    memberships: Mapped[list["ProfileMembership"]] = relationship(
        back_populates="user", cascade="all, delete-orphan"
    )
    references: Mapped[list["ProfileReference"]] = relationship(
        back_populates="user", cascade="all, delete-orphan"
    )
    career_breaks: Mapped[list["ProfileCareerBreak"]] = relationship(
        back_populates="user", cascade="all, delete-orphan"
    )
