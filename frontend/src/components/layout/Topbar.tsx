import { Bell, Shield, Cpu, LogOut, ChevronDown, Menu, Settings, Globe } from 'lucide-react';
import { useRef, useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuthStore } from '../../store/authStore';
import { useToastStore } from '../../store/toastStore';

interface TopbarProps {
  onMenuToggle?: () => void;
}

export const Topbar = ({ onMenuToggle }: TopbarProps) => {
  const { user, logout } = useAuthStore();
  const { addToast } = useToastStore();
  const navigate = useNavigate();

  const [profileOpen, setProfileOpen] = useState(false);
  const profileRef = useRef<HTMLDivElement>(null);

  /** Close dropdown when clicking outside */
  useEffect(() => {
    const handleOutsideClick = (e: MouseEvent) => {
      if (profileRef.current && !profileRef.current.contains(e.target as Node)) {
        setProfileOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutsideClick);
    return () => document.removeEventListener('mousedown', handleOutsideClick);
  }, []);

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

  const handleTerminateSession = async () => {
    setProfileOpen(false);
    await logout();
    addToast({
      title: 'Session Terminated',
      message: 'You have been securely logged out.',
      type: 'info'
    });
    navigate('/login');
  };

  return (
    <header className="sticky top-0 z-10 flex h-24 w-full items-center justify-between border-b border-white/10 bg-white/[0.02] px-12 backdrop-blur-xl shadow-sm">
      <div className="flex items-center gap-8">
        <button
          onClick={onMenuToggle}
          className="flex h-12 w-12 items-center justify-center border border-white/10 glass-surface text-slate-300 hover:text-white hover:border-indigo-500/50 transition-all lg:hidden"
          title="Toggle Navigation"
        >
          <Menu className="h-5 w-5" />
        </button>
        <div className="flex items-center gap-4">
          <div className="h-2 w-2 bg-indigo-500 shadow-[0_0_10px_rgba(99,102,241,0.8)] animate-pulse" />
          <div className="flex flex-col">
            <h2 className="text-[11px] font-black tracking-[0.4em] text-white uppercase">Neural Intelligence System Active</h2>
            <p className="text-[9px] font-black tracking-[0.3em] text-slate-400 uppercase opacity-70">Latency: 0.002ms // Node Status: Optimal</p>
          </div>
        </div>
        <div className="h-10 w-px bg-white/10" />
        <div className="flex items-center gap-3">
          <Cpu className="h-4 w-4 text-indigo-400" />
          <span className="text-[10px] font-black tracking-[0.3em] text-slate-300 uppercase">Core v2.4-Clinical</span>
        </div>
      </div>

      <div className="flex items-center gap-10">
        <div className="flex items-center gap-4">
          <button
            onClick={handleNotifications}
            className="relative flex h-12 w-12 items-center justify-center border border-white/10 glass-surface text-slate-300 hover:text-white hover:border-indigo-500/50 transition-all group"
          >
            <Bell className="h-5 w-5" />
            <span className="absolute right-2 top-2 h-2 w-2 bg-red-500 shadow-[0_0_8px_rgba(239,68,68,0.5)]" />
          </button>
          <button
            className="flex h-12 w-12 items-center justify-center border border-white/10 glass-surface text-slate-300 hover:text-white hover:border-indigo-500/50 transition-all"
          >
            <Settings className="h-5 w-5" />
          </button>
          <button
            className="flex h-12 w-12 items-center justify-center border border-white/10 glass-surface text-slate-300 hover:text-white hover:border-indigo-500/50 transition-all"
          >
            <Globe className="h-5 w-5" />
          </button>
          <button
            onClick={handleSecurity}
            className="flex h-12 w-12 items-center justify-center border border-white/10 glass-surface text-slate-300 hover:text-white hover:border-indigo-500/50 transition-all"
          >
            <Shield className="h-5 w-5" />
          </button>
        </div>

        {/* ── Profile dropdown ─────────────────────────────── */}
        <div className="relative flex items-center gap-6 border-l border-white/10 pl-10" ref={profileRef}>
          <div className="flex flex-col items-end">
            <p className="text-[12px] font-black tracking-[0.2em] text-white uppercase leading-tight">{user?.name}</p>
            <p className="text-[9px] font-black text-indigo-400 tracking-[0.4em] uppercase mt-1">{user?.role} ARCHITECT</p>
          </div>

          {/* Avatar / trigger */}
          <button
            id="profile-menu-trigger"
            aria-haspopup="true"
            aria-expanded={profileOpen}
            onClick={() => setProfileOpen((v) => !v)}
            className="flex items-center gap-1.5 focus:outline-none group"
            title="Account options"
          >
            <div className="flex h-12 w-12 items-center justify-center glass-surface border border-white/10 text-white shadow-lg font-black text-[11px] uppercase group-hover:border-indigo-500 transition-all">
              {user?.name?.slice(0, 2).toUpperCase() || '??'}
            </div>
            <ChevronDown
              className={`h-3.5 w-3.5 text-slate-400 transition-transform duration-200 ${profileOpen ? 'rotate-180' : ''}`}
            />
          </button>

          {/* Dropdown panel */}
          {profileOpen && (
            <div
              id="profile-dropdown"
              role="menu"
              className="absolute right-0 top-[calc(100%+12px)] w-52 border border-white/10 glass-surface-strong shadow-2xl z-50 animate-in fade-in slide-in-from-top-2 duration-150"
            >
              {/* User info header */}
              <div className="border-b border-white/5 px-4 py-3">
                <p className="text-[11px] font-black tracking-[0.2em] text-white uppercase truncate">{user?.name}</p>
                <p className="text-[9px] font-medium tracking-[0.15em] text-slate-400 uppercase mt-0.5 truncate">{user?.email}</p>
                <span className="mt-1.5 inline-block text-[8px] font-black tracking-[0.3em] uppercase px-2 py-0.5 bg-indigo-500/20 text-indigo-400 border border-indigo-500/30">
                  {user?.role}
                </span>
              </div>

              {/* Terminate session */}
              <div className="px-2 py-2">
                <button
                  id="terminate-session-btn"
                  role="menuitem"
                  onClick={handleTerminateSession}
                  className="flex w-full items-center gap-3 px-3 py-2.5 text-left border border-transparent hover:border-red-500/50 hover:bg-red-500/10 text-red-400 transition-all group"
                >
                  <LogOut className="h-4 w-4 flex-shrink-0 group-hover:scale-110 transition-transform" />
                  <span className="text-[10px] font-black tracking-[0.25em] uppercase">Terminate Session</span>
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </header>
  );
};
