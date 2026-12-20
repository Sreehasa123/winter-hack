import {
  Bell,
  Camera,
  Check,
  CheckCheck,
  Gift,
  Search,
  Sparkles,
  Trash2,
  Truck,
  X,
} from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import type {
  InAppNotification,
  InAppNotificationCategory,
} from '../../../amplify/functions/shared/types';
import { api } from '../../lib/api';
import { useAppStore } from '../../store/useAppStore';
import { Badge } from '../ui/badge';
import { Button } from '../ui/button';

function CategoryIcon({ category }: { category: InAppNotificationCategory }) {
  switch (category) {
    case 'GIFT_STATUS':
      return <Gift className="h-4 w-4 text-rose-300" />;
    case 'MYSTERY_CLUE':
      return <Search className="h-4 w-4 text-amber-300" />;
    case 'DELIVERY_UPDATE':
      return <Truck className="h-4 w-4 text-emerald-300" />;
    case 'MEMORY_WALL':
      return <Camera className="h-4 w-4 text-sky-300" />;
    default:
      return <Sparkles className="h-4 w-4 text-[#F5C542]" />;
  }
}

export function NotificationCenter() {
  const navigate = useNavigate();
  const user = useAppStore((s) => s.user);
  const notificationsRevision = useAppStore((s) => s.notificationsRevision);
  const [open, setOpen] = useState(false);
  const [notifications, setNotifications] = useState<InAppNotification[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const panelRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    let cancelled = false;
    if (!user) {
      setNotifications([]);
      setUnreadCount(0);
      return;
    }
    api
      .getMyNotifications()
      .then((res) => {
        if (!cancelled) {
          setNotifications(res.notifications);
          setUnreadCount(res.unreadCount);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setNotifications([]);
          setUnreadCount(0);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [user, notificationsRevision]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    const onPointerDown = (e: MouseEvent) => {
      if (panelRef.current && !panelRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('mousedown', onPointerDown);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('mousedown', onPointerDown);
    };
  }, [open]);

  if (!user) return null;

  const handleOpenItem = async (item: InAppNotification) => {
    if (!item.read) {
      await api.markNotificationRead(item.id);
    }
    setOpen(false);
    if (item.linkPath) {
      navigate(item.linkPath);
    }
  };

  return (
    <div ref={panelRef} className="relative">
      <Button
        size="sm"
        variant="ghost"
        onClick={() => setOpen((prev) => !prev)}
        aria-label="In-app notifications"
        aria-expanded={open}
        title="Notification Center"
        className="relative"
      >
        <Bell className="h-4 w-4 text-amber-200" />
        {unreadCount > 0 && (
          <span
            data-testid="notification-unread-badge"
            className="absolute -right-1 -top-1 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-[#B3202A] px-1 text-[10px] font-bold text-white shadow"
          >
            {unreadCount > 9 ? '9+' : unreadCount}
          </span>
        )}
      </Button>

      {open && (
        <div
          role="dialog"
          aria-label="Notification history"
          className="fixed inset-x-3 top-16 z-50 rounded-2xl border border-white/15 bg-slate-950/95 p-4 shadow-2xl backdrop-blur-xl sm:absolute sm:inset-x-auto sm:right-0 sm:top-11 sm:w-96"
        >
          <div className="flex items-center justify-between gap-2 border-b border-white/10 pb-3">
            <div className="flex items-center gap-2">
              <Bell className="h-4 w-4 text-[#F5C542]" />
              <h2 className="text-sm font-bold text-white">Notifications</h2>
              {unreadCount > 0 && <Badge variant="gold">{unreadCount} unread</Badge>}
            </div>

            <div className="flex items-center gap-1">
              {unreadCount > 0 && (
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() => void api.markAllNotificationsRead()}
                  title="Mark all as read"
                  aria-label="Mark all notifications as read"
                  className="h-7 px-2 text-[11px] text-emerald-300"
                >
                  <CheckCheck className="mr-1 h-3.5 w-3.5" />
                  Mark all
                </Button>
              )}
              {notifications.length > 0 && (
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() => void api.clearNotifications()}
                  title="Clear notifications"
                  aria-label="Clear notifications"
                  className="h-7 px-2 text-[11px] text-rose-300"
                >
                  <Trash2 className="mr-1 h-3.5 w-3.5" />
                  Clear
                </Button>
              )}
              <Button
                size="sm"
                variant="ghost"
                onClick={() => setOpen(false)}
                aria-label="Close notifications"
                className="h-7 w-7 p-0 text-slate-400"
              >
                <X className="h-3.5 w-3.5" />
              </Button>
            </div>
          </div>

          <div className="mt-3 max-h-80 space-y-2 overflow-y-auto pr-1">
            {notifications.length === 0 ? (
              <div className="rounded-xl border border-white/10 bg-slate-900/60 p-6 text-center text-xs text-slate-400">
                You&apos;re all caught up! Gift status updates, mystery clues, and delivery alerts
                appear here.
              </div>
            ) : (
              notifications.map((item) => (
                <div
                  key={item.id}
                  data-unread={item.read ? 'false' : 'true'}
                  className={`rounded-xl border p-3 transition ${
                    item.read
                      ? 'border-white/10 bg-slate-900/50 text-slate-300'
                      : 'border-amber-300/35 bg-amber-500/10 text-white'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => void handleOpenItem(item)}
                      className="flex flex-1 items-start gap-2.5 text-left"
                    >
                      <span className="mt-0.5 shrink-0 rounded-lg bg-slate-900 p-1.5">
                        <CategoryIcon category={item.category} />
                      </span>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1.5">
                          <p className="text-xs font-semibold leading-snug">{item.title}</p>
                          {!item.read && (
                            <span
                              aria-label="Unread indicator"
                              className="h-2 w-2 shrink-0 rounded-full bg-amber-400"
                            />
                          )}
                        </div>
                        <p className="mt-0.5 text-[11px] text-slate-300">{item.message}</p>
                        <p className="mt-1 text-[10px] text-slate-400">
                          {new Date(item.createdAt).toLocaleString()}
                        </p>
                      </div>
                    </button>

                    {!item.read && (
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => void api.markNotificationRead(item.id)}
                        aria-label={`Mark "${item.title}" as read`}
                        title="Mark as read"
                        className="h-7 w-7 shrink-0 p-0 text-emerald-300"
                      >
                        <Check className="h-3.5 w-3.5" />
                      </Button>
                    )}
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
}
