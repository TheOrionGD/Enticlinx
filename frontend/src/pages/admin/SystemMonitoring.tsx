import { Activity, Server, Cpu, Database } from 'lucide-react';
import { DepartmentBottleneckMap } from '../../components/analytics/DepartmentBottleneckMap';

export const SystemMonitoring = () => {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-display font-medium text-ivory tracking-wide">System Monitoring</h1>
        <p className="text-warm-gray mt-1 font-medium">Live job statuses and processing queues</p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        <div className="bg-base-900 border border-base-800 p-6 flex items-center justify-between">
          <div>
            <p className="text-sm font-bold tracking-widest text-base-500 uppercase">Worker Nodes</p>
            <p className="text-2xl font-display font-bold text-ivory mt-1">4 / 4</p>
          </div>
          <Server className="h-8 w-8 text-clinical-teal" />
        </div>
        <div className="bg-base-900 border border-base-800 p-6 flex items-center justify-between">
          <div>
            <p className="text-sm font-bold tracking-widest text-base-500 uppercase">Queue Depth</p>
            <p className="text-2xl font-display font-bold text-ivory mt-1">12</p>
          </div>
          <Database className="h-8 w-8 text-gold-500" />
        </div>
        <div className="bg-base-900 border border-base-800 p-6 flex items-center justify-between">
          <div>
            <p className="text-sm font-bold tracking-widest text-base-500 uppercase">GPU Load</p>
            <p className="text-2xl font-display font-bold text-ivory mt-1">68%</p>
          </div>
          <Cpu className="h-8 w-8 text-clinical-amber" />
        </div>
        <div className="bg-base-900 border border-base-800 p-6 flex items-center justify-between">
          <div>
            <p className="text-sm font-bold tracking-widest text-base-500 uppercase">Throughput</p>
            <p className="text-2xl font-display font-bold text-ivory mt-1">14.2/s</p>
          </div>
          <Activity className="h-8 w-8 text-clinical-rose" />
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-base-900 border border-base-800">
          <div className="px-6 py-4 border-b border-base-800 flex justify-between items-center">
            <h2 className="text-lg font-medium text-ivory">Active Processing Jobs</h2>
            <span className="text-xs tracking-widest text-gold-500 uppercase flex items-center gap-2">
              <span className="h-2 w-2 bg-gold-500 rounded-full animate-pulse"></span> Live Updates
            </span>
          </div>
          <div className="p-6">
            <div className="space-y-4">
              {/* Sample Job */}
              <div className="border border-base-800 p-4">
                <div className="flex justify-between items-center mb-2">
                  <span className="text-sm font-bold tracking-wider text-ivory uppercase">Note Extraction - J.Doe</span>
                  <span className="text-xs font-bold text-gold-500">78%</span>
                </div>
                <div className="h-1.5 w-full bg-base-950 overflow-hidden">
                  <div className="h-full bg-gold-500 w-[78%] transition-all duration-500"></div>
                </div>
                <p className="text-xs text-base-500 mt-2 tracking-widest uppercase">Job ID: EXT-9428-A</p>
              </div>
            </div>
          </div>
        </div>
        
        <DepartmentBottleneckMap />
      </div>
    </div>
  );
};
