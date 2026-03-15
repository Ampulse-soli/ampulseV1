import { useState, useCallback, useEffect, useRef } from 'react';
import { Notification } from '../types/index';

export function useNotifications() {
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const timersRef = useRef<Map<number, ReturnType<typeof setTimeout>>>(new Map());

  // Cleanup all timers on unmount
  useEffect(() => {
    const timers = timersRef.current;
    return () => {
      timers.forEach((timer) => clearTimeout(timer));
      timers.clear();
    };
  }, []);

  const removeNotification = useCallback((id: number) => {
    setNotifications(prev => prev.filter(notification => notification.id !== id));
    // Clean up the timer reference
    const timer = timersRef.current.get(id);
    if (timer) {
      clearTimeout(timer);
      timersRef.current.delete(id);
    }
  }, []);

  const addNotification = useCallback((type: 'success' | 'warning' | 'info' | 'error', message: string) => {
    const newNotification: Notification = {
      id: Date.now(),
      type,
      message,
      time: new Date().toLocaleTimeString('fr-FR', {
        hour: '2-digit',
        minute: '2-digit'
      })
    };

    setNotifications(prev => [...prev, newNotification]);

    // Auto-remove after 5 seconds with tracked cleanup
    const timer = setTimeout(() => {
      removeNotification(newNotification.id);
    }, 5000);
    timersRef.current.set(newNotification.id, timer);
  }, [removeNotification]);

  const clearAllNotifications = useCallback(() => {
    // Clear all pending timers
    timersRef.current.forEach((timer) => clearTimeout(timer));
    timersRef.current.clear();
    setNotifications([]);
  }, []);

  return {
    notifications,
    addNotification,
    removeNotification,
    clearAllNotifications
  };
}
