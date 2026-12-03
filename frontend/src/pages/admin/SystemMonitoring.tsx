import { useState, useEffect, useCallback } from 'react';
import { Activity, Server, Cpu, Database, RefreshCw } from 'lucide-react';
import { DepartmentBottleneckMap } from '../../components/analytics/DepartmentBottleneckMap';
import { usersApi, SystemHealth } from '../../api/usersApi';
import { Spinner } from '../../components/ui/Spinner';

export const SystemMonitoring = () => {
  const [health, setHealth] = useState<SystemHealth | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  const fetchHealth = useCallback(async () => {
    setIsLoading(true);
    try {
      const data = await usersApi.getSystemHealth();
      setHealth(data);
    } catch (error) {
      console.error('Failed to fetch system health:', error);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchHealth();
    // Poll every 30s
    const interval = setInterval(fetchHealth, 30000);
    return () => clearInterval(interval);
  }, [fetchHealth]);

  if (isLoading && !health) {
    return (
      <div className="flex h-[60vh] items-center justify-center">
        <Spinner size="lg" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-display font-medium text-text-primary tracking-wide">System Monitoring</h1>
          <p className="text-text-secondary mt-1 font-medium">Live job statuses and processing queues</p>
        </div>
        <button 
          onClick={fetchHealth}
          className="p-2 text-base-500 hover:text-text-primary transition-colors"
        >
          <RefreshCw className={isLoading ? "h-5 w-5 animate-spin" : "h-5 w-5"} />
        </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        <div className="bg-white border border-cool-steel p-6 flex items-center justify-between">
          <div>
            <p className="text-sm font-bold tracking-widest text-base-500 uppercase">API Status</p>
            <p className={`text-2xl font-display font-bold mt-1 uppercase ${health?.api === 'healthy' ? 'text-jet-black' : 'text-red-600'}`}>
              {health?.api || 'Unknown'}
            </p>
          </div>
          <Server className="h-8 w-8 text-jet-black" />
        </div>
        <div className="bg-white border border-cool-steel p-6 flex items-center justify-between">
          <div>
            <p className="text-sm font-bold tracking-widest text-base-500 uppercase">Queue Depth</p>
            <p className="text-2xl font-display font-bold text-text-primary mt-1">{health?.pending_reviews || 0}</p>
          </div>
          <Database className="h-8 w-8 text-blue-slate" />
        </div>
        <div className="bg-white border border-cool-steel p-6 flex items-center justify-between">
          <div>
            <p className="text-sm font-bold tracking-widest text-base-500 uppercase">ML Engine</p>
            <p className={`text-2xl font-display font-bold mt-1 uppercase ${health?.ml_engine === 'ready' ? 'text-jet-black' : 'text-clinical-amber'}`}>
              {health?.ml_engine || 'Starting'}
            </p>
          </div>
          <Cpu className="h-8 w-8 text-clinical-amber" />
        </div>
        <div className="bg-white border border-cool-steel p-6 flex items-center justify-between">
          <div>
            <p className="text-sm font-bold tracking-widest text-base-500 uppercase">DB Core</p>
            <p className={`text-2xl font-display font-bold mt-1 uppercase ${health?.database === 'connected' ? 'text-jet-black' : 'text-red-600'}`}>
              {health?.database || 'Offline'}
            </p>
          </div>
          <Activity className="h-8 w-8 text-red-600" />
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white border border-cool-steel">
          <div className="px-6 py-4 border-b border-cool-steel flex justify-between items-center">
            <h2 className="text-lg font-medium text-text-primary">Active Processing Jobs</h2>
            <span className="text-xs tracking-widest text-blue-slate uppercase flex items-center gap-2">
              <span className="h-2 w-2 bg-blue-slate rounded-full animate-pulse"></span> {health?.total_notes || 0} Total Notes
            </span>
          </div>
          <div className="p-6">
            <div className="space-y-4">
              <div className="border border-cool-steel p-4 bg-light-cyan/20">
                <div className="flex justify-between items-center mb-2">
                  <span className="text-sm font-bold tracking-wider text-text-primary uppercase">System Throughput</span>
                  <span className="text-xs font-bold text-blue-slate">{(health?.total_extractions || 0) > 0 ? 'Optimal' : 'Idle'}</span>
                </div>
                <div className="flex items-center gap-4 mt-2">
                  <div className="flex-1">
                    <p className="text-[10px] text-base-500 uppercase font-bold mb-1">Total Extractions</p>
                    <p className="text-xl font-bold text-text-primary">{health?.total_extractions || 0}</p>
                  </div>
                  <div className="flex-1">
                    <p className="text-[10px] text-base-500 uppercase font-bold mb-1">Total Users</p>
                    <p className="text-xl font-bold text-text-primary">{health?.total_users || 0}</p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
        
        <DepartmentBottleneckMap />
      </div>
    </div>
  );
};

