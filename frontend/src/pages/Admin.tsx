import { useState, useEffect, useMemo, useCallback } from 'react';
import { Shield, Download, Search, AlertCircle, Database, ChevronLeft, ChevronRight, RefreshCw } from 'lucide-react';
import { AuditLogResponse, ApiError } from '../types';
import { Card } from '../components/ui/Card';
import { Badge } from '../components/ui/Badge';
import { Spinner } from '../components/ui/Spinner';
import { Button } from '../components/ui/Button';
import { EmptyState } from '../components/ui/EmptyState';
import { useNoteStore } from '../store/noteStore';
import { cn } from '../lib/utils';
import { ENTITY_COLORS } from '../config/constants';
import { auditApi, PaginatedAuditLogs } from '../api/auditApi';

const LOGS_PER_PAGE = 50;

export const Admin = () => {
  const [logs, setLogs] = useState<AuditLogResponse[]>([]);
  const [isLoadingLogs, setIsLoadingLogs] = useState(false);
  const [logError, setLogError] = useState<ApiError | null>(null);
  const [filter, setFilter] = useState('');
  const [roleFilter, setRoleFilter] = useState('all');
  const [currentPage, setCurrentPage] = useState(0);
  const [totalLogs, setTotalLogs] = useState(0);
  const [hasMore, setHasMore] = useState(false);

  const { notes, fetchNotes, isLoading: isLoadingNotes } = useNoteStore();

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
      setLogs([]);
      setTotalLogs(0);
    } finally {
      setIsLoadingLogs(false);
    }
  }, []);

  useEffect(() => {
    fetchAuditLogs(0, filter, roleFilter);
  }, [fetchAuditLogs, filter, roleFilter]);

  useEffect(() => {
    if (notes.length === 0) fetchNotes();
  }, [fetchNotes, notes.length]);

  const handlePageChange = (newPage: number) => {
    if (newPage >= 0) {
      fetchAuditLogs(newPage, filter, roleFilter);
    }
  };

  const handleRefresh = () => {
    fetchAuditLogs(currentPage, filter, roleFilter);
  };

  const totalPages = Math.ceil(totalLogs / LOGS_PER_PAGE);

  const metrics = useMemo(() => {
    const processedNotes = notes.filter(n => n.status === 'processed');
    const totalExtractions = processedNotes.length;
    
    const avgConfidence = totalExtractions > 0 
      ? processedNotes.reduce((acc, n) => acc + (n.confidence || 0), 0) / totalExtractions 
      : 0;
    
    const avgLatency = totalExtractions > 0
      ? processedNotes.reduce((acc, n) => acc + (n.latencyMs || 0), 0) / totalExtractions
      : 0;

    // Entity distribution
    const entityDistribution = processedNotes.reduce((acc, note) => {
      note.entities?.forEach(e => {
        acc[e.type] = (acc[e.type] || 0) + 1;
      });
      return acc;
    }, {} as Record<string, number>);

    // Role activity breakdown from logs
    const roleActivity = logs.reduce((acc, log) => {
      acc[log.role] = (acc[log.role] || 0) + 1;
      return acc;
    }, {} as Record<string, number>);

    return {
      totalExtractions,
      avgConfidence: (avgConfidence * 100).toFixed(1),
      avgLatency: Math.round(avgLatency),
      entityDistribution,
      roleActivity
    };
  }, [notes, logs]);

  const filteredLogs = logs.filter(log => {
    const matchesSearch = log.user.toLowerCase().includes(filter.toLowerCase()) || 
                         log.action.toLowerCase().includes(filter.toLowerCase());
    const matchesRole = roleFilter === 'all' || log.role === roleFilter;
    return matchesSearch && matchesRole;
  });

  if (isLoadingLogs && logs.length === 0) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center">
        <Spinner size="lg" />
      </div>
    );
  }

  if (logError) {
    return (
      <EmptyState
        icon={AlertCircle}
        title="Audit Sync Failure"
        description={logError.message || "Unable to retrieve system audit logs."}
        action={<Button onClick={() => window.location.reload()}>Retry Sync</Button>}
      />
    );
  }

  return (
    <div className="space-y-10">
      <div className="flex items-end justify-between border-b border-base-800 pb-8">
        <div>
          <h1 className="text-4xl font-display font-bold tracking-tight text-ivory uppercase">System Archive</h1>
          <p className="mt-2 text-[10px] font-bold tracking-[0.2em] text-clinical-accent uppercase">Operational Compliance & Metrics</p>
        </div>
        <div className="flex gap-4">
          <button className="flex items-center gap-2 border border-base-800 bg-base-900 px-5 py-2.5 text-[10px] font-bold tracking-widest text-base-500 hover:text-ivory transition-colors uppercase">
            <Download className="h-3.5 w-3.5" />
            Export Logs
          </button>
          <Button className="gap-3">
            <Shield className="h-3.5 w-3.5" />
            Security Core
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-px bg-base-800 border border-base-800 rounded-panel overflow-hidden md:grid-cols-4">
        <div className="bg-base-950 p-8">
          <p className="text-[9px] font-bold text-base-700 uppercase tracking-[0.3em]">Total Extractions</p>
          <p className="mt-4 text-4xl font-display font-bold text-ivory tracking-tight">{metrics.totalExtractions}</p>
          <div className="mt-4 flex items-center gap-2 text-[10px] font-bold text-clinical-accent">
            <div className="h-1 w-1 rounded-full bg-clinical-accent clinical-glow" />
            <span>LIVE DATA STREAM</span>
          </div>
        </div>
        <div className="bg-base-950 p-8">
          <p className="text-[9px] font-bold text-base-700 uppercase tracking-[0.3em]">Avg. Confidence</p>
          <p className="mt-4 text-4xl font-display font-bold text-ivory tracking-tight">{metrics.avgConfidence}%</p>
          <div className="mt-4 flex items-center gap-2 text-[10px] font-bold text-clinical-accent">
            <div className="h-1 w-1 rounded-full bg-clinical-accent clinical-glow" />
            <span>OPTIMIZATION DELTA</span>
          </div>
        </div>
        <div className="bg-base-950 p-8">
          <p className="text-[9px] font-bold text-base-700 uppercase tracking-[0.3em]">Avg. Latency</p>
          <p className="mt-4 text-4xl font-display font-bold text-ivory tracking-tight">{metrics.avgLatency}ms</p>
          <div className="mt-4 flex items-center gap-2 text-[10px] font-bold text-clinical-accent">
            <div className="h-1 w-1 rounded-full bg-clinical-accent clinical-glow" />
            <span>MODEL RESPONSE</span>
          </div>
        </div>
        <div className="bg-base-950 p-8">
          <p className="text-[9px] font-bold text-base-700 uppercase tracking-[0.3em]">Role Activity</p>
          <div className="mt-4 space-y-2">
            {Object.entries(metrics.roleActivity).map(([role, count]) => (
              <div key={role} className="flex justify-between text-[10px] font-bold uppercase tracking-widest">
                <span className="text-base-700">{role}</span>
                <span className="text-ivory">{count as number}</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-10 lg:grid-cols-3">
        <div className="lg:col-span-2">
          <Card className="overflow-hidden">
            <div className="flex items-center justify-between border-b border-base-800 bg-base-900/30 p-8">
              <h3 className="text-[11px] font-bold tracking-[0.2em] text-ivory uppercase">Audit Stream</h3>
              <div className="flex gap-6">
                <select 
                  value={roleFilter}
                  onChange={(e) => setRoleFilter(e.target.value)}
                  className="bg-base-950 border border-base-800 px-4 py-2 text-[10px] font-bold tracking-widest text-ivory focus:border-clinical-accent/50 focus:outline-none transition-colors uppercase"
                >
                  <option value="all">All Roles</option>
                  <option value="clinician">Clinician</option>
                  <option value="admin">Admin</option>
                  <option value="auditor">Auditor</option>
                </select>
                <div className="relative">
                  <Search className="absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-base-700" />
                  <input
                    type="text"
                    placeholder="FILTER BY USER OR ACTION..."
                    className="bg-base-950 border border-base-800 pl-10 pr-4 py-2 text-[10px] font-bold tracking-widest text-ivory placeholder:text-base-800 focus:border-clinical-accent/50 focus:outline-none transition-colors"
                    value={filter}
                    onChange={(e) => setFilter(e.target.value)}
                  />
                </div>
              </div>
            </div>

            <div className="overflow-x-auto">
              {isLoadingLogs && logs.length === 0 ? (
                <div className="flex items-center justify-center py-16">
                  <Spinner size="md" />
                  <span className="ml-3 text-[10px] font-bold text-base-700 uppercase tracking-widest">Loading audit logs...</span>
                </div>
              ) : filteredLogs.length === 0 ? (
                <EmptyState
                  icon={Database}
                  title="No Logs Found"
                  description="No audit entries match the current filter criteria."
                  action={
                    <Button variant="outline" onClick={handleRefresh} className="gap-2">
                      <RefreshCw className="h-3.5 w-3.5" />
                      Refresh
                    </Button>
                  }
                />
              ) : (
                <>
                  <table className="w-full text-left">
                    <thead className="bg-base-900/50 text-base-700 uppercase text-[9px] font-bold tracking-[0.2em]">
                      <tr>
                        <th className="px-8 py-5">Timestamp</th>
                        <th className="px-8 py-5">User</th>
                        <th className="px-8 py-5">Role</th>
                        <th className="px-8 py-5">Action</th>
                        <th className="px-8 py-5">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-base-800">
                      {filteredLogs.map((log) => (
                        <tr key={log.id} className="hover:bg-base-900/30 transition-colors">
                          <td className="px-8 py-5 text-[10px] font-bold text-base-700 tracking-wider">
                            {new Date(log.timestamp).toLocaleString().toUpperCase()}
                          </td>
                          <td className="px-8 py-5 text-[11px] font-bold text-ivory tracking-widest">
                            {log.user?.toUpperCase() || 'SYSTEM'}
                          </td>
                          <td className="px-8 py-5 text-[10px] font-bold text-clinical-accent tracking-widest uppercase">
                            {log.role || 'unknown'}
                          </td>
                          <td className="px-8 py-5 text-[10px] font-medium text-warm-gray tracking-wide">
                            {(log.action || 'unknown').replace('_', ' ').toUpperCase()}
                          </td>
                          <td className="px-8 py-5">
                            <Badge variant={log.status === 'success' ? 'processed' : 'error'}>
                              {(log.status || 'success').toUpperCase()}
                            </Badge>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                  
                  {/* Pagination Controls */}
                  {totalLogs > LOGS_PER_PAGE && (
                    <div className="flex items-center justify-between border-t border-base-800 bg-base-900/30 px-8 py-4">
                      <div className="text-[10px] font-bold text-base-700 uppercase tracking-widest">
                        Showing {currentPage * LOGS_PER_PAGE + 1} - {Math.min((currentPage + 1) * LOGS_PER_PAGE, totalLogs)} of {totalLogs}
                      </div>
                      <div className="flex items-center gap-3">
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => handlePageChange(currentPage - 1)}
                          disabled={currentPage === 0}
                          className="gap-1"
                        >
                          <ChevronLeft className="h-3.5 w-3.5" />
                          Previous
                        </Button>
                        <div className="flex items-center gap-1">
                          {Array.from({ length: Math.min(5, totalPages) }, (_, i) => {
                            const pageNum = i === 0 ? 0 : i === 4 ? totalPages - 1 : currentPage + i - 2;
                            if (pageNum < 0 || pageNum >= totalPages) return null;
                            return (
                              <button
                                key={pageNum}
                                onClick={() => handlePageChange(pageNum)}
                                className={cn(
                                  "h-8 w-8 text-[10px] font-bold transition-colors",
                                  currentPage === pageNum
                                    ? "bg-clinical-accent/20 text-clinical-accent"
                                    : "text-base-700 hover:bg-base-800"
                                )}
                              >
                                {pageNum + 1}
                              </button>
                            );
                          })}
                        </div>
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => handlePageChange(currentPage + 1)}
                          disabled={!hasMore}
                          className="gap-1"
                        >
                          Next
                          <ChevronRight className="h-3.5 w-3.5" />
                        </Button>
                      </div>
                    </div>
                  )}
                </>
              )}
            </div>
          </Card>
        </div>

        <div className="space-y-10">
          <Card className="p-8">
            <h3 className="text-[11px] font-bold tracking-[0.2em] text-ivory uppercase mb-8">Entity Distribution</h3>
            <div className="space-y-6">
              {Object.entries(metrics.entityDistribution).map(([type, count]) => (
                <div key={type} className="space-y-2">
                  <div className="flex justify-between text-[10px] font-bold uppercase tracking-widest">
                    <span className="text-base-700">{type}</span>
                    <span className="text-ivory">{count as number}</span>
                  </div>
                  <div className="h-1 w-full bg-base-950 overflow-hidden">
                    <div 
                      className={cn(
                        "h-full",
                        ENTITY_COLORS[type as keyof typeof ENTITY_COLORS]?.split(' ')[1] || 'bg-base-800'
                      )}
                      style={{ width: `${((count as number) / (Object.values(metrics.entityDistribution).reduce((a, b) => (a as number) + (b as number), 0) as number)) * 100}%` }}
                    />
                  </div>
                </div>
              ))}
              {Object.keys(metrics.entityDistribution).length === 0 && (
                <p className="text-[10px] font-bold text-base-800 uppercase tracking-widest text-center py-10">
                  No entities processed
                </p>
              )}
            </div>
          </Card>

          <div className="bg-clinical-accent/[0.03] border border-clinical-accent/10 p-8 rounded-panel">
            <div className="flex items-center gap-4 mb-4">
              <div className="h-2 w-2 bg-clinical-accent clinical-glow" />
              <p className="text-[10px] font-bold tracking-[0.25em] text-clinical-accent uppercase">Compliance Advisory</p>
            </div>
            <p className="text-[11px] text-warm-gray leading-relaxed font-medium uppercase tracking-wide">
              All system actions are logged in accordance with institutional security protocols. Audit logs are immutable and synchronized with the central clinical repository.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};
