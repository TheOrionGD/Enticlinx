import React, { useState, useEffect, useMemo } from 'react';
import { dashboardApi } from '../../api/dashboardApi';
import { usersApi, type UserRecord, type SystemHealth } from '../../api/usersApi';
import { Chart } from '../ui/Chart';
import { Timeline } from '../ui/Timeline';
import { Badge } from '../ui/Badge';
import { Button } from '../ui/Button';
import { Input } from '../ui/Input';
import { Spinner } from '../ui/Spinner';
import { EmptyState } from '../ui/EmptyState';
import { Card } from '../ui/Card';
import {
  Users, FileText, Activity, Search, Plus, Trash2,
  Shield, Edit3, Check, X, Server, Database, Cpu,
  AlertCircle, RefreshCw, Download,
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { cn } from '../../lib/utils';
import { ROLES } from '../../config/constants';
import type { TimelineItem } from './TimelineItem';
import { QuickChatContainer } from '../quick-chat';

interface AdminDashboardViewProps {
  stats: any;
}

type TabKey = 'overview' | 'users' | 'logs' | 'health';

const ROLE_OPTIONS = [ROLES.CLINICIAN, ROLES.ADMIN, ROLES.AUDITOR];

// ── Add User Modal ────────────────────────────────────────────────────────────
const AddUserModal = ({
  onClose,
  onAdd,
}: {
  onClose: () => void;
  onAdd: (email: string, role: string) => Promise<void>;
}) => {
  const [email, setEmail] = useState('');
  const [role, setRole] = useState<string>(ROLES.CLINICIAN);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim()) { setError('Email is required'); return; }
    setLoading(true);
    setError('');
    try {
      await onAdd(email.trim(), role);
      onClose();
    } catch (err: any) {
      setError(err?.response?.data?.detail || 'Failed to create user');
    } finally {
      setLoading(false);
    }
  };

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4"
      onClick={onClose}
    >
      <motion.div
        initial={{ scale: 0.95, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        exit={{ scale: 0.95, opacity: 0 }}
        className="bg-base-900 border border-base-800 rounded-panel w-full max-w-md shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between p-6 border-b border-base-800">
          <h3 className="text-[11px] font-bold tracking-[0.2em] text-ivory uppercase">Add New User</h3>
          <button onClick={onClose} className="text-base-700 hover:text-ivory transition-colors">
            <X className="h-4 w-4" />
          </button>
        </div>
        <form onSubmit={handleSubmit} className="p-6 space-y-5">
          <Input
            label="Email Address"
            type="email"
            placeholder="user@hospital.org"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            error={error}
            required
          />
          <div className="space-y-2">
            <label className="text-[10px] font-bold tracking-[0.2em] text-base-700 uppercase">Role</label>
            <select
              value={role}
              onChange={(e) => setRole(e.target.value)}
              className="w-full bg-base-950 border border-base-800 px-4 py-3 text-sm font-medium text-ivory focus:border-clinical-accent/50 focus:outline-none transition-all"
            >
              {ROLE_OPTIONS.map((r) => (
                <option key={r} value={r}>{r.charAt(0).toUpperCase() + r.slice(1)}</option>
              ))}
            </select>
          </div>
          <div className="flex gap-3 pt-2">
            <Button variant="outline" type="button" onClick={onClose} className="flex-1">Cancel</Button>
            <Button type="submit" isLoading={loading} className="flex-1">
              <Plus className="h-3.5 w-3.5 mr-2" />
              Create User
            </Button>
          </div>
        </form>
      </motion.div>
    </motion.div>
  );
};

// ── User Row ──────────────────────────────────────────────────────────────────
const UserRow = ({
  user,
  onDelete,
  onRoleChange,
}: {
  user: UserRecord;
  onDelete: (email: string) => Promise<void>;
  onRoleChange: (email: string, role: string) => Promise<void>;
}) => {
  const [editing, setEditing] = useState(false);
  const [selectedRole, setSelectedRole] = useState(user.role);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const handleSaveRole = async () => {
    if (selectedRole === user.role) { setEditing(false); return; }
    setSaving(true);
    try {
      await onRoleChange(user.email, selectedRole);
    } finally {
      setSaving(false);
      setEditing(false);
    }
  };

  const handleDelete = async () => {
    if (!confirm(`Delete user ${user.email}? This cannot be undone.`)) return;
    setDeleting(true);
    try { await onDelete(user.email); } finally { setDeleting(false); }
  };

  return (
    <tr className="border-b border-base-800 hover:bg-base-900/40 transition-colors group">
      <td className="px-6 py-4 text-[11px] font-bold text-ivory tracking-wider">{user.email}</td>
      <td className="px-6 py-4 text-[10px] font-medium text-warm-gray">{user.name || '—'}</td>
      <td className="px-6 py-4">
        {editing ? (
          <select
            value={selectedRole}
            onChange={(e) => setSelectedRole(e.target.value)}
            className="bg-base-950 border border-clinical-accent/30 px-2 py-1 text-[10px] font-bold text-ivory focus:outline-none"
            autoFocus
          >
            {ROLE_OPTIONS.map((r) => <option key={r} value={r}>{r}</option>)}
          </select>
        ) : (
          <Badge variant={user.role as any}>{user.role}</Badge>
        )}
      </td>
      <td className="px-6 py-4 text-[10px] text-base-600 font-mono">
        {user.created_at ? new Date(user.created_at).toLocaleDateString() : '—'}
      </td>
      <td className="px-6 py-4">
        <div className="flex items-center gap-2 opacity-0 group-hover:opacity-100 transition-opacity">
          {editing ? (
            <>
              <button
                onClick={handleSaveRole}
                disabled={saving}
                className="flex items-center gap-1 text-clinical-teal hover:text-clinical-teal/80 transition-colors"
              >
                {saving ? <Spinner size="sm" /> : <Check className="h-4 w-4" />}
              </button>
              <button onClick={() => { setEditing(false); setSelectedRole(user.role); }} className="text-clinical-rose hover:text-clinical-rose/80 transition-colors">
                <X className="h-4 w-4" />
              </button>
            </>
          ) : (
            <>
              <button onClick={() => setEditing(true)} className="text-base-600 hover:text-clinical-accent transition-colors">
                <Edit3 className="h-3.5 w-3.5" />
              </button>
              <button onClick={handleDelete} disabled={deleting} className="text-base-600 hover:text-clinical-rose transition-colors">
                {deleting ? <Spinner size="sm" /> : <Trash2 className="h-3.5 w-3.5" />}
              </button>
            </>
          )}
        </div>
      </td>
    </tr>
  );
};

// ── Health Panel ──────────────────────────────────────────────────────────────
const HealthPanel = () => {
  const [health, setHealth] = useState<SystemHealth | null>(null);
  const [loading, setLoading] = useState(true);

  const fetchHealth = async () => {
    setLoading(true);
    try {
      const data = await usersApi.getSystemHealth();
      setHealth(data);
    } catch {
      // silently fail for now
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { fetchHealth(); }, []);

  const services = health ? [
    { label: 'Database', status: health.database, icon: Database },
    { label: 'API Server', status: health.api, icon: Server },
    { label: 'ML Engine', status: health.ml_engine, icon: Cpu },
  ] : [];

  if (loading) return <div className="flex items-center justify-center p-12"><Spinner /></div>;

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h3 className="text-[11px] font-bold tracking-[0.2em] text-ivory uppercase">System Services</h3>
        <button onClick={fetchHealth} className="flex items-center gap-2 text-[10px] font-bold text-base-600 hover:text-ivory uppercase tracking-widest transition-colors">
          <RefreshCw className="h-3.5 w-3.5" />
          Refresh
        </button>
      </div>
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {services.map(({ label, status, icon: Icon }) => (
          <div key={label} className={cn(
            'border p-5 rounded-panel flex items-center gap-4',
            status === 'healthy' ? 'bg-clinical-teal/5 border-clinical-teal/20' : 'bg-clinical-rose/5 border-clinical-rose/20'
          )}>
            <div className={cn('flex h-10 w-10 items-center justify-center rounded-none border', status === 'healthy' ? 'border-clinical-teal/30 text-clinical-teal' : 'border-clinical-rose/30 text-clinical-rose')}>
              <Icon className="h-5 w-5" />
            </div>
            <div>
              <p className="text-[10px] font-bold text-base-600 uppercase tracking-widest">{label}</p>
              <p className={cn('text-sm font-bold uppercase tracking-wide', status === 'healthy' ? 'text-clinical-teal' : 'text-clinical-rose')}>
                {status}
              </p>
            </div>
          </div>
        ))}
      </div>
      {health && (
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mt-4">
          {[
            { label: 'Total Users', value: health.total_users },
            { label: 'Total Notes', value: health.total_notes },
            { label: 'Extractions', value: health.total_extractions },
            { label: 'Pending Reviews', value: health.pending_reviews },
          ].map(({ label, value }) => (
            <div key={label} className="bg-base-950 border border-base-800 p-4 rounded-panel">
              <p className="text-[9px] font-bold tracking-[0.25em] text-base-700 uppercase">{label}</p>
              <p className="text-2xl font-display font-bold text-ivory mt-2">{value}</p>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

// ── Logs Panel ────────────────────────────────────────────────────────────────
const LogsPanel = () => {
  const [logs, setLogs] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState('');
  const [roleFilter, setRoleFilter] = useState('all');

  const fetchLogs = async () => {
    setLoading(true);
    try {
      const data = await usersApi.getLogs(50, 0, roleFilter);
      setLogs(data);
    } catch {
      setLogs([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { fetchLogs(); }, [roleFilter]);

  const filtered = useMemo(() =>
    logs.filter(l =>
      (l.user || '').toLowerCase().includes(filter.toLowerCase()) ||
      (l.action || '').toLowerCase().includes(filter.toLowerCase())
    ), [logs, filter]);

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-4 flex-wrap">
        <div className="relative flex-1 min-w-52">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-base-700" />
          <input
            type="text"
            placeholder="Filter by user or action..."
            value={filter}
            onChange={(e) => setFilter(e.target.value)}
            className="w-full bg-base-950 border border-base-800 pl-9 pr-4 py-2.5 text-[11px] font-medium text-ivory placeholder:text-base-700 focus:border-clinical-accent/50 focus:outline-none transition-all uppercase tracking-wider"
          />
        </div>
        <select
          value={roleFilter}
          onChange={(e) => setRoleFilter(e.target.value)}
          className="bg-base-950 border border-base-800 px-4 py-2.5 text-[10px] font-bold text-ivory focus:outline-none uppercase tracking-widest"
        >
          <option value="all">All Roles</option>
          {ROLE_OPTIONS.map(r => <option key={r} value={r}>{r}</option>)}
        </select>
        <button onClick={fetchLogs} className="flex items-center gap-2 border border-base-800 bg-base-900 px-4 py-2.5 text-[10px] font-bold text-base-600 hover:text-ivory transition-colors uppercase tracking-widest">
          <RefreshCw className="h-3.5 w-3.5" />
          Refresh
        </button>
      </div>
      {loading ? (
        <div className="flex items-center justify-center p-12"><Spinner /></div>
      ) : filtered.length === 0 ? (
        <EmptyState icon={Database} title="No Logs Found" description="No audit entries match the current filters." />
      ) : (
        <div className="overflow-x-auto border border-base-800 rounded-panel">
          <table className="w-full text-left">
            <thead className="bg-base-900/50">
              <tr>
                {['Timestamp', 'User', 'Action', 'Details'].map(h => (
                  <th key={h} className="px-6 py-4 text-[9px] font-bold text-base-700 uppercase tracking-[0.2em]">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-base-800">
              {filtered.map((log, i) => (
                <tr key={log.id || i} className="hover:bg-base-900/30 transition-colors">
                  <td className="px-6 py-4 text-[10px] font-bold text-base-700 tracking-wider whitespace-nowrap">
                    {log.timestamp ? new Date(log.timestamp).toLocaleString().toUpperCase() : '—'}
                  </td>
                  <td className="px-6 py-4 text-[11px] font-bold text-ivory">{log.user || '—'}</td>
                  <td className="px-6 py-4 text-[10px] font-medium text-clinical-accent uppercase tracking-wide">
                    {(log.action || '').replace(/_/g, ' ')}
                  </td>
                  <td className="px-6 py-4 text-[10px] text-warm-gray truncate max-w-xs">
                    {log.details ? JSON.stringify(log.details) : '—'}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
};

// ── Main Component ─────────────────────────────────────────────────────────────
export const AdminDashboardView = ({ stats }: AdminDashboardViewProps) => {
  const [analytics, setAnalytics] = useState<any>(null);
  const [users, setUsers] = useState<UserRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [usersLoading, setUsersLoading] = useState(false);
  const [activeTab, setActiveTab] = useState<TabKey>('overview');
  const [showAddModal, setShowAddModal] = useState(false);
  const [userSearch, setUserSearch] = useState('');

  useEffect(() => {
    dashboardApi.getAnalytics('admin', 30)
      .then((data) => { setAnalytics(data); setLoading(false); })
      .catch(() => setLoading(false));
  }, []);

  const fetchUsers = async () => {
    setUsersLoading(true);
    try {
      const data = await usersApi.getAll();
      setUsers(data);
    } catch {
      setUsers([]);
    } finally {
      setUsersLoading(false);
    }
  };

  useEffect(() => {
    if (activeTab === 'users') fetchUsers();
  }, [activeTab]);

  const handleAddUser = async (email: string, role: string) => {
    await usersApi.create({ email, role });
    await fetchUsers();
  };

  const handleDeleteUser = async (email: string) => {
    await usersApi.deleteUser(email);
    setUsers(prev => prev.filter(u => u.email !== email));
  };

  const handleRoleChange = async (email: string, role: string) => {
    await usersApi.updateRole({ email, role });
    setUsers(prev => prev.map(u => u.email === email ? { ...u, role } : u));
  };

  const filteredUsers = useMemo(() =>
    users.filter(u =>
      u.email.toLowerCase().includes(userSearch.toLowerCase()) ||
      (u.name || '').toLowerCase().includes(userSearch.toLowerCase())
    ), [users, userSearch]);

  const kpiCards = [
    { label: 'Total Users', value: analytics?.total_users ?? stats?.total_users ?? 0, icon: Users, color: 'text-clinical-accent' },
    { label: 'Total Notes', value: stats?.total_notes ?? 0, icon: FileText, color: 'text-clinical-teal' },
    { label: 'AI Requests', value: analytics?.total_extractions ?? stats?.total_ai_requests ?? 0, icon: Activity, color: 'text-clinical-amber' },
  ];

  const tabs: { key: TabKey; label: string }[] = [
    { key: 'overview', label: 'Analytics' },
    { key: 'users', label: 'User Management' },
    { key: 'logs', label: 'Audit Logs' },
    { key: 'health', label: 'System Health' },
  ];

  if (loading) {
    return <div className="flex items-center justify-center p-12"><Spinner /></div>;
  }

  return (
    <div className="space-y-8">
      {/* KPI Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {kpiCards.map((card, idx) => (
          <motion.div
            key={card.label}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: idx * 0.08 }}
            className="bg-base-900 border border-base-800 p-6 rounded-panel"
          >
            <div className="flex items-start justify-between">
              <div>
                <p className="text-[9px] font-bold tracking-[0.3em] text-warm-gray uppercase mb-3">{card.label}</p>
                <p className="text-4xl font-display font-bold text-ivory">{card.value.toLocaleString()}</p>
              </div>
              <div className={cn('p-2.5 bg-base-950 rounded-element border border-base-800', card.color)}>
                <card.icon className="h-5 w-5" />
              </div>
            </div>
          </motion.div>
        ))}
      </div>

      {/* Tabs */}
      <div className="flex border-b border-base-800 gap-6">
        {tabs.map(tab => (
          <button
            key={tab.key}
            onClick={() => setActiveTab(tab.key)}
            className={cn(
              'pb-4 text-[10px] font-bold tracking-[0.15em] uppercase transition-colors border-b-2',
              activeTab === tab.key
                ? 'border-clinical-accent text-clinical-accent'
                : 'border-transparent text-warm-gray hover:text-ivory'
            )}
          >
            {tab.label}
          </button>
        ))}
      </div>

      <AnimatePresence mode="wait">
        {/* Overview Tab */}
        {activeTab === 'overview' && (
          <motion.div
            key="overview"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            className="space-y-6"
          >
            {analytics ? (
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <Chart data={analytics.notes_per_day || []} title="Notes Per Day" color="#4B8E85" type="area" />
                <Chart data={analytics.api_usage || []} title="API Usage (AI Extractions)" color="#8E704B" type="bar" />
              </div>
            ) : (
              <EmptyState icon={Activity} title="No Analytics Data" description="Analytics will appear as data is collected." />
            )}
          </motion.div>
        )}

        {/* Users Tab */}
        {activeTab === 'users' && (
          <motion.div
            key="users"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            className="space-y-4"
          >
            <div className="flex items-center gap-4">
              <div className="relative flex-1">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-base-700" />
                <input
                  type="text"
                  placeholder="Search users..."
                  value={userSearch}
                  onChange={(e) => setUserSearch(e.target.value)}
                  className="w-full bg-base-950 border border-base-800 pl-9 pr-4 py-2.5 text-[11px] font-medium text-ivory placeholder:text-base-700 focus:border-clinical-accent/50 focus:outline-none transition-all"
                />
              </div>
              <Button onClick={() => setShowAddModal(true)} size="sm">
                <Plus className="h-3.5 w-3.5 mr-2" />
                Add User
              </Button>
            </div>
            {usersLoading ? (
              <div className="flex items-center justify-center p-12"><Spinner /></div>
            ) : filteredUsers.length === 0 ? (
              <EmptyState icon={Users} title="No Users Found" description="Add your first user or adjust the search filter." />
            ) : (
              <div className="overflow-x-auto border border-base-800 rounded-panel">
                <table className="w-full text-left">
                  <thead className="bg-base-900/50">
                    <tr>
                      {['Email', 'Name', 'Role', 'Created', 'Actions'].map(h => (
                        <th key={h} className="px-6 py-4 text-[9px] font-bold text-base-700 uppercase tracking-[0.2em]">{h}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {filteredUsers.map(user => (
                      <UserRow
                        key={user.email}
                        user={user}
                        onDelete={handleDeleteUser}
                        onRoleChange={handleRoleChange}
                      />
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </motion.div>
        )}

        {/* Logs Tab */}
        {activeTab === 'logs' && (
          <motion.div key="logs" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}>
            <LogsPanel />
          </motion.div>
        )}

        {/* Health Tab */}
        {activeTab === 'health' && (
          <motion.div key="health" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}>
            <HealthPanel />
          </motion.div>
        )}
      </AnimatePresence>

      {/* Add User Modal */}
      <AnimatePresence>
        {showAddModal && (
          <AddUserModal onClose={() => setShowAddModal(false)} onAdd={handleAddUser} />
        )}
      </AnimatePresence>

      {/* Quick Chat */}
      <QuickChatContainer />
    </div>
  );
};
