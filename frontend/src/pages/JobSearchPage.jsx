import { useState } from "react";
import JobCard from "../components/JobCard.jsx";
import JobFilters from "../components/JobFilters.jsx";
import Loader from "../components/Loader.jsx";
import * as jobService from "../services/jobService.js";

const TRENDING_KEYWORDS = [
  "Data Analyst",
  "Python Developer",
  "Backend Engineer",
  "React Developer",
];

const ROLE_CATEGORIES = [
  { title: "Data & Analytics", role: "Data Analyst", subtitle: "SQL, Python, BI" },
  { title: "Software Dev", role: "Software Engineer", subtitle: "Full-Stack & Core" },
  { title: "Python & APIs", role: "Python Developer", subtitle: "FastAPI, Django" },
  { title: "Frontend & UI", role: "Frontend Developer", subtitle: "React, TypeScript" },
  { title: "AI & ML", role: "Machine Learning Engineer", subtitle: "LLMs, NLP, PyTorch" },
  { title: "Cloud & DevOps", role: "DevOps Engineer", subtitle: "Docker, AWS, CI/CD" },
  { title: "Product & Business", role: "Business Analyst", subtitle: "Strategy & Ops" },
  { title: "QA & Testing", role: "QA Engineer", subtitle: "Automation & API" },
];

export default function JobSearchPage() {
  const [jobs, setJobs] = useState([]);
  const [loading, setLoading] = useState(false);
  const [savingId, setSavingId] = useState(null);
  const [error, setError] = useState("");
  const [infoMessage, setInfoMessage] = useState("");
  const [hasSearched, setHasSearched] = useState(false);
  const [cached, setCached] = useState(false);
  const [quickFilters, setQuickFilters] = useState({});

  const handleSearch = async (filters) => {
    setLoading(true);
    setError("");
    setInfoMessage("");
    setHasSearched(true);

    try {
      const data = await jobService.searchJobs(filters);
      const list = Array.isArray(data?.jobs) ? data.jobs : [];
      setJobs(list);
      setCached(Boolean(data?.cached));
      if (data?.message) {
        setInfoMessage(data.message);
      } else if (list.length === 0) {
        setInfoMessage("No jobs matched your search. Try another role or location.");
      }
    } catch (err) {
      setJobs([]);
      setError(
        err.response?.data?.detail || "Failed to search jobs. Please try again."
      );
    } finally {
      setLoading(false);
    }
  };

  const handleQuickRole = (roleName) => {
    const nextFilters = { role: roleName, location: null, remote: false, experience: null };
    setQuickFilters({ role: roleName, location: "", remote: false, experience: "" });
    handleSearch(nextFilters);
  };

  const handleSave = async (job) => {
    if (!job?.id) return;
    setSavingId(job.id);
    setError("");
    try {
      await jobService.saveJob(job.id);
      setJobs((prev) =>
        prev.map((item) => (item.id === job.id ? { ...item, is_saved: true } : item))
      );
    } catch (err) {
      if (err.response?.status === 409) {
        setJobs((prev) =>
          prev.map((item) => (item.id === job.id ? { ...item, is_saved: true } : item))
        );
      } else {
        setError(err.response?.data?.detail || "Could not save this job.");
      }
    } finally {
      setSavingId(null);
    }
  };

  return (
    <div className="bg-white min-h-[calc(100vh-4rem)]">
      {/* Curved Navy Hero Section */}
      <section className="relative bg-gradient-to-br from-[#0b132b] via-[#131d3b] to-[#1e293b] text-white pt-12 pb-24 px-4 overflow-hidden">
        <div className="max-w-5xl mx-auto text-center space-y-4 relative z-10">
          <p className="text-xs sm:text-sm font-medium text-rose-400 tracking-wide">
            Find Jobs, Employment & Career Opportunities
          </p>
          <h1 className="text-3xl sm:text-5xl font-extrabold tracking-tight leading-tight">
            Drop Resume & Get
            <br />
            Your Desire Job!
          </h1>

          <div className="pt-4">
            <JobFilters
              onSearch={handleSearch}
              loading={loading}
              initialValues={quickFilters}
              variant="hero"
            />
          </div>

          <div className="pt-2 flex flex-wrap items-center justify-center gap-2 text-xs text-slate-300">
            <span className="font-medium text-slate-400">Trending Keywords:</span>
            {TRENDING_KEYWORDS.map((kw) => (
              <button
                key={kw}
                type="button"
                onClick={() => handleQuickRole(kw)}
                className="px-2.5 py-1 rounded-full bg-white/10 hover:bg-rose-600 text-slate-200 hover:text-white transition-colors"
              >
                {kw}
              </button>
            ))}
          </div>
        </div>

        <svg
          className="absolute bottom-0 left-0 w-full h-12 sm:h-16 text-white"
          viewBox="0 0 1440 80"
          preserveAspectRatio="none"
        >
          <path
            fill="currentColor"
            d="M0,20 C420,90 1020,90 1440,20 L1440,80 L0,80 Z"
          />
        </svg>
      </section>

      <div className="max-w-6xl mx-auto px-4 py-10 space-y-12">
        {error && (
          <div className="rounded-xl bg-rose-50 border border-rose-200 px-4 py-3 text-sm text-rose-700">
            {error}
          </div>
        )}

        {!hasSearched && (
          <section className="space-y-6">
            <div className="text-center max-w-xl mx-auto space-y-1.5">
              <h2 className="text-2xl font-bold text-slate-900">
                Choose Your Category
              </h2>
              <p className="text-sm text-slate-500">
                Explore live opportunities ranked transparently against your active resume skills.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
              {ROLE_CATEGORIES.map((cat) => (
                <button
                  key={cat.title}
                  type="button"
                  onClick={() => handleQuickRole(cat.role)}
                  className="group bg-white border border-slate-100 rounded-2xl p-6 shadow-[0_6px_24px_rgba(15,23,42,0.06)] hover:shadow-[0_12px_30px_rgba(244,63,94,0.14)] hover:border-rose-200 transition-all text-center space-y-2.5"
                >
                  <div className="mx-auto h-12 w-12 rounded-xl bg-rose-50 text-rose-500 group-hover:bg-rose-600 group-hover:text-white flex items-center justify-center transition-colors">
                    <svg
                      xmlns="http://www.w3.org/2000/svg"
                      className="h-6 w-6"
                      fill="none"
                      viewBox="0 0 24 24"
                      stroke="currentColor"
                      strokeWidth={1.8}
                    >
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        d="M21 13.255A23.931 23.931 0 0112 15c-3.183 0-6.22-.62-9-1.745M16 6V4a2 2 0 00-2-2h-4a2 2 0 00-2 2v2m4 6h.01M5 20h14a2 2 0 002-2V8a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z"
                      />
                    </svg>
                  </div>
                  <h3 className="text-sm font-bold text-slate-900 group-hover:text-rose-600 transition-colors">
                    {cat.title}
                  </h3>
                  <p className="text-xs text-slate-500">{cat.subtitle}</p>
                </button>
              ))}
            </div>
          </section>
        )}

        {loading ? (
          <Loader label="Searching live jobs and calculating match scores..." />
        ) : (
          <>
            {infoMessage && (
              <div className="rounded-xl bg-amber-50 border border-amber-200 px-4 py-3 text-sm text-amber-800">
                {infoMessage}
              </div>
            )}

            {jobs.length > 0 && (
              <section className="space-y-6">
                <div className="text-center max-w-xl mx-auto space-y-1">
                  <h2 className="text-2xl font-bold text-slate-900">
                    Jobs You May Be Interested In
                  </h2>
                  <p className="text-xs text-slate-500">
                    Showing {jobs.length} result{jobs.length === 1 ? "" : "s"}
                    {cached ? " · Loaded from recent search cache" : ""}
                  </p>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                  {jobs.map((job) => (
                    <JobCard
                      key={job.id || `${job.source}-${job.external_id}`}
                      job={job}
                      onSave={handleSave}
                      saving={savingId === job.id}
                    />
                  ))}
                </div>
              </section>
            )}

            {hasSearched && jobs.length === 0 && !infoMessage && !error && (
              <p className="text-sm text-slate-500 text-center py-8">
                No jobs found.
              </p>
            )}
          </>
        )}
      </div>
    </div>
  );
}
