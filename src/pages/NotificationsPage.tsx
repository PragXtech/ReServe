import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { AlertTriangle, Award, Bell, CheckCheck, HandHeart, ShoppingBag, Truck } from 'lucide-react';
import { useReServe } from '../context/ReServeContext';
import type { NotificationItem } from '../types/reserve';

const FILTER_TABS: Array<{ id: 'all' | NotificationItem['category']; label: string }> = [
  { id: 'all', label: 'All Alerts' },
  { id: 'urgent', label: 'Urgent' },
  { id: 'donation', label: 'Donations' },
  { id: 'delivery', label: 'Deliveries' },
  { id: 'order', label: 'Orders' },
  { id: 'milestone', label: 'Milestones' },
];

export function NotificationsPage() {
  const { notifications, currentUser, markNotificationRead, markAllNotificationsRead } = useReServe();
  const [filter, setFilter] = useState<'all' | NotificationItem['category']>('all');
  const navigate = useNavigate();

  const visible = useMemo(() => {
    return notifications.filter((n) => {
      if (currentUser && !n.targetRoles.includes(currentUser.role)) return false;
      if (filter !== 'all' && n.category !== filter) return false;
      return true;
    });
  }, [notifications, currentUser, filter]);

  const getIcon = (category: NotificationItem['category']) => {
    switch (category) {
      case 'urgent':
        return <AlertTriangle className="w-4 h-4 text-rose-500" />;
      case 'donation':
        return <HandHeart className="w-4 h-4 text-emerald-700" />;
      case 'delivery':
        return <Truck className="w-4 h-4 text-sky-600" />;
      case 'order':
        return <ShoppingBag className="w-4 h-4 text-amber-600" />;
      case 'milestone':
        return <Award className="w-4 h-4 text-amber-500" />;
    }
  };

  return (
    <div className="space-y-5 max-w-4xl">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="font-display font-bold text-2xl text-slate-900 dark:text-white">
            Notifications &amp; Urgent Alerts
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Real-time operational updates for food rescues, runner arrivals, and reward milestones.
          </p>
        </div>
        <button
          type="button"
          onClick={markAllNotificationsRead}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 cursor-pointer whitespace-nowrap"
        >
          <CheckCheck className="w-4 h-4 text-emerald-700" />
          Mark All Read
        </button>
      </div>

      <div className="flex flex-wrap gap-1.5 p-1 bg-white dark:bg-slate-900 border border-[#E5EFE9] dark:border-slate-800 rounded-xl w-fit">
        {FILTER_TABS.map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setFilter(tab.id)}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
              filter === tab.id
                ? 'reserve-accent-bg text-white'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      <div className="space-y-3">
        {visible.length === 0 ? (
          <div className="reserve-card rounded-2xl p-10 text-center">
            <Bell className="w-8 h-8 text-slate-300 mx-auto mb-2" />
            <p className="text-sm text-slate-500">No notifications in this category right now.</p>
          </div>
        ) : (
          visible.map((item) => (
            <div
              key={item.id}
              onClick={() => {
                markNotificationRead(item.id);
                if (item.actionRoute) navigate(item.actionRoute);
              }}
              className={`reserve-card rounded-2xl p-4 flex items-start justify-between gap-4 cursor-pointer transition-colors hover:border-emerald-400 ${
                !item.read ? 'bg-[#F7FCF9] dark:bg-emerald-950/25' : ''
              }`}
            >
              <div className="flex items-start gap-3">
                <div className="w-9 h-9 rounded-xl bg-slate-100 dark:bg-slate-800 flex items-center justify-center shrink-0 mt-0.5">
                  {getIcon(item.category)}
                </div>
                <div>
                  <p className="text-sm font-semibold text-slate-900 dark:text-white">
                    {item.title}
                  </p>
                  <p className="text-xs text-slate-600 dark:text-slate-400 mt-0.5 leading-relaxed">
                    {item.message}
                  </p>
                  <p className="text-[11px] text-slate-400 mt-1.5">
                    {item.timestamp} · {item.read ? 'Read' : 'Unread'}
                  </p>
                </div>
              </div>
              {!item.read && (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    markNotificationRead(item.id);
                  }}
                  className="text-xs font-semibold text-emerald-700 dark:text-emerald-400 hover:underline whitespace-nowrap shrink-0 cursor-pointer"
                >
                  Mark Read
                </button>
              )}
            </div>
          ))
        )}
      </div>
    </div>
  );
}
