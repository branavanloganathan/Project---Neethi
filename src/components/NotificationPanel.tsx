import React, { useEffect, useRef } from 'react';
import { Bell, Check, Clock, RefreshCw, X } from 'lucide-react';
import { useApp } from '../contexts/AppContext';
import { useLiveDateTime } from '../lib/datetime';

import type { AppNotification } from '../contexts/AppContext';

interface NotificationPanelProps {
  open: boolean;
  onClose: () => void;
  onNavigateNotification?: (n: AppNotification) => void;
}

export const NotificationPanel: React.FC<NotificationPanelProps> = ({
  open,
  onClose,
  onNavigateNotification,
}) => {
  const {
    lang,
    profile,
    notifications,
    unreadNotificationsCount,
    refreshNotifications,
    markNotificationRead,
    markAllNotificationsRead,
  } = useApp();
  const liveClock = useLiveDateTime(lang);
  const panelRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!open) return;
    refreshNotifications().catch(() => {});

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    const onPointerDown = (e: MouseEvent) => {
      const target = e.target as HTMLElement | null;
      if (panelRef.current && target && !panelRef.current.contains(target)) {
        if (target.closest('[data-bell-trigger="true"]')) return;
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    document.addEventListener('mousedown', onPointerDown);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      document.removeEventListener('mousedown', onPointerDown);
    };
  }, [open, onClose, refreshNotifications]);

  if (!open) return null;

  const userLabel = profile?.firstName || profile?.displayName || profile?.email || 'Citizen Account';

  return (
    <div
      ref={panelRef}
      role="dialog"
      aria-label="User Notifications"
      className="fixed right-2 sm:right-4 top-16 sm:top-[70px] z-50 w-[min(94vw,400px)] max-h-[82vh] flex flex-col rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-950 text-zinc-950 dark:text-zinc-100 shadow-2xl overflow-hidden"
    >
      {/* Header */}
      <div className="flex items-center justify-between gap-2 border-b border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-900/90 px-4 py-3">
        <div className="min-w-0">
          <div className="flex items-center gap-2 text-xs font-bold">
            <Bell className="h-3.5 w-3.5 shrink-0" />
            <span>Notifications</span>
            {unreadNotificationsCount > 0 && (
              <span className="rounded bg-zinc-950 dark:bg-white px-1.5 py-0.5 text-[10px] font-mono text-white dark:text-zinc-950">
                {unreadNotificationsCount} new
              </span>
            )}
          </div>
          <div className="mt-0.5 text-[11px] text-zinc-500 truncate">
            {userLabel} - {profile?.email}
          </div>
        </div>
        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={() => refreshNotifications()}
            aria-label="Refresh notifications"
            className="rounded-lg border border-zinc-200 dark:border-zinc-800 p-1.5 hover:bg-zinc-100 dark:hover:bg-zinc-800"
          >
            <RefreshCw className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close notifications panel"
            className="rounded-lg border border-zinc-200 dark:border-zinc-800 p-1.5 hover:bg-zinc-100 dark:hover:bg-zinc-800"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {/* Live Synced Timestamp & Action Row */}
      <div className="flex items-center justify-between gap-2 border-b border-zinc-200 dark:border-zinc-800 px-4 py-2 text-[11px] text-zinc-500">
        <span className="inline-flex items-center gap-1.5 font-mono truncate">
          <Clock className="h-3 w-3 shrink-0" />
          <span>{liveClock.fullStamp}</span>
        </span>
        {unreadNotificationsCount > 0 && (
          <button
            type="button"
            onClick={markAllNotificationsRead}
            className="inline-flex items-center gap-1 font-semibold text-zinc-900 dark:text-white underline shrink-0"
          >
            <Check className="h-3 w-3" />
            <span>Mark all read</span>
          </button>
        )}
      </div>

      {/* Timely Notifications List */}
      <div className="max-h-[400px] overflow-y-auto divide-y divide-zinc-100 dark:divide-zinc-900">
        {notifications.length === 0 ? (
          <div className="p-6 text-center text-xs text-zinc-500">
            No timely alerts yet for {userLabel}. Updates appear here when matters progress, documents unlock, or subscriptions activate.
          </div>
        ) : (
          notifications.map((n) => {
            const stamp = n.createdAt ? new Date(n.createdAt).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' }) : liveClock.isoDate;
            return (
              <button
                key={n.id}
                type="button"
                onClick={() => {
                  markNotificationRead(n.id);
                  onNavigateNotification?.(n);
                  onClose();
                }}
                className={`w-full min-h-[48px] text-left px-4 py-3 transition-colors hover:bg-zinc-100 dark:hover:bg-zinc-900/80 ${
                  n.isRead ? 'bg-white dark:bg-zinc-950' : 'bg-zinc-50/90 dark:bg-zinc-900/50'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    {!n.isRead && (
                      <span className="h-2 w-2 rounded-full bg-zinc-950 dark:bg-white shrink-0" />
                    )}
                    <span className={`text-xs truncate ${n.isRead ? 'font-semibold text-zinc-700 dark:text-zinc-300' : 'font-bold text-zinc-950 dark:text-white'}`}>
                      {n.title.replace(/\u2014/g, '-')}
                    </span>
                  </div>
                  <span className="text-[10px] font-mono text-zinc-500 shrink-0">{stamp}</span>
                </div>
                <p className="mt-1 text-xs leading-relaxed text-zinc-600 dark:text-zinc-400">
                  {n.body.replace(/\u2014/g, '-')}
                </p>
              </button>
            );
          })
        )}
      </div>
    </div>
  );
};
