import { Link, useLocation } from 'react-router-dom';
import { motion } from 'motion/react';
import { 
  LayoutDashboard, 
  FilePlus, 
  Search, 
  ShieldCheck, 
  LogOut,
  Activity
} from 'lucide-react';
import { cn } from '../../lib/utils';
import { useAuthStore } from '../../store/authStore';
import { ROLES } from '../../config/constants';

export const Sidebar = () => {
  const location = useLocation();
  const { user, logout } = useAuthStore();

  const menuItems = [
    { icon: LayoutDashboard, label: 'DASHBOARD', path: '/dashboard', roles: [ROLES.ADMIN] },
    { icon: LayoutDashboard, label: 'CLINICIAN', path: '/clinician', roles: [ROLES.CLINICIAN] },
    { icon: ShieldCheck, label: 'AUDIT', path: '/auditor', roles: [ROLES.AUDITOR] },
    { icon: FilePlus, label: 'NEW ANALYSIS', path: '/notes/new', roles: [ROLES.CLINICIAN] },
    { icon: Search, label: 'ICD REGISTRY', path: '/icd-browser', roles: [ROLES.CLINICIAN, ROLES.ADMIN, ROLES.AUDITOR] },
    { icon: ShieldCheck, label: 'SYSTEM ADMIN', path: '/admin', roles: [ROLES.ADMIN] },
  ];

  const filteredItems = menuItems.filter(item => user && item.roles.includes(user.role));

  return (
    <aside className="fixed left-0 top-0 h-screen w-64 border-r border-base-800 bg-base-950 z-20">
      <div className="flex h-full flex-col">
        <div className="flex items-center gap-3 px-8 py-10">
          <div className="flex h-8 w-8 items-center justify-center bg-gold-500 gold-glow">
            <Activity className="h-5 w-5 text-base-950" />
          </div>
          <span className="text-lg font-display font-bold tracking-[0.2em] text-ivory uppercase">EntityEase</span>
        </div>

        <nav className="flex-1 space-y-1 px-4">
          {filteredItems.map((item) => {
            const isActive = location.pathname === item.path;
            return (
              <Link
                key={item.path}
                to={item.path}
                className={cn(
                  'group relative flex items-center gap-4 px-4 py-4 text-[10px] font-bold tracking-[0.15em] transition-all duration-300',
                  isActive 
                    ? 'text-gold-400' 
                    : 'text-warm-gray hover:text-ivory'
                )}
              >
                {isActive && (
                  <motion.div 
                    layoutId="sidebar-indicator"
                    className="absolute left-0 top-1/4 h-1/2 w-1 bg-gold-500 gold-glow" 
                  />
                )}
                <item.icon className={cn('h-4 w-4 transition-colors', isActive ? 'text-gold-500' : 'text-base-700 group-hover:text-warm-gray')} />
                {item.label}
              </Link>
            );
          })}
        </nav>

        <div className="mt-auto p-8 border-t border-base-800 bg-base-900/20">
          <div className="mb-6">
            <p className="text-[9px] font-bold text-base-700 uppercase tracking-widest">Active Operator</p>
            <p className="mt-1 text-[11px] font-bold text-ivory truncate uppercase tracking-tight">{user?.name}</p>
            <p className="text-[9px] font-bold text-gold-600 uppercase tracking-widest">{user?.role}</p>
          </div>
          <button
            onClick={logout}
            className="flex w-full items-center gap-3 text-[10px] font-bold tracking-widest text-warm-gray transition-all duration-300 hover:text-rose-400"
          >
            <LogOut className="h-4 w-4" />
            TERMINATE SESSION
          </button>
        </div>
      </div>
    </aside>
  );
};
