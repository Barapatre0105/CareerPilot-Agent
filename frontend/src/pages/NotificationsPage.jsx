import { Link } from "react-router-dom";
import Loader from "../components/Loader.jsx";
import { useNotifications } from "../context/NotificationContext.jsx";

export default function NotificationsPage() {
  const { notifications, unreadCount, loading, markAsRead } = useNotifications();

  const handleClickNotification = async (item) => {
    if (!item.is_read) {
      await markAsRead(item.id).catch(() => {});
    }
  };

  return (
    <div className="max-w-4xl mx-auto px-4 py-6 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Notifications</h1>
          <p className="text-sm text-gray-600">
            {unreadCount} unread notification{unreadCount === 1 ? "" : "s"}
          </p>
        </div>

        <Link
          to="/alerts"
          className="px-3.5 py-2 rounded-lg bg-rose-600 text-white text-sm font-semibold hover:bg-rose-500 transition-colors"
        >
          Manage Job Alerts
        </Link>
      </div>

      {loading && notifications.length === 0 ? (
        <Loader label="Loading notifications..." />
      ) : notifications.length === 0 ? (
        <div className="bg-white border border-gray-200 rounded-xl p-8 text-center text-sm text-gray-500">
          No notifications yet. Create a job alert to get notified when matching jobs appear.
        </div>
      ) : (
        <ul className="space-y-2.5">
          {notifications.map((item) => (
            <li
              key={item.id}
              onClick={() => handleClickNotification(item)}
              className={`cursor-pointer rounded-xl border p-4 transition-colors ${
                item.is_read
                  ? "bg-white border-gray-200 text-gray-700"
                  : "bg-[#fff5f5] border-rose-200 text-gray-900"
              }`}
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    {!item.is_read && (
                      <span className="h-2 w-2 rounded-full bg-rose-600" />
                    )}
                    <p className="text-sm font-medium">{item.message}</p>
                  </div>
                  <p className="text-xs text-gray-500">
                    {item.created_at
                      ? new Date(item.created_at).toLocaleString()
                      : ""}
                  </p>
                </div>

                <div
                  className="flex items-center gap-2"
                  onClick={(e) => e.stopPropagation()}
                >
                  {item.job_id && (
                    <Link
                      to={`/jobs?highlight=${item.job_id}`}
                      onClick={() => handleClickNotification(item)}
                      className="px-2.5 py-1 rounded-lg bg-white border border-rose-200 text-xs font-medium text-rose-600 hover:bg-rose-50"
                    >
                      View Job #{item.job_id}
                    </Link>
                  )}
                  {!item.is_read && (
                    <button
                      type="button"
                      onClick={() => handleClickNotification(item)}
                      className="px-2.5 py-1 rounded-lg bg-rose-600 text-white text-xs font-medium hover:bg-rose-500"
                    >
                      Mark read
                    </button>
                  )}
                </div>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
