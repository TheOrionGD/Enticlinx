/**
 * Real-Time Presence Hook
 * Manages presence subscriptions and updates
 */

import { useEffect, useState, useCallback } from 'react';
import { getWebSocketManager } from '../utils/websocketManager';

export interface OnlineUser {
  user_id: string;
  email: string;
  display_name: string;
  role: string;
  status: 'online' | 'away' | 'idle' | 'offline';
  last_seen: string;
  joined_at: string;
  activity?: string;
}

export function usePresence(role?: string) {
  const [onlineUsers, setOnlineUsers] = useState<OnlineUser[]>([]);
  const [isConnected, setIsConnected] = useState(false);
  const [currentUserActivity, setCurrentUserActivity] = useState<string>('');

  // Initialize WebSocket and presence listeners
  useEffect(() => {
    const wsManager = getWebSocketManager();

    // Subscribe to online users list
    const unsubscribeOnlineUsers = wsManager.subscribe('online_users', (data: any) => {
      if (data.users && Array.isArray(data.users)) {
        setOnlineUsers(data.users);
      }
    });

    // Subscribe to user online events
    const unsubscribeUserOnline = wsManager.subscribe('user_online', (data: any) => {
      if (data.user) {
        setOnlineUsers((prev) => {
          const filtered = prev.filter((u) => u.user_id !== data.user.user_id);
          return [...filtered, data.user];
        });
      }
    });

    // Subscribe to user offline events
    const unsubscribeUserOffline = wsManager.subscribe('user_offline', (data: any) => {
      if (data.user_id) {
        setOnlineUsers((prev) => prev.filter((u) => u.user_id !== data.user_id));
      }
    });

    // Subscribe to user activity updates
    const unsubscribeUserActivity = wsManager.subscribe('user_activity', (data: any) => {
      if (data.user) {
        setOnlineUsers((prev) => {
          return prev.map((u) =>
            u.user_id === data.user.user_id ? { ...u, ...data.user } : u
          );
        });
      }
    });

    // Subscribe to connection status
    const unsubscribeConnected = wsManager.subscribe('connected', () => {
      setIsConnected(true);
    });

    // Check initial connection status
    setIsConnected(wsManager.isConnected());

    // Cleanup subscriptions
    return () => {
      unsubscribeOnlineUsers();
      unsubscribeUserOnline();
      unsubscribeUserOffline();
      unsubscribeUserActivity();
      unsubscribeConnected();
    };
  }, []);

  // Update user activity through WebSocket
  const updateActivity = useCallback((activity: string) => {
    const wsManager = getWebSocketManager();
    if (wsManager.isConnected()) {
      wsManager.send('presence_update', { activity });
      setCurrentUserActivity(activity);
    }
  }, []);

  // Filter users by role if specified
  const filteredUsers = role
    ? onlineUsers.filter((u) => u.role === role)
    : onlineUsers;

  // Get user count
  const userCount = filteredUsers.length;

  // Get users by status
  const onlineCount = filteredUsers.filter((u) => u.status === 'online').length;
  const awayCount = filteredUsers.filter((u) => u.status === 'away').length;
  const idleCount = filteredUsers.filter((u) => u.status === 'idle').length;

  return {
    onlineUsers: filteredUsers,
    isConnected,
    updateActivity,
    currentUserActivity,
    statistics: {
      total: userCount,
      online: onlineCount,
      away: awayCount,
      idle: idleCount,
    },
  };
}

/**
 * Hook for watching a specific user's presence
 */
export function useUserPresence(userId: string) {
  const { onlineUsers } = usePresence();
  const user = onlineUsers.find((u) => u.user_id === userId);

  return {
    isOnline: !!user,
    user,
    lastSeen: user?.last_seen,
    activity: user?.activity,
  };
}
