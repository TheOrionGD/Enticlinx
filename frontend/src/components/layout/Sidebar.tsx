import { Link, useLocation } from 'react-router-dom';
import { motion } from 'motion/react';
import {
  LayoutDashboard,
  FilePlus,
  Search,
  ShieldCheck,
  LogOut,
  Activity,
  Users,
  ClipboardList,
  MessageSquare,
} from 'lucide-react';
import { cn } from '../../lib/utils';
import { useAuthStore } from '../../store/authStore';
import { ROLES } from '../../config/constants';

export const Sidebar = () => {
  const location = useLocation();
  const { user, logout } = useAuthStore();

  const menuItems = [
    // Admin
    { icon: LayoutDashboard, label: 'Dashboard', path: '/admin', roles: [ROLES.ADMIN] },
    { icon: Users, label: 'User Mgmt', path: '/admin/users', roles: [ROLES.ADMIN] },
    { icon: Activity, label: 'Monitoring', path: '/admin/monitoring', roles: [ROLES.ADMIN] },
    { icon: ShieldCheck, label: 'Audit Logs', path: '/admin/audit', roles: [ROLES.ADMIN] },
    { icon: ClipboardList, label: 'Analytics', path: '/admin/analytics', roles: [ROLES.ADMIN] },
    { icon: ShieldCheck, label: 'Settings', path: '/admin/settings', roles: [ROLES.ADMIN] },

    // Clinician
    { icon: LayoutDashboard, label: 'Dashboard', path: '/clinician', roles: [ROLES.CLINICIAN] },
    { icon: FilePlus, label: 'New Note', path: '/notes/new', roles: [ROLES.CLINICIAN] },
    { icon: ClipboardList, label: 'My Notes', path: '/clinician/notes', roles: [ROLES.CLINICIAN] },
    { icon: Users, label: 'Profile', path: '/clinician/profile', roles: [ROLES.CLINICIAN] },

    // Auditor
    { icon: LayoutDashboard, label: 'Dashboard', path: '/auditor', roles: [ROLES.AUDITOR] },
    { icon: ClipboardList, label: 'Review Queue', path: '/auditor/queue', roles: [ROLES.AUDITOR] },
    { icon: FilePlus, label: 'Extraction', path: '/auditor/extraction', roles: [ROLES.AUDITOR] },
    { icon: ShieldCheck, label: 'Flagged', path: '/auditor/flagged', roles: [ROLES.AUDITOR] },
    { icon: Activity, label: 'Audit Reports', path: '/auditor/reports', roles: [ROLES.AUDITOR] },

    // Shared
    { icon: Search, label: 'ICD Registry', path: '/icd-browser', roles: [ROLES.CLINICIAN, ROLES.ADMIN, ROLES.AUDITOR] },
    { icon: MessageSquare, label: 'Quick Chat', path: '/chat', roles: [ROLES.CLINICIAN, ROLES.ADMIN, ROLES.AUDITOR] },
  ];

  const filteredItems = menuItems.filter(item => user && (item.roles as string[]).includes(user.role as string));
  // Deduplicate by path (keep first match)
  const uniqueItems = filteredItems.filter((item, idx, arr) => arr.findIndex(a => a.path === item.path && a.roles.join() === item.roles.join()) === idx);

  return (
    <aside className="fixed left-0 top-0 h-screen w-64 border-r border-base-800 bg-base-950 z-20 flex flex-col">
      {/* Logo */}
      <div className="flex items-center gap-3 px-8 py-10">
        <div className="flex h-8 w-8 items-center justify-center bg-gold-500 shadow-[0_0_12px_rgba(184,151,60,0.2)]">
          <Activity className="h-5 w-5 text-base-950" />
        </div>
        <span className="text-lg font-display font-bold tracking-[0.2em] text-ivory uppercase">EntityEase</span>
      </div>

      {/* Role badge */}
      <div className="px-8 mb-4">
        <span className="text-[9px] font-bold tracking-[0.25em] text-gold-600 uppercase bg-gold-500/5 border border-gold-600/20 px-3 py-1 rounded-none">
          {user?.role} Access
        </span>
      </div>

      {/* Nav */}
      <nav className="flex-1 space-y-0.5 px-4 overflow-y-auto">
        {uniqueItems.map((item) => {
          const isActive = location.pathname === item.path;
          return (
            <Link
              key={`${item.path}-${item.label}`}
              to={item.path}
              className={cn(
                'group relative flex items-center gap-4 px-4 py-3.5 text-[10px] font-bold tracking-[0.12em] transition-all duration-200 rounded-none',
                isActive
                  ? 'text-gold-400 bg-gold-500/5'
                  : 'text-warm-gray hover:text-ivory hover:bg-base-900'
              )}
            >
              {isActive && (
                <motion.div
                  layoutId="sidebar-indicator"
                  className="absolute left-0 top-1/4 h-1/2 w-0.5 bg-gold-500 shadow-[0_0_8px_rgba(184,151,60,0.4)]"
                />
              )}
              <item.icon className={cn(
                'h-4 w-4 flex-shrink-0 transition-colors',
                isActive ? 'text-gold-500' : 'text-base-700 group-hover:text-warm-gray'
              )} />
              <span className="uppercase">{item.label}</span>
            </Link>
          );
        })}
      </nav>

      {/* User info + logout */}
      <div className="mt-auto p-6 border-t border-base-800 bg-base-900/20">
        <div className="mb-5">
          <p className="text-[9px] font-bold text-base-700 uppercase tracking-widest">Active Operator</p>
          <p className="mt-1 text-[12px] font-bold text-ivory truncate uppercase tracking-tight">{user?.name}</p>
          <p className="text-[9px] font-bold text-gold-600 uppercase tracking-widest mt-0.5">{user?.role}</p>
        </div>
        <button
          onClick={logout}
          className="flex w-full items-center gap-3 text-[10px] font-bold tracking-widest text-warm-gray transition-all duration-200 hover:text-clinical-rose group"
        >
          <LogOut className="h-4 w-4 group-hover:text-clinical-rose transition-colors" />
          Terminate Session
        </button>
      </div>
    </aside>
  );
};
