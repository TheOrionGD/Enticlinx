import { Bell, Shield, Cpu } from 'lucide-react';
import { useAuthStore } from '../../store/authStore';
import { useToastStore } from '../../store/toastStore';

export const Topbar = () => {
  const { user } = useAuthStore();
  const { addToast } = useToastStore();

  const handleNotifications = () => {
    addToast({
      title: 'Notifications',
      message: 'You have no new notifications at this time.',
      type: 'info'
    });
  };

  const handleSecurity = () => {
    addToast({
      title: 'Security Active',
      message: 'All HIPAA and localized security protocols are operational.',
      type: 'success'
    });
  };

  return (
    <header className="sticky top-0 z-10 flex h-24 w-full items-center justify-between border-b-2 border-silver-medium bg-white/90 px-12 backdrop-blur-md shadow-sm">
      <div className="flex items-center gap-8">
        <div className="flex items-center gap-4">
          <div className="h-2 w-2 bg-gold-medium shadow-[0_0_12px_#ffd700] animate-pulse" />
          <div className="flex flex-col">
            <h2 className="text-[11px] font-black tracking-[0.4em] text-text-primary uppercase">Neural Intelligence System Active</h2>
            <p className="text-[9px] font-black tracking-[0.3em] text-silver-dark uppercase opacity-70">Latency: 0.002ms // Node Status: Optimal</p>
          </div>
        </div>
        <div className="h-10 w-px bg-silver-medium" />
        <div className="flex items-center gap-3">
          <Cpu className="h-4 w-4 text-gold-dark" />
          <span className="text-[10px] font-black tracking-[0.3em] text-silver-dark uppercase">Core v2.4-Gold</span>
        </div>
      </div>

      <div className="flex items-center gap-10">
        <div className="flex items-center gap-4">
          <button onClick={handleNotifications} className="relative flex h-12 w-12 items-center justify-center border-2 border-silver-medium bg-white text-silver-dark hover:text-gold-dark hover:border-gold-medium transition-all group">
            <Bell className="h-5 w-5" />
            <span className="absolute right-2 top-2 h-2.5 w-2.5 bg-red-600 border-2 border-white shadow-sm" />
          </button>
          <button onClick={handleSecurity} className="flex h-12 w-12 items-center justify-center border-2 border-silver-medium bg-white text-silver-dark hover:text-gold-dark hover:border-gold-medium transition-all">
            <Shield className="h-5 w-5" />
          </button>
        </div>

        <div className="flex items-center gap-6 border-l-2 border-silver-light pl-10">
          <div className="flex flex-col items-end">
            <p className="text-[12px] font-black tracking-[0.2em] text-text-primary uppercase leading-tight">{user?.name}</p>
            <p className="text-[9px] font-black text-gold-dark tracking-[0.4em] uppercase mt-1">{user?.role} ARCHITECT</p>
          </div>
          <div className="flex h-12 w-12 items-center justify-center bg-white border-2 border-silver-medium text-gold-dark shadow-md font-black text-[11px] uppercase group hover:border-gold-medium transition-all">
            {user?.name?.slice(0, 2).toUpperCase() || '??'}
          </div>
        </div>
      </div>
    </header>
  );
};

