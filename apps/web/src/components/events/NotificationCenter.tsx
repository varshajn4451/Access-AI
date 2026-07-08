import React, { useEffect, useState } from 'react';
import { api } from '../../services/api';
import { Notification } from '@accessai/shared';
import { useAccessibility } from '../../hooks/useAccessibility';
import { Bell, Check, Calendar, MessageSquare, AlertTriangle, ShieldCheck } from 'lucide-react';

export const NotificationCenter: React.FC = () => {
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const { engine } = useAccessibility();

  const loadNotifications = async () => {
    try {
      const response = await api.get('/api/notifications');
      setNotifications(response.data);
    } catch (error) {
      console.error('Failed to load notifications:', error);
    }
  };

  useEffect(() => {
    // eslint-disable-next-line react-hooks/exhaustive-deps, react-hooks/rules-of-hooks
    setTimeout(() => loadNotifications(), 0);
  }, []);

  const handleMarkAsRead = async (id: string) => {
    engine.haptic.trigger('buttonPress');
    try {
      await api.patch(`/api/notifications/${id}/read`);
      engine.screenReader.announce('Notification marked as read.');
      loadNotifications();
    } catch {
      engine.haptic.trigger('error');
    }
  };

  const handleMarkAllRead = async () => {
    engine.haptic.trigger('buttonPress');
    try {
      await api.patch('/api/notifications/read-all');
      engine.screenReader.announce('All notifications marked as read.');
      loadNotifications();
    } catch {
      engine.haptic.trigger('error');
    }
  };

  const getNotificationIcon = (type: string) => {
    switch (type) {
      case 'eventReminder':
        return <Calendar size={16} className="text-accent-secondary animate-pulse" />;
      case 'groupMessage':
        return <MessageSquare size={16} className="text-[#00FF88]" />;
      case 'urgent':
        return <AlertTriangle size={16} className="text-error animate-bounce" />;
      default:
        return <Bell size={16} className="text-neutral-400" />;
    }
  };

  return (
    <div className="bg-bg-secondary border border-neutral-850 p-6 rounded-xl space-y-4">
      <div className="flex justify-between items-center pb-2 border-b border-neutral-850">
        <h3 className="text-lg font-bold text-white flex items-center gap-2">
          <Bell size={20} className="text-accent-primary" /> Notifications
        </h3>
        {notifications.some((n) => !n.read) && (
          <button
            onClick={handleMarkAllRead}
            className="text-xs text-accent-primary hover:text-[#00e077] flex items-center gap-1 font-bold min-h-[36px] px-2 rounded-md hover:bg-neutral-850"
            aria-label="Mark all notifications as read"
          >
            <ShieldCheck size={14} /> Read All
          </button>
        )}
      </div>

      <div
        className="space-y-2 max-h-96 overflow-y-auto pr-1"
        role="region"
        aria-label="Notification alerts center list"
      >
        {notifications.length === 0 ? (
          <p className="text-sm text-text-secondary text-center py-8">No notifications received.</p>
        ) : (
          notifications.map((notif) => {
            const dateStr = new Date(notif.createdAt).toLocaleTimeString([], {
              hour: '2-digit',
              minute: '2-digit',
            });
            const ariaLabelText = `${notif.type} notification: ${notif.title} — ${notif.body} — ${dateStr}`;

            return (
              <div
                key={notif.id}
                className={`p-4 rounded-lg border transition-all flex items-start justify-between gap-3 ${
                  notif.read
                    ? 'bg-neutral-950/40 border-neutral-900 text-text-secondary'
                    : 'bg-black border-accent-primary/20 text-white'
                }`}
                role="status"
                aria-label={ariaLabelText}
              >
                <div className="flex items-start gap-2.5 flex-1 min-w-0">
                  <div className="mt-1 flex-shrink-0">{getNotificationIcon(notif.type)}</div>
                  <div className="flex-1 space-y-1 min-w-0">
                    <h4 className="text-sm font-bold truncate">{notif.title}</h4>
                    <p className="text-xs leading-relaxed break-words">{notif.body}</p>
                    <span className="text-[10px] text-neutral-500 block pt-0.5">{dateStr}</span>
                  </div>
                </div>

                {!notif.read && (
                  <button
                    onClick={() => handleMarkAsRead(notif.id)}
                    className="p-1.5 rounded-full hover:bg-neutral-800 text-accent-primary hover:text-white transition-all min-h-[40px] min-w-[40px] flex items-center justify-center flex-shrink-0"
                    aria-label={`Mark "${notif.title}" as read`}
                  >
                    <Check size={16} />
                  </button>
                )}
              </div>
            );
          })
        )}
      </div>
    </div>
  );
};

export default NotificationCenter;
