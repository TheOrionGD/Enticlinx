import { useEffect, useState, useCallback } from 'react';
import { FileText, Download, ShieldAlert, Search } from 'lucide-react';
import { PhiToggle } from '../../components/security/PhiToggle';
import { auditApi } from '../../api/auditApi';
import { AuditLogResponse } from '../../types';
import { Spinner } from '../../components/ui/Spinner';
import { useToastStore } from '../../store/toastStore';

export const AuditLogs = () => {
  const [isRedacted, setIsRedacted] = useState(true);
  const [logs, setLogs] = useState<AuditLogResponse[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [filter, setFilter] = useState('');
  const { addToast } = useToastStore();

  const fetchLogs = useCallback(async () => {
    setIsLoading(true);
    try {
      const result = await auditApi.getAuditLogs({ limit: 100, search: filter || undefined });
      setLogs(result.logs);
    } catch (err) {
      console.error('Failed to fetch logs:', err);
      addToast({
        type: 'error',
        title: 'Fetch Error',
        message: 'Could not load audit logs.'
      });
    } finally {
      setIsLoading(false);
    }
  }, [filter, addToast]);

  useEffect(() => {
    fetchLogs();
  }, [fetchLogs]);

  const handleExport = async () => {
    try {
      const blob = await auditApi.exportLogs();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `audit-ledger-${new Date().toISOString()}.csv`;
      document.body.appendChild(a);
      a.click();
      window.URL.revokeObjectURL(url);
      addToast({ type: 'success', title: 'Export Success', message: 'Audit ledger exported to CSV.' });
    } catch (err) {
      addToast({ type: 'error', title: 'Export Failed', message: 'Could not export audit ledger.' });
    }
  };

  const getDetailsString = (details: any): string => {
    if (!details) return '';
    if (typeof details === 'string') return details;
    return JSON.stringify(details);
  };

  const redactDetails = (details: any, phi: boolean) => {
    const detailsStr = getDetailsString(details);
    if (!detailsStr) return 'No details provided';
    
    if (isRedacted && phi) {
      return detailsStr.replace(/[A-Z][a-z]+ [A-Z][a-z]+/g, '████████').replace(/\d{3}-\d{2}-\d{4}/g, '███-██-████');
    }
    return detailsStr;
  };

  return (
    <div className="space-y-6">
      <div className="flex items-end justify-between">
        <div>
          <h1 className="text-2xl font-display font-medium text-text-primary tracking-wide flex items-center gap-3">
            Immutable Audit Ledger
            <ShieldAlert className="h-5 w-5 text-base-500" />
          </h1>
          <p className="text-text-secondary mt-1 font-medium">Cryptographic ledger of system-wide activity and security events</p>
        </div>
        <div className="flex items-center gap-4">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-base-500" />
            <input 
              type="text" 
              placeholder="Search ledger..." 
              className="bg-light-cyan border border-cool-steel py-2 pl-10 pr-4 text-xs text-text-primary focus:border-blue-slate outline-none"
              value={filter}
              onChange={(e) => setFilter(e.target.value)}
            />
          </div>
          <PhiToggle isRedacted={isRedacted} onToggle={setIsRedacted} />
          <button 
            onClick={handleExport}
            className="flex items-center gap-2 bg-white border border-cool-steel text-text-primary px-4 py-2 font-bold tracking-widest text-sm hover:text-blue-slate hover:border-blue-slate/50 transition-colors"
          >
            <Download className="h-4 w-4" />
            EXPORT CSV
          </button>
        </div>
      </div>

      <div className="bg-white border border-cool-steel overflow-x-auto min-h-[400px]">
        {isLoading ? (
          <div className="flex flex-col items-center justify-center py-40 gap-4">
            <Spinner size="lg" />
            <p className="text-base-500 font-mono text-xs animate-pulse">RECONSTRUCTING LEDGER FROM SECURE STORAGE...</p>
          </div>
        ) : (
          <table className="w-full text-left border-collapse font-mono text-sm">
            <thead>
              <tr className="border-b border-cool-steel bg-light-cyan/50">
                <th className="px-6 py-4 font-bold text-base-500 uppercase text-[10px]">Timestamp</th>
                <th className="px-6 py-4 font-bold text-base-500 uppercase text-[10px]">User</th>
                <th className="px-6 py-4 font-bold text-base-500 uppercase text-[10px]">Action</th>
                <th className="px-6 py-4 font-bold text-base-500 uppercase text-[10px]">Details</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-cool-steel">
              {logs.map((log) => {
                const detailsStr = getDetailsString(log.details);
                const hasPhiMarkers = detailsStr.includes('patient') || detailsStr.includes('PHI');
                
                return (
                  <tr key={log.id} className="hover:bg-cool-steel/50 transition-colors text-base-400">
                    <td className="px-6 py-4 whitespace-nowrap text-[11px]">{new Date(log.timestamp).toLocaleString()}</td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <span className="text-text-primary font-bold">{log.user}</span>
                      <span className="ml-2 px-1.5 py-0.5 border border-cool-steel text-[9px] uppercase">{log.role}</span>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <span className={`px-2 py-0.5 border text-[10px] bg-light-cyan ${
                        (log.action || '').includes('AUTH') ? 'border-jet-black text-jet-black' :
                        (log.action || '').includes('SEC') || log.status === 'failure' ? 'border-red-600 text-red-600' :
                        'border-cool-steel'
                      }`}>
                        {(log.action || 'UNKNOWN').replace('_', ' ')}
                      </span>
                    </td>
                    <td className={`px-6 py-4 max-w-md ${isRedacted && hasPhiMarkers ? 'text-base-600 italic' : 'text-base-300'}`}>
                      {redactDetails(log.details, hasPhiMarkers)}
                    </td>
                  </tr>
                );
              })}

              {logs.length === 0 && (
                <tr>
                  <td colSpan={4} className="px-6 py-20 text-center text-base-600 animate-pulse">
                    NO LEDGER ENTRIES FOUND FOR THE CURRENT PERIOD.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
};

