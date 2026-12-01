import React, { useEffect, useState, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { Bell, CheckCheck, ExternalLink } from 'lucide-react';
import api from '../../api/client';
import { useAuth } from '../../context/AuthContext';
import { formatDateTimeIN } from '../../utils/formatters';
import { LoadingState, EmptyState, ErrorBanner } from '../../components/StateViews';

const SEVERITY_BADGE = {
  critical: 'bg-red-50 text-red-700 border-red-200',
  warning: 'bg-amber-50 text-amber-800 border-amber-200',
  success: 'bg-emerald-50 text-[#16845B] border-emerald-200',
  info: 'bg-sky-50 text-sky-800 border-sky-200',
};

export default function NotificationsPage() {
  const { setUnreadCount } = useAuth();
  const [notifications, setNotifications] = useState([]);
  const [unreadOnly, setUnreadOnly] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const fetchNotifications = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const { data } = await api.get(
        `/notifications?limit=60${unreadOnly ? '&unreadOnly=true' : ''}`
      );
      setNotifications(data.notifications || []);
      setUnreadCount(data.unreadCount || 0);
    } catch (err) {
      setError(err.message || 'Failed to load notifications.');
    } finally {
      setLoading(false);
    }
  }, [unreadOnly, setUnreadCount]);

  useEffect(() => {
    fetchNotifications();
  }, [fetchNotifications]);

  const handleMarkRead = async (id) => {
    try {
      await api.patch(`/notifications/${id}/read`);
      setNotifications((prev) =>
        prev.map((n) => (n._id === id ? { ...n, isRead: true } : n))
      );
      setUnreadCount((c) => Math.max(0, c - 1));
    } catch {
      // silent
    }
  };

  const handleMarkAllRead = async () => {
    try {
      await api.patch('/notifications/read-all');
      setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
      setUnreadCount(0);
    } catch (err) {
      setError(err.message);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-[#172B4D]">Notifications &amp; Alerts</h2>
          <p className="text-sm text-slate-500">
            Real-time SLA alerts, assignment updates, and proactive escalation notices.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setUnreadOnly((v) => !v)}
            className={`px-3 py-2 rounded-lg text-xs font-semibold border transition-colors ${
              unreadOnly
                ? 'bg-[#172B4D] text-white border-[#172B4D]'
                : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
            }`}
          >
            {unreadOnly ? 'Showing Unread Only' : 'Filter: Unread Only'}
          </button>
          <button
            type="button"
            onClick={handleMarkAllRead}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold bg-[#F28C28] text-white hover:bg-[#DE7A1A] transition-colors"
          >
            <CheckCheck className="w-3.5 h-3.5" />
            Mark All Read
          </button>
        </div>
      </div>

      <ErrorBanner message={error} onRetry={fetchNotifications} />

      {loading ? (
        <LoadingState label="Loading notifications..." />
      ) : notifications.length === 0 ? (
        <EmptyState
          title="No notifications"
          description={
            unreadOnly
              ? 'You have read all your notifications.'
              : 'Alerts about your grievances and escalations will appear here.'
          }
        />
      ) : (
        <div className="space-y-2.5">
          {notifications.map((n) => (
            <div
              key={n._id}
              className={`bg-white rounded-xl border p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 transition-colors ${
                n.isRead ? 'border-slate-200 opacity-85' : 'border-[#F28C28]/50 shadow-sm'
              }`}
            >
              <div className="space-y-1">
                <div className="flex items-center gap-2 flex-wrap">
                  {!n.isRead && (
                    <span className="w-2 h-2 rounded-full bg-[#F28C28]" title="Unread" />
                  )}
                  <span
                    className={`px-2 py-0.5 text-[11px] font-semibold rounded border ${
                      SEVERITY_BADGE[n.severity] || SEVERITY_BADGE.info
                    }`}
                  >
                    {n.type.replace(/_/g, ' ')}
                  </span>
                  <span className="text-sm font-bold text-[#172B4D]">{n.title}</span>
                </div>
                <p className="text-sm text-slate-600">{n.message}</p>
                <div className="text-xs text-slate-400">{formatDateTimeIN(n.createdAt)}</div>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                {n.grievance?._id && (
                  <Link
                    to={`/grievances/${n.grievance._id}`}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#F8F7F2] hover:bg-slate-200/70 text-xs font-semibold text-[#172B4D]"
                  >
                    <ExternalLink className="w-3.5 h-3.5" />
                    {n.grievance.ticketId || 'View Ticket'}
                  </Link>
                )}
                {!n.isRead && (
                  <button
                    type="button"
                    onClick={() => handleMarkRead(n._id)}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-slate-300 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                  >
                    <Bell className="w-3 h-3" />
                    Mark Read
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

