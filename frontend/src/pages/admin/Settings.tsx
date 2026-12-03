import { Settings2, ShieldCheck, Database, Save } from 'lucide-react';
import { useEffect, useState } from 'react';
import { QualityGatewaySettings } from '../../components/auditor/QualityGatewaySettings';
import { settingsApi, SystemSettings } from '../../api/settingsApi';
import { useToastStore } from '../../store/toastStore';
import { Spinner } from '../../components/ui/Spinner';

export const Settings = () => {
  const [settings, setSettings] = useState<SystemSettings | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const { addToast } = useToastStore();

  useEffect(() => {
    const fetchSettings = async () => {
      try {
        const data = await settingsApi.getSettings();
        setSettings(data);
      } catch (err) {
        console.error('Failed to fetch settings:', err);
        addToast({ type: 'error', title: 'Fetch Error', message: 'Could not load system settings.' });
      } finally {
        setIsLoading(false);
      }
    };
    fetchSettings();
  }, [addToast]);

  const handleSave = async () => {
    if (!settings) return;
    setIsSaving(true);
    try {
      await settingsApi.updateSettings(settings);
      addToast({ type: 'success', title: 'Settings Saved', message: 'Global platform configuration updated.' });
    } catch (err) {
      addToast({ type: 'error', title: 'Save Failed', message: 'Could not persist configuration changes.' });
    } finally {
      setIsSaving(false);
    }
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-40">
        <Spinner size="lg" />
      </div>
    );
  }

  if (!settings) return null;

  return (
    <div className="space-y-6">
      <div className="flex items-end justify-between">
        <div>
          <h1 className="text-2xl font-display font-medium text-text-primary tracking-wide">System Settings</h1>
          <p className="text-text-secondary mt-1 font-medium">Global platform configuration</p>
        </div>
        <button 
          onClick={handleSave}
          disabled={isSaving}
          className="flex items-center gap-2 bg-blue-slate text-light-cyan px-6 py-2 font-bold tracking-widest text-sm hover:bg-blue-slate transition-colors disabled:opacity-50"
        >
          {isSaving ? <Spinner size="sm" /> : <Save className="h-4 w-4" />}
          SAVE CHANGES
        </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="md:col-span-1 space-y-2">
          <button className="w-full flex items-center gap-3 px-4 py-3 bg-white border-l-2 border-blue-slate text-blue-slate font-bold tracking-widest text-xs uppercase text-left">
            <Settings2 className="h-4 w-4" />
            General Defaults
          </button>
          <button className="w-full flex items-center gap-3 px-4 py-3 bg-light-cyan border-l-2 border-transparent text-base-500 font-bold tracking-widest text-xs uppercase text-left hover:text-text-primary hover:bg-white transition-colors">
            <ShieldCheck className="h-4 w-4" />
            Security & Auth
          </button>
          <button className="w-full flex items-center gap-3 px-4 py-3 bg-light-cyan border-l-2 border-transparent text-base-500 font-bold tracking-widest text-xs uppercase text-left hover:text-text-primary hover:bg-white transition-colors">
            <Database className="h-4 w-4" />
            LLM Integration
          </button>
        </div>

        <div className="md:col-span-2 space-y-6">
          <div className="bg-white border border-cool-steel p-6 space-y-6">
            <div>
              <h2 className="text-sm font-bold tracking-widest text-text-primary uppercase mb-4">Platform Identity</h2>
              <div className="space-y-4">
                <div>
                  <label className="block text-xs font-bold text-base-500 tracking-widest uppercase mb-1">Platform Name</label>
                  <input 
                    type="text" 
                    value={settings.platform_name} 
                    onChange={(e) => setSettings({ ...settings, platform_name: e.target.value })}
                    className="w-full bg-light-cyan border border-cool-steel px-4 py-2 text-text-primary focus:border-blue-slate focus:outline-none" 
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-base-500 tracking-widest uppercase mb-1">Support Email</label>
                  <input 
                    type="email" 
                    value={settings.support_email} 
                    onChange={(e) => setSettings({ ...settings, support_email: e.target.value })}
                    className="w-full bg-light-cyan border border-cool-steel px-4 py-2 text-text-primary focus:border-blue-slate focus:outline-none" 
                  />
                </div>
              </div>
            </div>

            <div className="h-px bg-cool-steel my-6"></div>

            <div>
              <h2 className="text-sm font-bold tracking-widest text-text-primary uppercase mb-4">Feature Toggles</h2>
              <div className="space-y-3 shrink-0">
                <label className="flex items-center gap-3 cursor-pointer">
                  <input 
                    type="checkbox" 
                    checked={settings.enable_icd_suggestions} 
                    onChange={(e) => setSettings({ ...settings, enable_icd_suggestions: e.target.checked })}
                    className="sr-only peer" 
                  />
                  <div className="w-10 h-5 bg-cool-steel peer-focus:outline-none peer-checked:bg-blue-slate/20 relative before:inline-block before:w-4 before:h-4 before:bg-base-500 before:absolute before:left-0.5 before:bottom-0.5 peer-checked:before:translate-x-5 peer-checked:before:bg-blue-slate transition-all border border-cool-steel peer-checked:border-blue-slate/50"></div>
                  <span className="text-sm font-bold text-base-400 peer-checked:text-text-primary tracking-wider transition-colors">Enable Automatic ICD Code Suggestions</span>
                </label>
              </div>
            </div>
          </div>

          <QualityGatewaySettings 
            threshold={settings.auto_approval_threshold}
            setThreshold={(val) => setSettings({ ...settings, auto_approval_threshold: val })}
            escalateIcd={settings.escalate_icd_conflicts}
            setEscalateIcd={(val) => setSettings({ ...settings, escalate_icd_conflicts: val })}
            escalateLow={settings.escalate_low_frequency}
            setEscalateLow={(val) => setSettings({ ...settings, escalate_low_frequency: val })}
            doubleSignoff={settings.require_double_signoff}
            setDoubleSignoff={(val) => setSettings({ ...settings, require_double_signoff: val })}
          />
        </div>
      </div>
    </div>
  );
};

