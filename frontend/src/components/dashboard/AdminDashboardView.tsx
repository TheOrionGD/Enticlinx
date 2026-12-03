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
import type { TimelineItem } from './TimelineItem';
import { QuickChatContainer } from '../quick-chat';
import { useConstantsStore } from '../../store/constantsStore';

interface AdminDashboardViewProps {
  stats: any;
}

type TabKey = 'overview' | 'users' | 'logs' | 'health';

// ── Add User Modal ────────────────────────────────────────────────────────────
const AddUserModal = ({
  onClose,
  onAdd,
  roleOptions,
}: {
  onClose: () => void;
  onAdd: (email: string, role: string) => Promise<void>;
  roleOptions: string[];
}) => {
  const [email, setEmail] = useState('');
  const [role, setRole] = useState<string>(roleOptions[0] || 'doctor');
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
        className="bg-white border-2 border-cool-steel rounded-none w-full max-w-md shadow-[0_32px_64px_-12px_rgba(0,0,0,0.14)]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between p-8 border-b-2 border-cool-steel bg-light-cyan/30">
          <h3 className="text-[11px] font-black tracking-[0.3em] text-text-primary uppercase">Provision New Access Node</h3>
          <button onClick={onClose} className="text-cool-steel hover:text-red-600 transition-colors">
            <X className="h-5 w-5" />
          </button>
        </div>
        <form onSubmit={handleSubmit} className="p-8 space-y-6">
          <Input
            label="Node Identifier (Email)"
            type="email"
            placeholder="operator@enticlinx.internal"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            error={error}
            required
            className="rounded-none border-2"
          />
          <div className="space-y-3">
            <label className="text-[10px] font-black tracking-[0.3em] text-cool-steel uppercase">Governance Role</label>
            <select
              value={role}
              onChange={(e) => setRole(e.target.value)}
              className="w-full bg-white border-2 border-cool-steel px-4 py-4 text-sm font-black text-text-primary focus:border-blue-slate focus:outline-none transition-all uppercase tracking-widest shadow-sm"
            >
              {roleOptions.map((r) => (
                <option key={r} value={r}>{r.toUpperCase()}</option>
              ))}
            </select>
          </div>
          <div className="flex gap-4 pt-4">
            <Button variant="outline" type="button" onClick={onClose} className="flex-1 rounded-none border-2 font-black tracking-widest text-[10px] uppercase h-12">Abort</Button>
            <Button type="submit" isLoading={loading} className="flex-1 bg-blue-slate text-cool-steel hover:bg-jet-black hover:text-white rounded-none font-black tracking-widest text-[10px] uppercase h-12 shadow-lg">
              <Plus className="h-4 w-4 mr-3" />
              Provision Node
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
  roleOptions,
}: {
  user: UserRecord;
  onDelete: (email: string) => Promise<void>;
  onRoleChange: (email: string, role: string) => Promise<void>;
  roleOptions: string[];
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
    <tr className="border-b border-cool-steel hover:bg-light-cyan/20 transition-colors group">
      <td className="px-8 py-5 text-[11px] font-black text-text-primary tracking-widest uppercase">{user.email}</td>
      <td className="px-8 py-5 text-[10px] font-black text-cool-steel uppercase tracking-widest">{user.name || '—'}</td>
      <td className="px-8 py-5">
        {editing ? (
          <select
            value={selectedRole}
            onChange={(e) => setSelectedRole(e.target.value)}
            className="bg-white border-2 border-blue-slate px-3 py-1.5 text-[10px] font-black text-text-primary focus:outline-none uppercase tracking-widest shadow-sm"
            autoFocus
          >
            {roleOptions.map((r) => <option key={r} value={r}>{r.toUpperCase()}</option>)}
          </select>
        ) : (
          <Badge variant={user.role as any} className="px-3 py-1 border-2 font-black uppercase tracking-widest text-[9px]">{user.role}</Badge>
        )}
      </td>
      <td className="px-8 py-5 text-[10px] text-cool-steel font-black tracking-widest uppercase">
        {user.created_at ? new Date(user.created_at).toLocaleDateString() : '—'}
      </td>
      <td className="px-8 py-5">
        <div className="flex items-center gap-3 opacity-0 group-hover:opacity-100 transition-all">
          {editing ? (
            <>
              <button
                onClick={handleSaveRole}
                disabled={saving}
                className="flex items-center justify-center h-8 w-8 bg-white border-2 border-cool-steel text-green-600 hover:bg-green-50 transition-colors shadow-sm"
              >
                {saving ? <Spinner size="sm" /> : <Check className="h-4 w-4" />}
              </button>
              <button onClick={() => { setEditing(false); setSelectedRole(user.role); }} className="flex items-center justify-center h-8 w-8 bg-white border-2 border-cool-steel text-red-600 hover:bg-red-50 transition-colors shadow-sm">
                <X className="h-4 w-4" />
              </button>
            </>
          ) : (
            <>
              <button onClick={() => setEditing(true)} className="flex items-center justify-center h-8 w-8 bg-white border-2 border-cool-steel text-cool-steel hover:text-jet-black hover:border-blue-slate transition-all shadow-sm">
                <Edit3 className="h-4 w-4" />
              </button>
              <button onClick={handleDelete} disabled={deleting} className="flex items-center justify-center h-8 w-8 bg-white border-2 border-cool-steel text-cool-steel hover:text-red-600 hover:border-red-600 transition-all shadow-sm">
                {deleting ? <Spinner size="sm" /> : <Trash2 className="h-4 w-4" />}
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
      setHealth(null);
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
        <h3 className="text-[11px] font-bold tracking-[0.2em] text-slate-900 uppercase">System Services</h3>
        <button onClick={fetchHealth} className="flex items-center gap-2 text-[10px] font-bold text-slate-500 hover:text-slate-900 uppercase tracking-widest transition-colors">
          <RefreshCw className="h-3.5 w-3.5" />
          Refresh
        </button>
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 md:gap-6">
        {services.map(({ label, status, icon: Icon }) => (
          <div key={label} className={cn(
            'border-2 p-6 rounded-xl flex items-center gap-6 shadow-sm transition-all',
            status === 'healthy' ? 'bg-blue-50 border-blue-slate' : 'bg-red-50 border-red-200'
          )}>
            <div className={cn('flex h-12 w-12 items-center justify-center rounded-xl border-2', status === 'healthy' ? 'border-blue-slate bg-white text-jet-black' : 'border-red-200 text-red-600 bg-white')}>
              <Icon className="h-6 w-6" />
            </div>
            <div>
              <p className="text-[10px] font-black text-slate-400 uppercase tracking-[0.3em] mb-1">{label}</p>
              <p className={cn('text-sm font-black uppercase tracking-widest', status === 'healthy' ? 'text-slate-900' : 'text-red-700')}>
                {status.toUpperCase()}
              </p>
            </div>
          </div>
        ))}
      </div>
      {health && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 md:gap-6 mt-8">
          {[ 
            { label: 'Platform Nodes', value: health.total_users },
            { label: 'Intelligence Records', value: health.total_notes },
            { label: 'ML Extractions', value: health.total_extractions },
            { label: 'Quality Reviews', value: health.pending_reviews },
          ].map(({ label, value }) => (
            <div key={label} className="bg-white rounded-xl border border-slate-200 p-6 shadow-sm hover:border-slate-300 hover:shadow-md transition-all group">
              <p className="text-[9px] font-black tracking-[0.3em] text-slate-400 uppercase group-hover:text-slate-600 transition-colors">{label}</p>
              <p className="text-2xl md:text-3xl font-display font-black text-slate-900 mt-3 tracking-tighter">{value}</p>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

// ── Logs Panel ────────────────────────────────────────────────────────────────
const LogsPanel = ({ roleOptions }: { roleOptions: string[] }) => {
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
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-slate-400" />
          <input
            type="text"
            placeholder="Filter by user or action..."
            value={filter}
            onChange={(e) => setFilter(e.target.value)}
            className="w-full bg-slate-50 border border-slate-200 pl-9 pr-4 py-2.5 text-[11px] font-medium text-slate-900 placeholder:text-slate-400 focus:border-blue-slate focus:outline-none transition-all uppercase tracking-wider rounded-lg"
          />
        </div>
        <select
          value={roleFilter}
          onChange={(e) => setRoleFilter(e.target.value)}
          className="bg-slate-50 border border-slate-200 px-4 py-2.5 text-[10px] font-bold text-slate-900 focus:outline-none uppercase tracking-widest rounded-lg"
        >
          <option value="all">All Roles</option>
          {roleOptions.map(r => <option key={r} value={r}>{r}</option>)}
        </select>
        <button onClick={fetchLogs} className="flex items-center gap-2 border border-slate-200 bg-slate-50 px-4 py-2.5 text-[10px] font-bold text-slate-700 hover:text-slate-900 hover:border-slate-300 transition-colors uppercase tracking-widest rounded-lg">
          <RefreshCw className="h-3.5 w-3.5" />
          Refresh
        </button>
      </div>
      {loading ? (
        <div className="flex items-center justify-center p-12"><Spinner /></div>
      ) : filtered.length === 0 ? (
        <EmptyState icon={Database} title="No Logs Found" description="No audit entries match the current filters." />
      ) : (
        <div className="overflow-x-auto border border-slate-200 rounded-xl">
          <table className="w-full text-left">
            <thead className="bg-slate-50">
              <tr>
                {['Timestamp', 'User', 'Action', 'Details'].map(h => (
                  <th key={h} className="px-6 py-4 text-[9px] font-bold text-slate-500 uppercase tracking-[0.2em]">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filtered.map((log, i) => (
                <tr key={log.id || i} className="hover:bg-slate-50 transition-colors">
                  <td className="px-6 py-4 text-[10px] font-bold text-slate-500 tracking-wider whitespace-nowrap">
                    {log.timestamp ? new Date(log.timestamp).toLocaleString().toUpperCase() : '—'}
                  </td>
                  <td className="px-6 py-4 text-[11px] font-bold text-slate-900">{log.user || '—'}</td>
                  <td className="px-6 py-4 text-[10px] font-medium text-blue-slate uppercase tracking-wide">
                    {(log.action || '').replace(/_/g, ' ')}
                  </td>
                  <td className="px-6 py-4 text-[10px] text-slate-500 truncate max-w-xs">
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
  const { roleOptions } = useConstantsStore();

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
    { label: 'Total Users', value: analytics?.total_users ?? stats?.total_users ?? 0, icon: Users, color: 'text-blue-slate' },
    { label: 'Total Notes', value: stats?.total_notes ?? 0, icon: FileText, color: 'text-slate-900' },
    { label: 'AI Requests', value: analytics?.total_extractions ?? stats?.total_ai_requests ?? 0, icon: Activity, color: 'text-clinical-amber' },
  ];

  const tabs: { key: TabKey; label: string }[] = [
    { key: 'overview', label: 'Analytics' },
    { key: 'users', label: 'User Management' },
    { key: 'logs', label: 'Audit Logs' },
    { key: 'health', label: 'System Health' },
  ];

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50">
        <div className="h-12 w-12 border-4 border-blue-slate border-t-transparent rounded-full animate-spin"></div>
      </div>
    );
  }

  return (
    <div className="flex-1 overflow-y-auto p-4 md:p-6 lg:p-8 bg-slate-50 min-h-screen">
      <div className="max-w-full">
        <div className="space-y-6">
           {/* KPI Cards */}
           <div className="grid gap-4 md:gap-6 grid-cols-1 sm:grid-cols-2 lg:grid-cols-3">
            {kpiCards.map((card, idx) => (
              <motion.div
                key={card.label}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: idx * 0.08 }}
                className="bg-white rounded-2xl shadow-sm border p-6 hover:shadow-md transition-all"
              >
                <div className="flex items-start justify-between">
                  <div>
                    <p className="text-[10px] font-black tracking-[0.4em] text-slate-400 uppercase mb-4">{card.label}</p>
                    <p className="text-3xl md:text-4xl font-display font-black text-slate-900 tracking-tighter">{card.value.toLocaleString()}</p>
                  </div>
                  <div className={cn('p-3 bg-slate-50 border border-slate-200 rounded-xl transition-all hover:bg-slate-100 hover:border-slate-300', card.color.replace('text-clinical-', 'text-gold-'))}>
                    <card.icon className="h-5 w-5" />
                  </div>
                </div>
              </motion.div>
            ))}
          </div>

          {/* Tabs */}
          <div className="flex border-b border-slate-200 gap-6 overflow-x-auto">
            {tabs.map(tab => (
              <button
                key={tab.key}
                onClick={() => setActiveTab(tab.key)}
                className={cn(
                  'pb-4 text-[10px] font-black tracking-[0.3em] uppercase transition-all border-b-2 -mb-px whitespace-nowrap',
                  activeTab === tab.key
                    ? 'border-blue-slate text-slate-900'
                    : 'border-transparent text-slate-400 hover:text-slate-600 hover:border-slate-300'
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
                <div className="flex flex-col sm:flex-row sm:items-center gap-4">
                  <div className="relative flex-1">
                    <Search className="absolute left-4 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
                    <input
                      type="text"
                      placeholder="Search users..."
                      value={userSearch}
                      onChange={(e) => setUserSearch(e.target.value)}
                      className="w-full bg-slate-50 border border-slate-200 pl-12 pr-4 py-3 text-[11px] font-medium text-slate-900 placeholder:text-slate-400 focus:border-blue-slate focus:outline-none transition-all rounded-lg"
                    />
                  </div>
                  <Button onClick={() => setShowAddModal(true)} size="sm" className="whitespace-nowrap">
                    <Plus className="h-3.5 w-3.5 mr-2" />
                    Add User
                  </Button>
                </div>
                {usersLoading ? (
                  <div className="flex items-center justify-center p-12"><Spinner /></div>
                ) : filteredUsers.length === 0 ? (
                  <EmptyState icon={Users} title="No Users Found" description="Add your first user or adjust the search filter." />
                ) : (
                  <div className="overflow-x-auto border border-slate-200 rounded-xl">
                    <table className="w-full text-left">
                      <thead className="bg-slate-50">
                        <tr>
                          {['Email', 'Name', 'Role', 'Created', 'Actions'].map(h => (
                            <th key={h} className="px-6 py-4 text-[9px] font-bold text-slate-500 uppercase tracking-[0.2em]">{h}</th>
                          ))}
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {filteredUsers.map(user => (
                          <UserRow
                            key={user.email}
                            user={user}
                            onDelete={handleDeleteUser}
                            onRoleChange={handleRoleChange}
                            roleOptions={roleOptions}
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
                <LogsPanel roleOptions={roleOptions} />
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
              <AddUserModal onClose={() => setShowAddModal(false)} onAdd={handleAddUser} roleOptions={roleOptions} />
            )}
          </AnimatePresence>
        </div>

        {/* Quick Chat */}
        <QuickChatContainer />
      </div>
    </div>
  );
};
