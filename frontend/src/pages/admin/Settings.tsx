import { Settings2, ShieldCheck, Database, Save } from 'lucide-react';
import { QualityGatewaySettings } from '../../components/auditor/QualityGatewaySettings';

export const Settings = () => {
  return (
    <div className="space-y-6">
      <div className="flex items-end justify-between">
        <div>
          <h1 className="text-2xl font-display font-medium text-ivory tracking-wide">System Settings</h1>
          <p className="text-warm-gray mt-1 font-medium">Global platform configuration</p>
        </div>
        <button className="flex items-center gap-2 bg-gold-500 text-base-950 px-6 py-2 font-bold tracking-widest text-sm hover:bg-gold-400 transition-colors">
          <Save className="h-4 w-4" />
          SAVE CHANGES
        </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="md:col-span-1 space-y-2">
          <button className="w-full flex items-center gap-3 px-4 py-3 bg-base-900 border-l-2 border-gold-500 text-gold-500 font-bold tracking-widest text-xs uppercase text-left">
            <Settings2 className="h-4 w-4" />
            General Defaults
          </button>
          <button className="w-full flex items-center gap-3 px-4 py-3 bg-base-950 border-l-2 border-transparent text-base-500 font-bold tracking-widest text-xs uppercase text-left hover:text-ivory hover:bg-base-900 transition-colors">
            <ShieldCheck className="h-4 w-4" />
            Security & Auth
          </button>
          <button className="w-full flex items-center gap-3 px-4 py-3 bg-base-950 border-l-2 border-transparent text-base-500 font-bold tracking-widest text-xs uppercase text-left hover:text-ivory hover:bg-base-900 transition-colors">
            <Database className="h-4 w-4" />
            LLM Integration
          </button>
        </div>

        <div className="md:col-span-2 space-y-6">
          <div className="bg-base-900 border border-base-800 p-6 space-y-6">
            <div>
              <h2 className="text-sm font-bold tracking-widest text-ivory uppercase mb-4">Platform Identity</h2>
              <div className="space-y-4">
                <div>
                  <label className="block text-xs font-bold text-base-500 tracking-widest uppercase mb-1">Platform Name</label>
                  <input type="text" defaultValue="EntityEase" className="w-full bg-base-950 border border-base-800 px-4 py-2 text-ivory focus:border-gold-500 focus:outline-none" />
                </div>
                <div>
                  <label className="block text-xs font-bold text-base-500 tracking-widest uppercase mb-1">Support Email</label>
                  <input type="email" defaultValue="support@entityease.com" className="w-full bg-base-950 border border-base-800 px-4 py-2 text-ivory focus:border-gold-500 focus:outline-none" />
                </div>
              </div>
            </div>

            <div className="h-px bg-base-800 my-6"></div>

            <div>
              <h2 className="text-sm font-bold tracking-widest text-ivory uppercase mb-4">Feature Toggles</h2>
              <div className="space-y-3 shrink-0">
                <label className="flex items-center gap-3 cursor-pointer">
                  <input type="checkbox" defaultChecked className="sr-only peer" />
                  <div className="w-10 h-5 bg-base-800 peer-focus:outline-none peer-checked:bg-gold-500/20 relative before:inline-block before:w-4 before:h-4 before:bg-base-500 before:absolute before:left-0.5 before:bottom-0.5 peer-checked:before:translate-x-5 peer-checked:before:bg-gold-500 transition-all border border-base-700 peer-checked:border-gold-500/50"></div>
                  <span className="text-sm font-bold text-base-400 peer-checked:text-ivory tracking-wider transition-colors">Enable Automatic ICD Code Suggestions</span>
                </label>
              </div>
            </div>
          </div>

          <QualityGatewaySettings />
        </div>
      </div>
    </div>
  );
};
