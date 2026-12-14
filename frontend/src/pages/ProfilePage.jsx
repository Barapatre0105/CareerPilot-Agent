import { useCallback, useEffect, useState } from "react";
import {
  AlignLeft,
  Award,
  Briefcase,
  Code2,
  Compass,
  FileText,
  FolderGit2,
  GraduationCap,
  Layers,
  LayoutDashboard,
  Trophy,
  Type,
  User,
} from "lucide-react";
import Loader from "../components/Loader.jsx";
import {
  AccomplishmentsSectionCard,
  CareerPreferencesCard,
  PersonalDetailsCard,
} from "../components/profile/AccomplishmentsPreferencesCards.jsx";
import AdditionalSectionsCard from "../components/profile/AdditionalSectionsCard.jsx";
import {
  KeySkillsCard,
  ProfileSummaryCard,
  ResumeHeadlineCard,
} from "../components/profile/CoreProfileCards.jsx";
import {
  EducationSectionCard,
  EmploymentSectionCard,
  ITSkillsSectionCard,
  ProjectsSectionCard,
} from "../components/profile/ExperienceEducationCards.jsx";
import ProfileAvatar from "../components/profile/ProfileAvatar.jsx";
import ProfileOverviewCard from "../components/profile/ProfileOverviewCard.jsx";
import ProfilePhotoModal from "../components/profile/ProfilePhotoModal.jsx";
import {
  ConfirmDialog,
  ProfilePreviewModal,
  ToastBanner,
} from "../components/profile/ProfileUI.jsx";
import ResumeSectionCard from "../components/profile/ResumeSectionCard.jsx";
import * as profileService from "../services/profileService.js";

const SIDEBAR_ITEMS = [
  { id: "overview", label: "Profile Overview", icon: LayoutDashboard },
  { id: "resume", label: "Resume", icon: FileText },
  { id: "headline", label: "Resume Headline", icon: Type },
  { id: "skills", label: "Key Skills", icon: Award },
  { id: "employment", label: "Employment", icon: Briefcase },
  { id: "education", label: "Education", icon: GraduationCap },
  { id: "it_skills", label: "IT Skills", icon: Code2 },
  { id: "projects", label: "Projects", icon: FolderGit2 },
  { id: "summary", label: "Profile Summary", icon: AlignLeft },
  { id: "accomplishments", label: "Accomplishments", icon: Trophy },
  { id: "career_preferences", label: "Career Preferences", icon: Compass },
  { id: "personal_details", label: "Personal Details", icon: User },
  { id: "additional", label: "Additional Sections", icon: Layers },
];

export default function ProfilePage() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [activeNav, setActiveNav] = useState("overview");
  const [visibilityBusy, setVisibilityBusy] = useState(false);
  const [previewOpen, setPreviewOpen] = useState(false);
  const [photoModalOpen, setPhotoModalOpen] = useState(false);
  const [removePhotoOpen, setRemovePhotoOpen] = useState(false);
  const [removingPhoto, setRemovingPhoto] = useState(false);
  const [photoBlobUrl, setPhotoBlobUrl] = useState(null);
  const [additionalTab, setAdditionalTab] = useState("languages");
  const [toast, setToast] = useState(null);

  const notify = useCallback((type, message) => {
    setToast({ type, message });
  }, []);

  useEffect(() => {
    if (!toast) return undefined;
    const timer = setTimeout(() => setToast(null), 4000);
    return () => clearTimeout(timer);
  }, [toast]);

  const loadProfile = useCallback(async (showLoader = false) => {
    if (showLoader) setLoading(true);
    setError("");
    try {
      const res = await profileService.getMyProfile();
      setData(res);
    } catch (err) {
      setError(err.response?.data?.detail || "Failed to load profile.");
    } finally {
      if (showLoader) setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadProfile(true);
  }, [loadProfile]);

  const photoMarker = data?.profile?.profile_photo_url || null;
  useEffect(() => {
    let active = true;
    let createdUrl = null;

    if (!photoMarker) {
      setPhotoBlobUrl(null);
      return undefined;
    }

    profileService
      .fetchProfilePhotoBlobUrl()
      .then((url) => {
        if (!active) {
          window.URL.revokeObjectURL(url);
          return;
        }
        createdUrl = url;
        setPhotoBlobUrl(url);
      })
      .catch(() => {
        if (active) setPhotoBlobUrl(null);
      });

    return () => {
      active = false;
      if (createdUrl) {
        window.URL.revokeObjectURL(createdUrl);
      }
    };
  }, [photoMarker]);

  const handleRemovePhoto = async () => {
    setRemovingPhoto(true);
    try {
      await profileService.deleteProfilePhoto();
      setRemovePhotoOpen(false);
      notify("success", "Profile photo removed.");
      await loadProfile(false);
    } catch (err) {
      notify(
        "error",
        err.response?.data?.detail || "Failed to remove profile photo."
      );
    } finally {
      setRemovingPhoto(false);
    }
  };

  const jumpToSection = (sectionId) => {
    setActiveNav(sectionId);
    const el = document.getElementById(sectionId);
    if (el) {
      el.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  };

  const handleToggleVisibility = async (nextVisibility) => {
    setVisibilityBusy(true);
    try {
      await profileService.updateMyProfile({ visibility: nextVisibility });
      notify(
        "success",
        `Profile visibility set to ${
          nextVisibility === "public" ? "Public" : "Private"
        }.`
      );
      await loadProfile(false);
    } catch (err) {
      notify(
        "error",
        err.response?.data?.detail || "Failed to update profile visibility."
      );
    } finally {
      setVisibilityBusy(false);
    }
  };

  const handleDownloadResume = async (resume) => {
    try {
      await profileService.downloadProfileResume(resume.id, resume.filename);
    } catch (err) {
      notify("error", err.response?.data?.detail || "Failed to download resume.");
    }
  };

  if (loading) {
    return (
      <div className="max-w-7xl mx-auto px-4 py-12">
        <Loader label="Loading your career profile..." />
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-10">
        <div className="rounded-2xl bg-rose-50 border border-rose-200 p-6 text-center space-y-3">
          <p className="text-sm font-semibold text-rose-700">
            {error || "Unable to load profile."}
          </p>
          <button
            type="button"
            onClick={() => loadProfile(true)}
            className="px-4 py-2 rounded-lg bg-blue-600 text-white text-xs font-semibold hover:bg-blue-700"
          >
            Retry
          </button>
        </div>
      </div>
    );
  }

  const completionMap = new Map(
    (data.completion?.sections || []).map((s) => [s.key, s.completed])
  );

  return (
    <div className="min-h-[calc(100vh-4rem)] bg-slate-50/70">
      <div className="max-w-7xl mx-auto px-4 py-6 lg:py-8">
        {/* Mobile Quick Section Strip */}
        <div className="lg:hidden mb-4 flex gap-2 overflow-x-auto pb-2">
          {SIDEBAR_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive = activeNav === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => jumpToSection(item.id)}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap border transition-colors ${
                  isActive
                    ? "bg-blue-600 text-white border-blue-600"
                    : "bg-white text-slate-700 border-slate-200"
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left Sticky Sidebar */}
          <aside className="hidden lg:block lg:col-span-3 sticky top-20 bg-white border border-slate-200/80 rounded-2xl p-3 shadow-[0_2px_12px_rgba(15,23,42,0.04)]">
            <div className="px-3 py-2.5 mb-1 border-b border-slate-100 flex items-center gap-2.5">
              <ProfileAvatar
                photoUrl={photoBlobUrl}
                name={data.personal_details?.full_name || data.account_name}
                size="sm"
                onClick={() => setPhotoModalOpen(true)}
              />
              <div className="min-w-0">
                <p className="text-xs font-bold uppercase tracking-wider text-blue-600">
                  My Profile
                </p>
                <p className="text-xs text-slate-500 mt-0.5 truncate">
                  {data.completion?.percentage ?? 0}% completed
                </p>
              </div>
            </div>
            <nav className="space-y-0.5 mt-1">
              {SIDEBAR_ITEMS.map((item) => {
                const Icon = item.icon;
                const isActive = activeNav === item.id;
                const isDone = completionMap.get(item.id);
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => jumpToSection(item.id)}
                    className={`w-full flex items-center justify-between gap-2 px-3 py-2 rounded-xl text-xs font-semibold transition-colors text-left ${
                      isActive
                        ? "bg-blue-50 text-blue-700"
                        : "text-slate-600 hover:bg-slate-50 hover:text-slate-900"
                    }`}
                  >
                    <span className="flex items-center gap-2.5 min-w-0">
                      <Icon
                        className={`h-4 w-4 shrink-0 ${
                          isActive ? "text-blue-600" : "text-slate-400"
                        }`}
                      />
                      <span className="truncate">{item.label}</span>
                    </span>
                    {isDone !== undefined && (
                      <span
                        className={`h-2 w-2 rounded-full shrink-0 ${
                          isDone ? "bg-emerald-500" : "bg-slate-300"
                        }`}
                        title={isDone ? "Completed" : "Pending"}
                      />
                    )}
                  </button>
                );
              })}
            </nav>
          </aside>

          {/* Main Content Cards */}
          <div className="lg:col-span-9 space-y-5">
            <ProfileOverviewCard
              data={data}
              photoUrl={photoBlobUrl}
              onOpenPhotoModal={() => setPhotoModalOpen(true)}
              onRequestRemovePhoto={() => setRemovePhotoOpen(true)}
              onToggleVisibility={handleToggleVisibility}
              visibilityBusy={visibilityBusy}
              onOpenPreview={() => setPreviewOpen(true)}
              onDownloadResume={handleDownloadResume}
              onJumpToSection={jumpToSection}
            />

            <ResumeSectionCard
              activeResume={data.active_resume}
              onChanged={() => loadProfile(false)}
              notify={notify}
            />

            <ResumeHeadlineCard
              headline={data.profile?.headline}
              onSaved={() => loadProfile(false)}
              notify={notify}
            />

            <KeySkillsCard
              skills={data.skills}
              onChanged={() => loadProfile(false)}
              notify={notify}
            />

            <EmploymentSectionCard
              employmentStatus={data.profile?.employment_status}
              employments={data.employments}
              onChanged={() => loadProfile(false)}
              notify={notify}
            />

            <EducationSectionCard
              educations={data.educations}
              onChanged={() => loadProfile(false)}
              notify={notify}
            />

            <ITSkillsSectionCard
              itSkills={data.it_skills}
              onChanged={() => loadProfile(false)}
              notify={notify}
            />

            <ProjectsSectionCard
              projects={data.projects}
              onChanged={() => loadProfile(false)}
              notify={notify}
            />

            <ProfileSummaryCard
              profileSummary={data.profile?.profile_summary}
              onSaved={() => loadProfile(false)}
              notify={notify}
            />

            <AccomplishmentsSectionCard
              accomplishments={data.accomplishments}
              onChanged={() => loadProfile(false)}
              notify={notify}
            />

            <CareerPreferencesCard
              preferences={data.career_preferences}
              onChanged={() => loadProfile(false)}
              notify={notify}
            />

            <PersonalDetailsCard
              details={data.personal_details}
              languages={data.languages}
              onChanged={() => loadProfile(false)}
              notify={notify}
              onJumpToLanguages={() => {
                setAdditionalTab("languages");
                jumpToSection("additional");
              }}
            />

            <AdditionalSectionsCard
              data={data}
              activeTab={additionalTab}
              onSelectTab={setAdditionalTab}
              onChanged={() => loadProfile(false)}
              notify={notify}
            />
          </div>
        </div>
      </div>

      <ProfilePreviewModal
        open={previewOpen}
        onClose={() => setPreviewOpen(false)}
        data={data}
        photoUrl={photoBlobUrl}
      />

      <ProfilePhotoModal
        open={photoModalOpen}
        hasExistingPhoto={Boolean(photoBlobUrl)}
        onClose={() => setPhotoModalOpen(false)}
        onUploaded={() => loadProfile(false)}
        notify={notify}
      />

      <ConfirmDialog
        open={removePhotoOpen}
        title="Remove Profile Photo"
        message="Are you sure you want to remove your profile photo? Your profile will revert to the default avatar."
        confirmLabel="Remove Photo"
        busy={removingPhoto}
        onConfirm={handleRemovePhoto}
        onCancel={() => setRemovePhotoOpen(false)}
      />

      <ToastBanner toast={toast} onClose={() => setToast(null)} />
    </div>
  );
}
