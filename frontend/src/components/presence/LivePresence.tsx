/**
 * Real-Time Presence Component
 * Displays online users with their status and activity
 */

import React, { useEffect } from 'react';
import { usePresence } from '../../hooks/usePresence';
import './LivePresence.css';

interface LivePresenceProps {
  role?: string; // Filter by role (e.g., 'clinician', 'admin', 'auditor')
  compact?: boolean; // Show compact or detailed view
  autoUpdateActivity?: string; // Auto-update current user activity
}

export function LivePresence({
  role,
  compact = false,
  autoUpdateActivity,
}: LivePresenceProps) {
  const { onlineUsers, isConnected, updateActivity, statistics } =
    usePresence(role);

  // Auto-update user activity
  useEffect(() => {
    if (autoUpdateActivity && isConnected) {
      updateActivity(autoUpdateActivity);
    }
  }, [autoUpdateActivity, isConnected, updateActivity]);

  if (!isConnected) {
    return (
      <div className="presence-container presence-loading">
        <p className="presence-status-text">Connecting to real-time updates...</p>
      </div>
    );
  }

  if (compact) {
    return (
      <div className="presence-container presence-compact">
        <div className="presence-header">
          <span className="presence-title">Online Users</span>
          <span className="presence-count">{statistics.total}</span>
        </div>
        <div className="presence-compact-list">
          {onlineUsers.length === 0 ? (
            <p className="presence-empty">No users online</p>
          ) : (
            onlineUsers.map((user) => (
              <div key={user.user_id} className="presence-compact-item">
                <span
                  className={`presence-status-dot presence-status-${user.status}`}
                ></span>
                <span className="presence-user-name">{user.display_name}</span>
              </div>
            ))
          )}
        </div>
      </div>
    );
  }

  // Detailed view
  return (
    <div className="presence-container presence-detailed">
      <div className="presence-header">
        <h3 className="presence-title">
          {role
            ? `Online ${role.charAt(0).toUpperCase() + role.slice(1)}s`
            : 'Online Users'}
        </h3>
        <div className="presence-stats">
          <span className="stat stat-online">
            <span className="stat-dot online"></span>
            {statistics.online} Online
          </span>
          {statistics.away > 0 && (
            <span className="stat stat-away">
              <span className="stat-dot away"></span>
              {statistics.away} Away
            </span>
          )}
          {statistics.idle > 0 && (
            <span className="stat stat-idle">
              <span className="stat-dot idle"></span>
              {statistics.idle} Idle
            </span>
          )}
        </div>
      </div>

      <div className="presence-list">
        {onlineUsers.length === 0 ? (
          <div className="presence-empty-state">
            <p>No users online in this role</p>
          </div>
        ) : (
          <div className="presence-users-grid">
            {onlineUsers.map((user) => (
              <PresenceUserCard key={user.user_id} user={user} />
            ))}
          </div>
        )}
      </div>

      <div className="presence-footer">
        <p className="presence-info">
          {isConnected && (
            <span className="connection-status online-dot"></span>
          )}
          {isConnected ? 'Real-time updates enabled' : 'Offline'}
        </p>
      </div>
    </div>
  );
}

/**
 * Individual user card in presence list
 */
function PresenceUserCard({ user }: { user: any }) {
  const getStatusLabel = (status: string) => {
    switch (status) {
      case 'online':
        return 'Online';
      case 'away':
        return 'Away';
      case 'idle':
        return 'Idle';
      case 'offline':
        return 'Offline';
      default:
        return status;
    }
  };

  const formatLastSeen = (timestamp: string) => {
    const date = new Date(timestamp);
    const now = new Date();
    const diffMs = now.getTime() - date.getTime();
    const diffMins = Math.floor(diffMs / 60000);

    if (diffMins < 1) return 'Just now';
    if (diffMins < 60) return `${diffMins}m ago`;

    const diffHours = Math.floor(diffMins / 60);
    if (diffHours < 24) return `${diffHours}h ago`;

    const diffDays = Math.floor(diffHours / 24);
    return `${diffDays}d ago`;
  };

  return (
    <div className={`presence-user-card presence-status-${user.status}`}>
      <div className="user-card-header">
        <div className="user-info">
          <span className={`status-indicator presence-status-${user.status}`}></span>
          <div className="user-details">
            <p className="user-name">{user.display_name}</p>
            <p className="user-email">{user.email}</p>
          </div>
        </div>
        <span className="user-role-badge">{user.role}</span>
      </div>

      <div className="user-card-body">
        {user.activity && (
          <div className="activity-info">
            <span className="activity-label">Activity:</span>
            <span className="activity-value">
              {formatActivityLabel(user.activity)}
            </span>
          </div>
        )}
        <div className="last-seen-info">
          <span className="status-label">
            {getStatusLabel(user.status)}
          </span>
          <span className="last-seen">
            {formatLastSeen(user.last_seen)}
          </span>
        </div>
      </div>
    </div>
  );
}

/**
 * Format activity label for display
 */
function formatActivityLabel(activity: string): string {
  const activityLabels: Record<string, string> = {
    viewing_note: '📝 Viewing Note',
    extracting: '🔄 Extracting Data',
    reading_audit: '📋 Reading Audit Log',
    reviewing_extraction: '👁️ Reviewing Extraction',
    chatting_with_ai: '🤖 Chatting with AI',
    writing: '✍️ Writing',
    idle: '⏸️ Idle',
  };

  return activityLabels[activity] || activity;
}

export default LivePresence;
