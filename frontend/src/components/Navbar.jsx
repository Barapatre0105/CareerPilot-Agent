import { Link, NavLink, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext.jsx";
import NotificationBell from "./NotificationBell.jsx";

const NAV_LINKS = [
  { to: "/dashboard", label: "Dashboard" },
  { to: "/jobs", label: "Jobs" },
  { to: "/resume", label: "Resume" },
  { to: "/chat", label: "AI Chat" },
  { to: "/saved", label: "Saved" },
  { to: "/tracker", label: "Tracker" },
  { to: "/alerts", label: "Alerts" },
  { to: "/profile", label: "Profile" },
];

export default function Navbar() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const handleLogout = () => {
    logout();
    navigate("/login");
  };

  return (
    <header className="sticky top-0 z-40 bg-[#0b132b] border-b border-white/10 shadow-md">
      <div className="max-w-7xl mx-auto px-4 h-16 flex items-center justify-between gap-4">
        <div className="flex items-center gap-6 min-w-0">
          <Link
            to="/dashboard"
            className="flex items-center gap-2.5 shrink-0 group"
          >
            <span className="h-8 w-8 rounded-lg bg-rose-600 text-white flex items-center justify-center shadow-sm group-hover:bg-rose-500 transition-colors">
              <svg
                xmlns="http://www.w3.org/2000/svg"
                className="h-4 w-4"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth={2.2}
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  d="M21 13.255A23.931 23.931 0 0112 15c-3.183 0-6.22-.62-9-1.745M16 6V4a2 2 0 00-2-2h-4a2 2 0 00-2 2v2m4 6h.01M5 20h14a2 2 0 002-2V8a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z"
                />
              </svg>
            </span>
            <span className="font-bold text-white text-lg tracking-tight">
              Career<span className="text-rose-500">Pilot</span>
            </span>
          </Link>

          <nav className="flex items-center gap-1 overflow-x-auto">
            {NAV_LINKS.map((link) => (
              <NavLink
                key={link.to}
                to={link.to}
                className={({ isActive }) =>
                  `px-3 py-2 rounded-md text-sm font-medium whitespace-nowrap transition-colors ${
                    isActive
                      ? "text-rose-400 bg-white/5"
                      : "text-slate-300 hover:text-white hover:bg-white/5"
                  }`
                }
              >
                {link.label}
              </NavLink>
            ))}
          </nav>
        </div>

        <div className="flex items-center gap-3 shrink-0">
          <NotificationBell />
          {user && (
            <span className="hidden md:inline-block text-sm text-slate-300 font-medium">
              {user.name || user.email}
            </span>
          )}
          <button
            type="button"
            onClick={handleLogout}
            className="px-4 py-1.5 rounded-md text-sm font-semibold text-white bg-rose-600 hover:bg-rose-500 shadow-sm transition-colors"
          >
            Logout
          </button>
        </div>
      </div>
    </header>
  );
}
