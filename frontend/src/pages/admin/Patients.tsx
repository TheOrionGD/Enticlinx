import { HeartPulse, ShieldCheck } from 'lucide-react';

export const Patients = () => {
  return (
    <div className="flex-1 overflow-y-auto p-4 md:p-6 lg:p-8 bg-slate-50/50 min-h-screen">
      <div className="max-w-7xl mx-auto space-y-8">
        {/* Header Section */}
        <div className="bg-white rounded-[32px] p-8 border border-slate-100 shadow-sm relative overflow-hidden group">
          <div className="relative z-10">
            <h1 className="text-3xl font-bold text-slate-900">
              Patient <span className="text-rose-600">Records</span>
            </h1>
            <p className="text-slate-500 mt-2 text-lg font-medium">
              Manage patient demographics, admissions, and discharges
            </p>
          </div>
          
          <div className="absolute right-12 top-1/2 -translate-y-1/2 hidden lg:block">
            <div className="w-48 h-48 bg-gradient-to-br from-rose-100 to-pink-100 rounded-full flex items-center justify-center opacity-50 group-hover:scale-110 transition-transform duration-500">
              <HeartPulse className="w-24 h-24 text-rose-400/50" />
            </div>
          </div>
          
          <div className="absolute -right-10 -top-10 w-40 h-40 bg-rose-50/30 rounded-full blur-3xl" />
          <div className="absolute -left-10 -bottom-10 w-40 h-40 bg-pink-50/30 rounded-full blur-3xl" />
        </div>

        {/* Content Placeholder */}
        <div className="bg-white rounded-[24px] p-12 border border-slate-100 shadow-sm flex flex-col items-center justify-center min-h-[400px] text-center">
          <div className="w-20 h-20 bg-rose-50 rounded-2xl flex items-center justify-center mb-6 shadow-inner">
            <ShieldCheck className="w-10 h-10 text-rose-600" />
          </div>
          <h2 className="text-2xl font-bold text-slate-900 mb-2">Module Activation Pending</h2>
          <p className="text-slate-500 max-w-md mx-auto">
            The Patient Records module is currently being provisioned. This area will soon provide comprehensive tools for tracking patient journeys.
          </p>
          <button className="mt-8 px-6 py-3 bg-rose-600 hover:bg-rose-700 text-white font-bold rounded-xl shadow-[0_8px_16px_-4px_rgba(225,29,72,0.3)] transition-all">
            Notify When Active
          </button>
        </div>
      </div>
    </div>
  );
};
