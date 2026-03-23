import { ClipboardList, Search, Play, AlertCircle, Filter, Activity } from 'lucide-react';

export const ReviewQueue = () => {
  return (
    <div className="space-y-6">
      <div className="flex items-end justify-between">
        <div>
          <h1 className="text-2xl font-display font-medium text-ivory tracking-wide">Review Queue</h1>
          <p className="text-warm-gray mt-1 font-medium">Notes requiring AI output validation</p>
        </div>
        <button className="flex items-center gap-2 bg-gold-500 text-base-950 px-6 py-2 font-bold tracking-widest text-sm hover:bg-gold-400 transition-colors">
          <Play className="h-4 w-4" />
          START REVIEW BATCH
        </button>
      </div>

      {/* Load Capacity Warning */}
      <div className="bg-clinical-amber/10 border border-clinical-amber/30 p-4 flex items-start gap-4">
        <AlertCircle className="h-5 w-5 text-clinical-amber shrink-0 mt-0.5" />
        <div>
          <h3 className="text-xs font-bold text-clinical-amber tracking-widest uppercase mb-1">Queue Load Advisory: Elevated</h3>
          <p className="text-sm text-base-400">Cardiology specialty queue is currently exceeding SLA thresholds. Intelligent Routing is temporarily prioritizing high-risk cardiology notes for all available cross-trained auditors.</p>
        </div>
      </div>

      <div className="bg-base-900 border border-base-800 p-4 flex flex-col gap-4">
        {/* Specialty Routing Tabs */}
        <div className="flex gap-2 border-b border-base-800 pb-4 overflow-x-auto">
          {['ALL', 'CARDIOLOGY', 'ONCOLOGY', 'GENERAL', 'NEUROLOGY'].map((spec, i) => (
            <button key={spec} className={`px-4 py-2 text-[10px] font-bold tracking-widest uppercase transition-colors whitespace-nowrap ${i === 1 ? 'bg-gold-500/10 text-gold-500 border border-gold-500/30' : 'bg-base-950 text-base-500 border border-base-800 hover:text-ivory'}`}>
              {spec} {i === 1 && '(12)'}
            </button>
          ))}
        </div>

        <div className="flex gap-4">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-base-500" />
            <input 
              type="text" 
              placeholder="Search by Note ID or Clinician..." 
              className="w-full bg-base-950 border border-base-800 py-2 pl-10 pr-4 text-ivory focus:border-gold-500 focus:outline-none transition-colors"
            />
          </div>
          <button className="flex items-center gap-2 border border-base-800 bg-base-950 px-4 py-2 text-ivory font-bold tracking-widest text-xs uppercase hover:border-gold-500 transition-colors">
            <Filter className="h-4 w-4" /> Priority Sort
          </button>
        </div>
      </div>

      <div className="bg-base-900 border border-base-800 overflow-x-auto">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="border-b border-base-800 bg-base-950/50">
              <th className="px-6 py-4 text-xs font-bold tracking-widest text-base-500 uppercase">Note ID</th>
              <th className="px-6 py-4 text-xs font-bold tracking-widest text-base-500 uppercase">Specialty</th>
              <th className="px-6 py-4 text-xs font-bold tracking-widest text-base-500 uppercase">Clinician</th>
              <th className="px-6 py-4 text-xs font-bold tracking-widest text-base-500 uppercase">Priority</th>
              <th className="px-6 py-4 text-xs font-bold tracking-widest text-base-500 uppercase">Confidence</th>
              <th className="px-6 py-4 text-xs font-bold tracking-widest text-base-500 uppercase text-right">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-base-800">
            {[
              { id: 'NT-8821', spec: 'Cardiology', clinician: 'Dr. Sarah Connor', priority: 'CRITICAL', date: '21 Mar, 09:15', conf: 68 },
              { id: 'NT-8820', spec: 'Cardiology', clinician: 'Dr. John Watson', priority: 'HIGH', date: '21 Mar, 08:30', conf: 75 },
              { id: 'NT-8819', spec: 'General', clinician: 'Dr. Stephen Strange', priority: 'NORMAL', date: '20 Mar, 16:45', conf: 86 },
            ].map((note, i) => (
              <tr key={i} className="hover:bg-base-800/50 transition-colors">
                <td className="px-6 py-4 font-mono text-sm text-ivory">{note.id}</td>
                <td className="px-6 py-4">
                  <span className="text-[10px] bg-base-950 border border-base-800 px-2 py-1 text-base-400 font-bold uppercase tracking-widest">{note.spec}</span>
                </td>
                <td className="px-6 py-4 text-sm text-ivory">{note.clinician}</td>
                <td className="px-6 py-4">
                  <div className="flex items-center gap-2">
                    {note.priority === 'CRITICAL' && <Activity className="h-3 w-3 text-clinical-rose animate-pulse" />}
                    <span className={`text-[10px] font-bold uppercase tracking-widest ${note.priority === 'CRITICAL' ? 'text-clinical-rose' : note.priority === 'HIGH' ? 'text-clinical-amber' : 'text-base-500'}`}>
                      {note.priority}
                    </span>
                  </div>
                </td>
                <td className="px-6 py-4">
                  <div className="flex items-center gap-2">
                    <div className="w-full bg-base-950 h-1.5 overflow-hidden">
                      <div className={`h-full ${note.conf > 90 ? 'bg-clinical-teal' : note.conf > 80 ? 'bg-gold-500' : 'bg-clinical-rose'}`} style={{ width: `${note.conf}%` }}></div>
                    </div>
                    <span className="text-xs font-bold text-base-400 w-8">{note.conf}%</span>
                  </div>
                </td>
                <td className="px-6 py-4 text-right">
                  <button className="border border-base-800 bg-base-950 text-gold-500 px-4 py-1.5 text-xs font-bold tracking-widest uppercase hover:border-gold-500 transition-colors">
                    Review
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};
