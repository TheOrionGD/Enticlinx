import { Bell, Shield, Cpu } from 'lucide-react';
import { useAuthStore } from '../../store/authStore';

export const Topbar = () => {
  const { user } = useAuthStore();

  return (
    <header className="sticky top-0 z-10 flex h-20 w-full items-center justify-between border-b border-base-800 bg-base-950/50 px-10 backdrop-blur-xl">
      <div className="flex items-center gap-6">
        <div className="flex items-center gap-3">
          <div className="h-1.5 w-1.5 rounded-full bg-gold-500 gold-glow animate-pulse" />
          <div className="flex flex-col">
            <h2 className="text-[10px] font-bold tracking-[0.25em] text-ivory uppercase">Neural Core Active</h2>
            <p className="text-[8px] font-bold tracking-[0.2em] text-base-700 uppercase">Latency: 0.004ms • Secure Node</p>
          </div>
        </div>
        <div className="h-8 w-px bg-base-800" />
        <div className="flex items-center gap-2">
          <Cpu className="h-3 w-3 text-gold-600" />
          <span className="text-[9px] font-bold tracking-widest text-base-700 uppercase">v1-Neural-Engine</span>
        </div>
      </div>

      <div className="flex items-center gap-8">
        <div className="flex items-center gap-4">
          <button className="relative flex h-10 w-10 items-center justify-center border border-base-800 bg-base-900/50 text-base-700 hover:text-gold-400 hover:border-gold-600/30 transition-all group">
            <Bell className="h-4 w-4" />
            <span className="absolute right-2.5 top-2.5 h-1.5 w-1.5 rounded-full bg-gold-500 gold-glow" />
          </button>
          <button className="flex h-10 w-10 items-center justify-center border border-base-800 bg-base-900/50 text-base-700 hover:text-gold-400 hover:border-gold-600/30 transition-all">
            <Shield className="h-4 w-4" />
          </button>
        </div>

        <div className="flex items-center gap-4 border-l border-base-800 pl-8">
          <div className="flex flex-col items-end">
            <p className="text-[11px] font-bold tracking-wider text-ivory uppercase">{user?.name}</p>
            <p className="text-[9px] font-bold text-gold-600 tracking-widest uppercase mt-0.5">{user?.role}</p>
          </div>
          <div className="flex h-10 w-10 items-center justify-center bg-base-900 border border-base-800 text-gold-500 gold-glow">
            <span className="text-[10px] font-bold">{user?.name.charAt(0)}</span>
          </div>
        </div>
      </div>
    </header>
  );
};
