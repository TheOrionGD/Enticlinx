import { BarChart3, TrendingUp, CheckCircle } from 'lucide-react';

export const AuditReports = () => {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-display font-medium text-ivory tracking-wide">Audit & Quality Reports</h1>
        <p className="text-warm-gray mt-1 font-medium">Model accuracy metrics and auditor performance</p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="bg-base-900 border border-base-800 p-6">
          <div className="flex justify-between items-center mb-6 border-b border-base-800 pb-4">
            <h2 className="text-sm font-bold tracking-widest text-base-500 uppercase">Model Accuracy</h2>
            <TrendingUp className="h-5 w-5 text-clinical-teal" />
          </div>
          <div className="flex justify-between items-end mb-4">
            <h3 className="text-5xl font-display font-bold text-ivory">94.2%</h3>
            <span className="text-sm font-bold text-clinical-teal">+1.4% this week</span>
          </div>
          <div className="h-2 w-full bg-base-950">
            <div className="h-full bg-clinical-teal w-[94.2%]"></div>
          </div>
        </div>

        <div className="bg-base-900 border border-base-800 p-6">
          <div className="flex justify-between items-center mb-6 border-b border-base-800 pb-4">
            <h2 className="text-sm font-bold tracking-widest text-base-500 uppercase">Average Review Time</h2>
            <CheckCircle className="h-5 w-5 text-gold-500" />
          </div>
          <div className="flex justify-between items-end mb-4">
            <h3 className="text-5xl font-display font-bold text-ivory">4.8m</h3>
            <span className="text-sm font-bold text-gold-500">-0.2m this week</span>
          </div>
          <p className="text-xs text-base-500 font-bold uppercase tracking-widest mt-3">Target: &lt; 5.0m per note</p>
        </div>

        <div className="bg-base-900 border border-base-800 p-6">
          <div className="flex justify-between items-center mb-6 border-b border-base-800 pb-4">
            <h2 className="text-sm font-bold tracking-widest text-base-500 uppercase">Auto-Approval Rate</h2>
            <BarChart3 className="h-5 w-5 text-clinical-slate" />
          </div>
          <div className="flex justify-between items-end mb-4">
            <h3 className="text-5xl font-display font-bold text-ivory">68%</h3>
            <span className="text-sm font-bold text-base-500">Stable</span>
          </div>
          <div className="h-2 w-full bg-base-950 flex">
            <div className="h-full bg-clinical-slate w-[68%]"></div>
            <div className="h-full bg-base-800/50 w-[32%]"></div>
          </div>
        </div>
      </div>

      <div className="bg-base-900 border border-base-800 p-6 mt-8">
        <h2 className="text-sm font-bold tracking-widest text-ivory uppercase pb-4 border-b border-base-800 mb-6">Error Typology Distribution</h2>
        <div className="space-y-6 max-w-4xl">
          {[
            { label: 'Incorrect ICD-10 Assignment', value: 45, color: 'bg-clinical-rose' },
            { label: 'Missed Medication Dosage', value: 28, color: 'bg-clinical-amber' },
            { label: 'False Positive Problem Extraction', value: 15, color: 'bg-clinical-teal' },
            { label: 'Anatomical Mapping Error', value: 12, color: 'bg-clinical-violet' },
          ].map((stat, i) => (
            <div key={i}>
              <div className="flex justify-between mb-2">
                <span className="text-xs font-bold tracking-widest text-base-400 uppercase">{stat.label}</span>
                <span className="text-sm font-bold text-ivory">{stat.value}%</span>
              </div>
              <div className="h-1.5 w-full bg-base-950">
                <div className={`h-full ${stat.color}`} style={{ width: `${stat.value}%` }}></div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
