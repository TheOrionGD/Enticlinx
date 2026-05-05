import { useState, useEffect, useMemo, useCallback } from 'react';
import { Shield, Download, Search, AlertCircle, Database, ChevronLeft, ChevronRight, RefreshCw, Users, Activity, ShieldCheck } from 'lucide-react';
import { AuditLogResponse, ApiError } from '../../types';
import { Card } from '../../components/ui/Card';
import { Badge } from '../../components/ui/Badge';
import { Spinner } from '../../components/ui/Spinner';
import { Button } from '../../components/ui/Button';
import { EmptyState } from '../../components/ui/EmptyState';
import { useNoteStore } from '../../store/noteStore';
import { useToastStore } from '../../store/toastStore';
import { cn } from '../../lib/utils';
import { ENTITY_COLORS, ROLES } from '../../config/constants';
import { auditApi, PaginatedAuditLogs } from '../../api/auditApi';
import { dashboardApi, RoleDashboardStats } from '../../api/dashboardApi';
import { Skeleton } from '../../components/ui/Skeleton';

const LOGS_PER_PAGE = 50;

export const AdminDashboard = () => {
  const [logs, setLogs] = useState<AuditLogResponse[]>([]);
  const [isLoadingLogs, setIsLoadingLogs] = useState(false);
  const [logError, setLogError] = useState<ApiError | null>(null);
  const [filter, setFilter] = useState('');
  const [roleFilter, setRoleFilter] = useState('all');
  const [currentPage, setCurrentPage] = useState(0);
  const [totalLogs, setTotalLogs] = useState(0);
  const [hasMore, setHasMore] = useState(false);
  const [adminStats, setAdminStats] = useState<RoleDashboardStats | null>(null);
  const [isLoadingStats, setIsLoadingStats] = useState(false);

  const { notes, fetchNotes } = useNoteStore();
  const { addToast } = useToastStore();

  const fetchAuditLogs = useCallback(async (page: number = 0, searchFilter: string = '', role: string = 'all') => {
    setIsLoadingLogs(true);
    setLogError(null);
    
    try {
      const skip = page * LOGS_PER_PAGE;
      const result: PaginatedAuditLogs = await auditApi.getAuditLogs({
        limit: LOGS_PER_PAGE,
        skip,
        search: searchFilter || undefined,
        role: role || 'all'
      });
      
      setLogs(result.logs);
      setTotalLogs(result.total);
      setHasMore(result.has_more);
      setCurrentPage(page);
    } catch (err: any) {
      console.error('Failed to fetch audit logs:', err);
      setLogError({
        code: err.response?.status?.toString() || 'UNKNOWN',
        message: err.response?.data?.detail || err.message || 'Failed to retrieve audit logs'
      });
    } finally {
      setIsLoadingLogs(false);
    }
  }, []);

  const fetchAdminStats = useCallback(async () => {
    setIsLoadingStats(true);
    try {
      const stats = await dashboardApi.getStats(ROLES.ADMIN);
      setAdminStats(stats);
    } catch (err) {
      console.error('Failed to fetch admin stats:', err);
    } finally {
      setIsLoadingStats(false);
    }
  }, []);

  useEffect(() => {
    fetchAuditLogs(0, filter, roleFilter);
    fetchAdminStats();
    fetchNotes();
  }, [fetchAuditLogs, fetchAdminStats, fetchNotes, filter, roleFilter]);

  const handlePageChange = (newPage: number) => {
    if (newPage >= 0) {
      fetchAuditLogs(newPage, filter, roleFilter);
    }
  };

  const handleRefresh = () => {
    fetchAuditLogs(currentPage, filter, roleFilter);
    fetchAdminStats();
  };

  const handleExportLogs = async () => {
    setIsLoadingLogs(true);
    addToast({
      type: 'info',
      title: 'Exporting Logs',
      message: 'Your audit log export is being generated...'
    });
    
    try {
      const blob = await auditApi.exportLogs();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `audit-logs-${new Date().toISOString().split('T')[0]}.csv`;
      document.body.appendChild(a);
      a.click();
      window.URL.revokeObjectURL(url);
      document.body.removeChild(a);

      addToast({
        type: 'success',
        title: 'Export Complete',
        message: `Successfully exported ${totalLogs} log entries.`
      });
    } catch (err: any) {
      console.error('Export failed:', err);
      addToast({
        type: 'error',
        title: 'Export Failed',
        message: 'Could not generate audit log export.'
      });
    } finally {
      setIsLoadingLogs(false);
    }
  };

  const metrics = useMemo(() => {
    return {
      totalExtractions: adminStats?.total_notes || notes.length || 0,
      totalUsers: adminStats?.total_users || 0,
      totalAiRequests: adminStats?.total_ai_requests || 0,
      latency: adminStats?.avg_latency || 0,
    };
  }, [notes.length, adminStats]);

  const filteredLogs = useMemo(() => {
    return logs.filter(log => {
      const userMatch = (log.user || '').toLowerCase().includes(filter.toLowerCase());
      const actionMatch = (log.action || '').toLowerCase().includes(filter.toLowerCase());
      const matchesSearch = userMatch || actionMatch;
      const matchesRole = roleFilter === 'all' || (log.role || '').toLowerCase() === roleFilter.toLowerCase();
      return matchesSearch && matchesRole;
    });
  }, [logs, filter, roleFilter]);

  return (
    <div className="flex-1 overflow-y-auto p-4 md:p-6 lg:p-8 bg-slate-50 min-h-screen">
      <div className="max-w-full">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-8">
          <div>
            <h1 className="text-2xl md:text-3xl font-display font-bold text-slate-900 tracking-tight">Admin Dashboard</h1>
            <p className="text-slate-600 mt-1 font-medium">System status and overview</p>
          </div>
          <div className="flex gap-3">
            <button 
              onClick={handleRefresh}
              className="p-2.5 text-slate-500 hover:text-slate-900 hover:bg-slate-100 transition-colors border border-slate-200 rounded-lg"
            >
              <RefreshCw className={isLoadingStats ? "h-5 w-5 animate-spin" : "h-5 w-5"} />
            </button>
            <Button onClick={handleExportLogs} variant="outline" size="sm" className="gap-2 border-2">
              <Download className="h-4 w-4" /> Export
            </Button>
          </div>
        </div>

        <div className="grid gap-4 md:gap-6 grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 mb-8">
          <div className="bg-white rounded-2xl shadow-sm border border-slate-200 p-6 hover:shadow-md transition-all">
            <div className="flex items-center gap-4">
              <div className="h-12 w-12 bg-slate-100 rounded-xl flex items-center justify-center border border-slate-200">
                <Users className="h-6 w-6 text-slate-700" />
              </div>
              <div>
                <p className="text-[10px] font-black tracking-[0.3em] text-slate-400 uppercase mb-1">Total Users</p>
                {isLoadingStats ? <Skeleton className="h-8 w-16" /> : <h3 className="text-2xl font-display font-bold text-slate-900">{metrics.totalUsers}</h3>}
              </div>
            </div>
          </div>
          
          <div className="bg-white rounded-2xl shadow-sm border border-slate-200 p-6 hover:shadow-md transition-all">
            <div className="flex items-center gap-4">
              <div className="h-12 w-12 bg-slate-100 rounded-xl flex items-center justify-center border border-slate-200">
                <Activity className="h-6 w-6 text-slate-700" />
              </div>
              <div>
                <p className="text-[10px] font-black tracking-[0.3em] text-slate-400 uppercase mb-1">AI Requests</p>
                {isLoadingStats ? <Skeleton className="h-8 w-16" /> : <h3 className="text-2xl font-display font-bold text-slate-900">{metrics.totalAiRequests}</h3>}
              </div>
            </div>
          </div>

          <div className="bg-white rounded-2xl shadow-sm border border-slate-200 p-6 hover:shadow-md transition-all">
            <div className="flex items-center gap-4">
              <div className="h-12 w-12 bg-slate-100 rounded-xl flex items-center justify-center border border-slate-200">
                <ShieldCheck className="h-6 w-6 text-slate-700" />
              </div>
              <div>
                <p className="text-[10px] font-black tracking-[0.3em] text-slate-400 uppercase mb-1">Extractions</p>
                {isLoadingStats ? <Skeleton className="h-8 w-16" /> : <h3 className="text-2xl font-display font-bold text-slate-900">{metrics.totalExtractions}</h3>}
              </div>
            </div>
          </div>

          <div className="bg-white rounded-2xl shadow-sm border border-slate-200 p-6 hover:shadow-md transition-all">
            <div className="flex items-center gap-4">
              <div className="h-12 w-12 bg-slate-100 rounded-xl flex items-center justify-center border border-slate-200">
                <Database className="h-6 w-6 text-slate-700" />
              </div>
              <div>
                <p className="text-[10px] font-black tracking-[0.3em] text-slate-400 uppercase mb-1">Avg Latency</p>
                {isLoadingStats ? <Skeleton className="h-8 w-16" /> : <h3 className="text-2xl font-display font-bold text-slate-900">{metrics.latency}ms</h3>}
              </div>
            </div>
          </div>
        </div>

        <Card className="overflow-hidden">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-200 bg-slate-50 p-6">
            <h3 className="text-[11px] font-black tracking-[0.3em] text-slate-900 uppercase">System Audit Stream</h3>
            <div className="flex gap-3 flex-col sm:flex-row">
              <select 
                value={roleFilter}
                onChange={(e) => setRoleFilter(e.target.value)}
                className="bg-slate-50 border border-slate-200 px-4 py-2.5 text-[10px] font-bold text-slate-900 focus:outline-none uppercase tracking-widest rounded-lg"
              >
                <option value="all">All Roles</option>
                <option value="clinician">Doctor / Clinician</option>
                <option value="nurse">Nurse</option>
                <option value="auditor">Medical Coder</option>
                <option value="admin">Administrator</option>
                <option value="patient">Patient</option>
              </select>

              <div className="relative">
                <Search className="absolute left-4 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
                <input
                  type="text"
                  placeholder="Search logs..."
                  className="bg-slate-50 border border-slate-200 pl-12 pr-4 py-2.5 text-[11px] font-medium text-slate-900 placeholder:text-slate-400 focus:border-slate-900 focus:outline-none transition-colors rounded-lg"
                  value={filter}
                  onChange={(e) => setFilter(e.target.value)}
                />
              </div>
            </div>
          </div>

          <div className="overflow-x-auto">
            {isLoadingLogs && logs.length === 0 ? (
              <div className="p-6 space-y-4">
                {[...Array(5)].map((_, i) => (
                  <div key={i} className="flex gap-4">
                    <Skeleton className="h-10 w-32" />
                    <Skeleton className="h-10 flex-1" />
                    <Skeleton className="h-10 w-24" />
                    <Skeleton className="h-10 w-40" />
                    <Skeleton className="h-10 w-20" />
                  </div>
                ))}
              </div>
            ) : (
              <table className="w-full text-left border-collapse">
                <thead className="bg-slate-50">
                  <tr className="border-b border-slate-200">
                    <th className="px-6 py-4 text-[9px] font-bold text-slate-500 uppercase tracking-[0.2em]">Timestamp</th>
                    <th className="px-6 py-4 text-[9px] font-bold text-slate-500 uppercase tracking-[0.2em]">User</th>
                    <th className="px-6 py-4 text-[9px] font-bold text-slate-500 uppercase tracking-[0.2em]">Role</th>
                    <th className="px-6 py-4 text-[9px] font-bold text-slate-500 uppercase tracking-[0.2em]">Action</th>
                    <th className="px-6 py-4 text-[9px] font-bold text-slate-500 uppercase tracking-[0.2em]">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredLogs.map((log) => (
                    <tr key={log.id} className="hover:bg-slate-50 transition-colors">
                      <td className="px-6 py-4 text-[10px] text-slate-500 font-mono">
                        {new Date(log.timestamp).toLocaleString()}
                      </td>
                      <td className="px-6 py-4 text-sm text-slate-900">{log.user}</td>
                      <td className="px-6 py-4">
                        <span className="text-[10px] font-bold text-slate-900 uppercase tracking-widest">{log.role}</span>
                      </td>
                      <td className="px-6 py-4 text-xs text-slate-600">
                        {(log.action || '').replace('_', ' ').toUpperCase()}
                      </td>
                      <td className="px-6 py-4">
                        <Badge variant={(log.status || 'failure') === 'success' ? 'processed' : 'error'}>
                          {(log.status || 'UNKNOWN').toUpperCase()}
                        </Badge>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>

          <div className="flex flex-col sm:flex-row items-center justify-between gap-4 p-6 bg-slate-50 border-t border-slate-200">
            <p className="text-[10px] font-black tracking-widest text-slate-500 uppercase">
              Showing {logs.length} of {totalLogs} entries
            </p>
            <div className="flex gap-2">
              <button
                onClick={() => handlePageChange(currentPage - 1)}
                disabled={currentPage === 0 || isLoadingLogs}
                className="p-2 border border-slate-200 text-slate-500 hover:text-slate-900 hover:border-slate-300 disabled:opacity-30 disabled:cursor-not-allowed rounded-lg transition-colors"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
              <div className="flex items-center px-4 bg-slate-100 border border-slate-200 rounded-lg">
                <span className="text-[10px] font-bold text-slate-700 tracking-widest">PAGE {currentPage + 1}</span>
              </div>
              <button
                onClick={() => handlePageChange(currentPage + 1)}
                disabled={!hasMore || isLoadingLogs}
                className="p-2 border border-slate-200 text-slate-500 hover:text-slate-900 hover:border-slate-300 disabled:opacity-30 disabled:cursor-not-allowed rounded-lg transition-colors"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>
          </div>
        </Card>
      </div>
    </div>
  );
};

