import { useState, useEffect, useMemo } from 'react';
import type { Trade } from '../types';
import { getTradeMistakes } from '../types';

export interface AppNotification {
  id: string;
  type: 'danger' | 'warning' | 'info';
  title: string;
  message: string;
  timestamp: string;
}

const HOLIDAY_NAMES: Record<string, string> = {
  '2026-01-26': 'Republic Day',
  '2026-03-06': 'Mahashivratri',
  '2026-03-16': 'Holi',
  '2026-04-03': 'Good Friday',
  '2026-04-14': 'Ambedkar Jayanti',
  '2026-05-01': 'Maharashtra Day',
  '2026-05-25': 'Eid-ul-Adha',
  '2026-10-02': 'Gandhi Jayanti',
  '2026-10-22': 'Dussehra',
  '2026-11-10': 'Diwali',
  '2026-12-25': 'Christmas',
};

export function useNotifications(trades: Trade[], sessionUserId?: string) {
  const [isNotifOpen, setIsNotifOpen] = useState(false);
  const [seenNotificationIds, setSeenNotificationIds] = useState<string[]>([]);
  const [dismissedNotificationIds, setDismissedNotificationIds] = useState<string[]>([]);

  useEffect(() => {
    const userKey = sessionUserId || localStorage.getItem('traders_diary_last_auth_user') || 'guest';
    try {
      const savedSeen = localStorage.getItem(`traders_diary_seen_notifs_${userKey}`);
      if (savedSeen) setSeenNotificationIds(JSON.parse(savedSeen));
      const savedDismissed = localStorage.getItem(`traders_diary_dismissed_notifs_${userKey}`);
      if (savedDismissed) setDismissedNotificationIds(JSON.parse(savedDismissed));
    } catch (e) {
      console.error(e);
    }
  }, [sessionUserId]);

  const rawNotifications = useMemo<AppNotification[]>(() => {
    const alertsList: AppNotification[] = [];
    const todayStr = new Date().toISOString().split('T')[0];

    const tradesToday = trades.filter((t) => t.date === todayStr);
    if (tradesToday.length > 5) {
      alertsList.push({
        id: `overtrading-${todayStr}`,
        type: 'danger',
        title: 'Overtrading Alert',
        message: `You have taken ${tradesToday.length} trades today. Trading >5 times increases emotional error risk.`,
        timestamp: 'Today',
      });
    }

    const sortedNewest = [...trades].sort((a, b) => {
      const dateA = new Date(`${a.date}T${a.entryTime}`);
      const dateB = new Date(`${b.date}T${b.entryTime}`);
      return dateB.getTime() - dateA.getTime();
    });

    let consecutiveLosses = 0;
    for (const t of sortedNewest) {
      if (t.netPnL < 0) consecutiveLosses++;
      else if (t.netPnL > 0) break;
    }

    if (consecutiveLosses >= 3) {
      alertsList.push({
        id: `revenge-trading-${consecutiveLosses}-${sortedNewest[0]?.id || ''}`,
        type: 'danger',
        title: 'Revenge Trading Warning',
        message: `Active streak of ${consecutiveLosses} consecutive losing trades. Take a step back to reset your mindset.`,
        timestamp: 'Active Streak',
      });
    }

    const sevenDaysAgo = new Date();
    sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7);
    const recentTrades = trades.filter((t) => new Date(t.date) >= sevenDaysAgo);
    const recentMistakeCost = recentTrades.reduce(
      (acc, t) => (t.netPnL < 0 && getTradeMistakes(t).length > 0 ? acc + Math.abs(t.netPnL) : acc),
      0
    );

    if (recentMistakeCost > 5000) {
      alertsList.push({
        id: `mistake-cost-${todayStr}`,
        type: 'warning',
        title: 'Discipline Leak Detected',
        message: `Execution mistake penalties totaled ₹${recentMistakeCost.toLocaleString('en-IN')} this week. Audit your rules!`,
        timestamp: 'Last 7 Days',
      });
    }

    const tomorrow = new Date();
    tomorrow.setDate(tomorrow.getDate() + 1);
    const tomorrowStr = tomorrow.toISOString().split('T')[0];
    if (HOLIDAY_NAMES[tomorrowStr]) {
      alertsList.push({
        id: `nse-holiday-${tomorrowStr}`,
        type: 'info',
        title: 'NSE Market Holiday Tomorrow',
        message: `Tomorrow is a scheduled market holiday for ${HOLIDAY_NAMES[tomorrowStr]}. Rest and recharge!`,
        timestamp: 'NSE Calendar',
      });
    }

    const todayDay = new Date().getDay();
    if (todayDay === 0 || todayDay === 6) {
      alertsList.push({
        id: `weekend-review-${todayStr}`,
        type: 'info',
        title: 'Weekend Audit: Notes & Mistakes',
        message: 'The market is closed for the weekend. Audit your trade notes and tagged mistakes to prepare for next week!',
        timestamp: 'Weekend Review',
      });
    }

    return alertsList;
  }, [trades]);

  const notifications = useMemo(
    () => rawNotifications.filter((n) => !dismissedNotificationIds.includes(n.id)),
    [rawNotifications, dismissedNotificationIds]
  );

  const unreadNotificationCount = useMemo(
    () => notifications.filter((n) => !seenNotificationIds.includes(n.id)).length,
    [notifications, seenNotificationIds]
  );

  const handleToggleNotifications = () => {
    const nextState = !isNotifOpen;
    setIsNotifOpen(nextState);
    if (nextState) {
      const allActiveIds = notifications.map((n) => n.id);
      const updatedSeen = Array.from(new Set([...seenNotificationIds, ...allActiveIds]));
      setSeenNotificationIds(updatedSeen);
      const userKey = sessionUserId || localStorage.getItem('traders_diary_last_auth_user') || 'guest';
      try {
        localStorage.setItem(`traders_diary_seen_notifs_${userKey}`, JSON.stringify(updatedSeen));
      } catch (e) {
        console.error(e);
      }
    }
  };

  const handleDismissNotification = (id: string, e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    const updated = Array.from(new Set([...dismissedNotificationIds, id]));
    setDismissedNotificationIds(updated);
    const userKey = sessionUserId || localStorage.getItem('traders_diary_last_auth_user') || 'guest';
    try {
      localStorage.setItem(`traders_diary_dismissed_notifs_${userKey}`, JSON.stringify(updated));
    } catch (err) {
      console.error(err);
    }
  };

  const handleDismissAllNotifications = (e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    const allIds = notifications.map((n) => n.id);
    const updated = Array.from(new Set([...dismissedNotificationIds, ...allIds]));
    setDismissedNotificationIds(updated);
    const userKey = sessionUserId || localStorage.getItem('traders_diary_last_auth_user') || 'guest';
    try {
      localStorage.setItem(`traders_diary_dismissed_notifs_${userKey}`, JSON.stringify(updated));
    } catch (err) {
      console.error(err);
    }
  };

  return {
    isNotifOpen,
    setIsNotifOpen,
    notifications,
    unreadNotificationCount,
    handleToggleNotifications,
    handleDismissNotification,
    handleDismissAllNotifications,
  };
}
