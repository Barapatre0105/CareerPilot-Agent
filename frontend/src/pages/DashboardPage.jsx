import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import Loader from "../components/Loader.jsx";
import SummaryCard from "../components/SummaryCard.jsx";
import { APPLICATION_STATUSES } from "../components/ApplicationBoard.jsx";
import * as applicationService from "../services/applicationService.js";
import * as jobService from "../services/jobService.js";
import * as notificationService from "../services/notificationService.js";
import * as resumeService from "../services/resumeService.js";

export default function DashboardPage() {
  const [loading, setLoading] = useState(true);
  const [stats, setStats] = useState({
    activeResume: null,
    recentJobsCount: 0,
    savedCount: 0,
    unreadNotifications: 0,
    byStatus: {
      saved: 0,
      applied: 0,
      interview: 0,
      offer: 0,
      rejected: 0,
    },
  });

  useEffect(() => {
    let active = true;

    async function loadDashboard() {
      setLoading(true);
      const [resumesRes, jobsRes, savedRes, appsRes, notifsRes] =
        await Promise.allSettled([
          resumeService.listResumes(),
          jobService.listJobs(1, 20),
          jobService.getSavedJobs(),
          applicationService.listApplications(),
          notificationService.getNotifications(),
        ]);

      if (!active) return;

      const resumes =
        resumesRes.status === "fulfilled" && Array.isArray(resumesRes.value)
          ? resumesRes.value
          : [];
      const activeResume = resumes.find((r) => r.is_active) || resumes[0] || null;

      const recentJobs =
        jobsRes.status === "fulfilled" && Array.isArray(jobsRes.value)
          ? jobsRes.value
          : [];
      const savedJobs =
        savedRes.status === "fulfilled" && Array.isArray(savedRes.value)
          ? savedRes.value
          : [];
      const apps =
        appsRes.status === "fulfilled" && Array.isArray(appsRes.value)
          ? appsRes.value
          : [];
      const notifs =
        notifsRes.status === "fulfilled" && Array.isArray(notifsRes.value)
          ? notifsRes.value
          : [];

      const byStatus = {
        saved: 0,
        applied: 0,
        interview: 0,
        offer: 0,
        rejected: 0,
      };
      for (const app of apps) {
        if (app.status in byStatus) {
          byStatus[app.status] += 1;
        }
      }

      setStats({
        activeResume,
        recentJobsCount: recentJobs.length,
        savedCount: savedJobs.length,
        unreadNotifications: notifs.filter((n) => !n.is_read).length,
        byStatus,
      });
      setLoading(false);
    }

    loadDashboard();
    return () => {
      active = false;
    };
  }, []);

  if (loading) {
    return (
      <div className="max-w-6xl mx-auto px-4 py-12">
        <Loader label="Loading dashboard..." />
      </div>
    );
  }

  return (
    <div className="bg-white min-h-[calc(100vh-4rem)]">
      {/* Curved Navy Hero */}
      <section className="relative bg-gradient-to-br from-[#0b132b] via-[#131d3b] to-[#1e293b] text-white pt-10 pb-20 px-4 overflow-hidden">
        <div className="max-w-6xl mx-auto flex flex-col md:flex-row md:items-center md:justify-between gap-6 relative z-10">
          <div className="space-y-2 max-w-2xl">
            <p className="text-xs font-semibold uppercase tracking-widest text-rose-400">
              CareerPilot Command Center
            </p>
            <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight">
              Drop Resume & Track Your Desire Job
            </h1>
            <p className="text-sm text-slate-300">
              Overview of your active resume, job matches, saved listings, and application pipeline.
            </p>
          </div>

          <div className="flex flex-wrap gap-3 shrink-0">
            <Link
              to="/jobs"
              className="px-5 py-2.5 rounded-lg bg-rose-600 text-white text-sm font-semibold hover:bg-rose-500 shadow-md transition-colors"
            >
              Find A Job
            </Link>
            <Link
              to="/resume"
              className="px-5 py-2.5 rounded-lg bg-white/10 border border-white/20 text-white text-sm font-semibold hover:bg-white/20 transition-colors"
            >
              Upload Resume
            </Link>
            <Link
              to="/chat"
              className="px-5 py-2.5 rounded-lg bg-white text-slate-900 text-sm font-semibold hover:bg-slate-100 transition-colors"
            >
              Ask CareerPilot AI
            </Link>
          </div>
        </div>

        <svg
          className="absolute bottom-0 left-0 w-full h-10 sm:h-14 text-white"
          viewBox="0 0 1440 80"
          preserveAspectRatio="none"
        >
          <path
            fill="currentColor"
            d="M0,20 C420,90 1020,90 1440,20 L1440,80 L0,80 Z"
          />
        </svg>
      </section>

      <div className="max-w-6xl mx-auto px-4 py-10 space-y-10">
        <section className="space-y-5">
          <div className="text-center max-w-xl mx-auto space-y-1">
            <h2 className="text-2xl font-bold text-slate-900">
              Your Career Overview
            </h2>
            <p className="text-sm text-slate-500">
              Quick snapshot across your resumes, alerts, bookmarks, and applications.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            <SummaryCard
              title="Active Resume"
              value={stats.activeResume ? `${stats.activeResume.skills?.length || 0} skills` : "None"}
              subtitle={stats.activeResume?.filename || "Upload a resume to enable matching"}
              to="/resume"
              accent="rose"
            />
            <SummaryCard
              title="Recent Jobs / Matches"
              value={stats.recentJobsCount}
              subtitle={`${stats.unreadNotifications} unread alert notification(s)`}
              to="/notifications"
              accent="indigo"
            />
            <SummaryCard
              title="Saved Jobs"
              value={stats.savedCount}
              subtitle="Bookmarked listings"
              to="/saved"
              accent="amber"
            />
            <SummaryCard
              title="Tracked Applications"
              value={Object.values(stats.byStatus).reduce((a, b) => a + b, 0)}
              subtitle="View pipeline board"
              to="/tracker"
              accent="green"
            />
          </div>
        </section>

        <section className="bg-white border border-slate-100 rounded-2xl p-6 shadow-[0_6px_24px_rgba(15,23,42,0.05)] space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-lg font-bold text-slate-900">
                Applications by Status
              </h2>
              <p className="text-xs text-slate-500">
                Live breakdown of your application pipeline
              </p>
            </div>
            <Link
              to="/tracker"
              className="px-3.5 py-1.5 rounded-full bg-rose-50 text-rose-600 text-xs font-semibold hover:bg-rose-600 hover:text-white transition-colors"
            >
              Open Tracker
            </Link>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
            {APPLICATION_STATUSES.map((statusKey) => (
              <div
                key={statusKey}
                className="rounded-xl bg-[#fff5f5] border border-rose-100 p-4 text-center"
              >
                <p className="text-[11px] font-semibold uppercase tracking-wider text-rose-600">
                  {statusKey}
                </p>
                <p className="mt-1 text-2xl font-extrabold text-slate-900">
                  {stats.byStatus[statusKey]}
                </p>
              </div>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}
