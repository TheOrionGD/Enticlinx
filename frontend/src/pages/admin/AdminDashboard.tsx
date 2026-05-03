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
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-display font-medium text-text-primary tracking-wide">Admin Dashboard</h1>
          <p className="text-text-secondary mt-1 font-medium">System status and overview</p>
        </div>
        <div className="flex gap-4">
          <button 
            onClick={handleRefresh}
            className="p-2 text-base-500 hover:text-text-primary transition-colors"
          >
            <RefreshCw className={isLoadingStats ? "h-5 w-5 animate-spin" : "h-5 w-5"} />
          </button>
          <Button onClick={handleExportLogs} variant="outline" size="sm" className="gap-2">
            <Download className="h-4 w-4" /> Export logs
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        <div className="bg-white border border-cool-steel p-6 shadow-sm border-t-2 border-t-blue-slate/30 transition-all hover:shadow-md">
          <div className="flex items-center gap-4">
            <div className="h-12 w-12 flex items-center justify-center bg-blue-slate shadow-[0_0_15px_rgba(255,215,0,0.15)] text-cool-steel">
              <Users className="h-6 w-6" />
            </div>
            <div>
              <p className="text-sm font-bold tracking-widest text-text-secondary uppercase">Total Users</p>
              {isLoadingStats ? <Skeleton className="h-8 w-16 mt-1" /> : <h3 className="text-2xl font-display font-bold text-text-primary">{metrics.totalUsers}</h3>}
            </div>
          </div>
        </div>
        
        <div className="bg-white border border-cool-steel p-6 shadow-sm border-t-2 border-t-blue-slate/30 transition-all hover:shadow-md">
          <div className="flex items-center gap-4">
            <div className="h-12 w-12 flex items-center justify-center bg-cool-steel shadow-[0_0_15px_rgba(192,192,192,0.15)] text-jet-black">
              <Activity className="h-6 w-6" />
            </div>
            <div>
              <p className="text-sm font-bold tracking-widest text-text-secondary uppercase">AI Requests</p>
              {isLoadingStats ? <Skeleton className="h-8 w-16 mt-1" /> : <h3 className="text-2xl font-display font-bold text-text-primary">{metrics.totalAiRequests}</h3>}
            </div>
          </div>
        </div>

        <div className="bg-white border border-cool-steel p-6 shadow-sm border-t-2 border-t-blue-slate/30 transition-all hover:shadow-md">
          <div className="flex items-center gap-4">
            <div className="h-12 w-12 flex items-center justify-center bg-light-blue border border-blue-slate/20 text-jet-black">
              <ShieldCheck className="h-6 w-6" />
            </div>
            <div>
              <p className="text-sm font-bold tracking-widest text-text-secondary uppercase">Extractions</p>
              {isLoadingStats ? <Skeleton className="h-8 w-16 mt-1" /> : <h3 className="text-2xl font-display font-bold text-text-primary">{metrics.totalExtractions}</h3>}
            </div>
          </div>
        </div>

        <div className="bg-white border border-cool-steel p-6 shadow-sm border-t-2 border-t-blue-slate/30 transition-all hover:shadow-md">
          <div className="flex items-center gap-4">
            <div className="h-12 w-12 flex items-center justify-center bg-cool-steel/10 border border-cool-steel/20 text-text-primary">
              <Database className="h-6 w-6" />
            </div>
            <div>
              <p className="text-sm font-bold tracking-widest text-text-secondary uppercase">Avg Latency</p>
              {isLoadingStats ? <Skeleton className="h-8 w-16 mt-1" /> : <h3 className="text-2xl font-display font-bold text-text-primary">{metrics.latency}ms</h3>}
            </div>
          </div>
        </div>
      </div>

      <Card className="overflow-hidden">
        <div className="flex items-center justify-between border-b border-cool-steel bg-light-cyan/30 p-6">
          <h3 className="text-xs font-bold tracking-widest text-jet-black uppercase">System Audit Stream</h3>
          <div className="flex gap-4">
            <select 
              value={roleFilter}
              onChange={(e) => setRoleFilter(e.target.value)}
              className="bg-white border border-cool-steel px-3 py-1.5 text-[10px] font-bold tracking-widest text-text-primary focus:outline-none transition-colors uppercase rounded-none"
            >
              <option value="all">All Roles</option>
              <option value="clinician">Doctor / Clinician</option>
              <option value="nurse">Nurse</option>
              <option value="auditor">Medical Coder</option>
              <option value="admin">Administrator</option>
              <option value="patient">Patient</option>
            </select>

            <div className="relative">
              <Search className="absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-text-secondary" />
              <input
                type="text"
                placeholder="Search logs..."
                className="bg-white border border-cool-steel pl-10 pr-4 py-1.5 text-[10px] font-bold tracking-widest text-text-primary placeholder:text-cool-steel focus:outline-none focus:border-blue-slate/50 transition-colors rounded-none"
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
            <table className="w-full text-left">
              <thead>
                <tr className="bg-light-cyan/50 text-base-500 uppercase text-[9px] font-bold tracking-widest border-b border-cool-steel">
                  <th className="px-6 py-4">Timestamp</th>
                  <th className="px-6 py-4">User</th>
                  <th className="px-6 py-4">Role</th>
                  <th className="px-6 py-4">Action</th>
                  <th className="px-6 py-4">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-cool-steel">
                {filteredLogs.map((log) => (
                  <tr key={log.id} className="hover:bg-cool-steel/20 transition-colors">
                    <td className="px-6 py-4 text-[10px] text-base-500 font-mono">
                      {new Date(log.timestamp).toLocaleString()}
                    </td>
                    <td className="px-6 py-4 text-sm text-text-primary font-medium">
                      {log.user}
                    </td>
                    <td className="px-6 py-4">
                      <span className="text-[10px] font-bold text-jet-black uppercase tracking-widest">{log.role}</span>
                    </td>
                    <td className="px-6 py-4 text-xs text-text-secondary">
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

        {/* Pagination Controls */}
        <div className="flex items-center justify-between p-6 bg-light-cyan/30 border-t border-cool-steel">
          <p className="text-[10px] font-bold tracking-widest text-base-500 uppercase">
            Showing {logs.length} of {totalLogs} entries
          </p>
          <div className="flex gap-2">
            <button
              onClick={() => handlePageChange(currentPage - 1)}
              disabled={currentPage === 0 || isLoadingLogs}
              className="p-2 border border-cool-steel text-base-500 hover:text-text-primary disabled:opacity-30 disabled:cursor-not-allowed transition-all"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <div className="flex items-center px-4 bg-light-cyan border border-cool-steel text-[10px] font-bold text-text-primary tracking-widest">
              PAGE {currentPage + 1}
            </div>
            <button
              onClick={() => handlePageChange(currentPage + 1)}
              disabled={!hasMore || isLoadingLogs}
              className="p-2 border border-cool-steel text-base-500 hover:text-text-primary disabled:opacity-30 disabled:cursor-not-allowed transition-all"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        </div>
      </Card>
    </div>
  );
};

