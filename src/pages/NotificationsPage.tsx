import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Check, CheckCheck } from 'lucide-react';
import { DashboardLayout } from '../layouts/DashboardLayout';
import { useAuth } from '../context/AuthContext';
import { apiRequest } from '../services/api';
import type { NotificationItem } from '../types';
import { formatDate } from '../utils/format';

export default function NotificationsPage() {
  const { refreshUnreadCount } = useAuth();
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadNotifications = useCallback(async () => {
    try {
      setError(null);
      const res = await apiRequest<{
        notifications: NotificationItem[];
        unread_count: number;
      }>('/api/notifications');
      setNotifications(res.notifications);
      setUnreadCount(res.unread_count);
      await refreshUnreadCount();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load notifications');
    } finally {
      setLoading(false);
    }
  }, [refreshUnreadCount]);

  useEffect(() => {
    loadNotifications();
  }, [loadNotifications]);

  const markAsRead = async (id: string) => {
    try {
      await apiRequest(`/api/notifications/${id}/read`, { method: 'PUT' });
      await loadNotifications();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update notification');
    }
  };

  const markAllRead = async () => {
    try {
      await apiRequest('/api/notifications/read-all', { method: 'PUT' });
      await loadNotifications();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to mark notifications as read');
    }
  };

  return (
    <DashboardLayout
      title="Notifications"
      subtitle={`${unreadCount} unread notification${unreadCount === 1 ? '' : 's'}`}
      actions={
        unreadCount > 0 ? (
          <button
            type="button"
            onClick={markAllRead}
            className="inline-flex items-center gap-1.5 rounded-md border border-[#E5E5E1] bg-white px-3.5 py-2 text-xs font-medium text-[#242424] hover:bg-[#F8F8F6]"
          >
            <CheckCheck className="h-3.5 w-3.5 text-[#526B5B]" />
            <span>Mark all as read</span>
          </button>
        ) : undefined
      }
    >
      {error && (
        <div className="mb-6 rounded-md border border-[#B42318]/25 bg-[#B42318]/5 p-4 text-sm text-[#B42318]">
          {error}
        </div>
      )}

      <div className="rounded-md border border-[#E5E5E1] bg-white">
        {loading ? (
          <div className="space-y-3 p-6">
            {[1, 2, 3].map((i) => (
              <div key={i} className="h-14 animate-pulse rounded bg-[#F1F1EE]" />
            ))}
          </div>
        ) : notifications.length === 0 ? (
          <div className="p-8 text-center text-sm text-[#777777]">
            No notifications yet. Activity alerts for task assignments, deadlines, team
            invitations, and faculty reviews will appear here.
          </div>
        ) : (
          <div className="divide-y divide-[#E5E5E1]">
            {notifications.map((item) => (
              <div
                key={item.id}
                className={`flex flex-wrap items-start justify-between gap-4 p-5 ${
                  item.is_read ? 'bg-white' : 'bg-[#F8F8F6]'
                }`}
              >
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <p
                      className={`text-sm ${
                        item.is_read
                          ? 'font-medium text-[#242424]'
                          : 'font-semibold text-[#242424]'
                      }`}
                    >
                      {item.title}
                    </p>
                    {!item.is_read && (
                      <span className="text-xs font-medium text-[#526B5B]">Unread</span>
                    )}
                  </div>
                  <p className="mt-1 text-sm text-[#777777]">{item.message}</p>
                  <div className="mt-2 flex items-center gap-3 text-xs text-[#777777]">
                    <span className="font-mono tabular-nums">{formatDate(item.created_at)}</span>
                    {item.project && (
                      <>
                        <span aria-hidden="true">·</span>
                        <Link
                          to={`/projects/${item.project.id}`}
                          className="font-medium text-[#526B5B] hover:underline"
                        >
                          Open {item.project.title}
                        </Link>
                      </>
                    )}
                  </div>
                </div>

                {!item.is_read && (
                  <button
                    type="button"
                    onClick={() => markAsRead(item.id)}
                    className="inline-flex shrink-0 items-center gap-1 rounded border border-[#E5E5E1] bg-white px-3 py-1.5 text-xs font-medium text-[#242424] hover:bg-[#F1F1EE]"
                  >
                    <Check className="h-3.5 w-3.5 text-[#526B5B]" />
                    <span>Mark read</span>
                  </button>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </DashboardLayout>
  );
}
