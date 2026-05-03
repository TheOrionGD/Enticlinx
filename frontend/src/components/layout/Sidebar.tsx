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
import { useConstantsStore } from '../../store/constantsStore';

export const Sidebar = () => {
  const location = useLocation();
  const { user, logout } = useAuthStore();

  const { roles } = useConstantsStore();

  const menuItems = [
    // Admin
    { icon: LayoutDashboard, label: 'Dashboard', path: '/admin', roles: [roles.ADMIN || 'admin'] },
    { icon: Users, label: 'User Mgmt', path: '/admin/users', roles: [roles.ADMIN || 'admin'] },
    { icon: Activity, label: 'Monitoring', path: '/admin/monitoring', roles: [roles.ADMIN || 'admin'] },
    { icon: ShieldCheck, label: 'Audit Logs', path: '/admin/audit', roles: [roles.ADMIN || 'admin'] },
    { icon: ClipboardList, label: 'Analytics', path: '/admin/analytics', roles: [roles.ADMIN || 'admin'] },
    { icon: ShieldCheck, label: 'Settings', path: '/admin/settings', roles: [roles.ADMIN || 'admin'] },

    // Clinician
    { icon: LayoutDashboard, label: 'Dashboard', path: '/clinician', roles: [roles.CLINICIAN || 'clinician', roles.DOCTOR || 'doctor', roles.NURSE || 'nurse'] },
    { icon: FilePlus, label: 'New Note', path: '/notes/new', roles: [roles.CLINICIAN || 'clinician', roles.DOCTOR || 'doctor', roles.NURSE || 'nurse'] },
    { icon: ClipboardList, label: 'My Notes', path: '/clinician/notes', roles: [roles.CLINICIAN || 'clinician', roles.DOCTOR || 'doctor', roles.NURSE || 'nurse'] },
    { icon: Users, label: 'Profile', path: '/clinician/profile', roles: [roles.CLINICIAN || 'clinician', roles.DOCTOR || 'doctor', roles.NURSE || 'nurse'] },

    // Auditor
    { icon: LayoutDashboard, label: 'Dashboard', path: '/auditor', roles: [roles.AUDITOR || 'auditor'] },
    { icon: ClipboardList, label: 'Review Queue', path: '/auditor/queue', roles: [roles.AUDITOR || 'auditor'] },
    { icon: FilePlus, label: 'Extraction', path: '/auditor/extraction', roles: [roles.AUDITOR || 'auditor'] },
    { icon: ShieldCheck, label: 'Flagged', path: '/auditor/flagged', roles: [roles.AUDITOR || 'auditor'] },
    { icon: Activity, label: 'Audit Reports', path: '/auditor/reports', roles: [roles.AUDITOR || 'auditor'] },

    // CSER
    { icon: LayoutDashboard, label: 'Dashboard', path: '/cser', roles: [roles.CSER || roles.STAFF || 'staff'] },
    { icon: ClipboardList, label: 'Reviews', path: '/cser/reviews', roles: [roles.CSER || roles.STAFF || 'staff'] },

    // Patient
    { icon: LayoutDashboard, label: 'My Health', path: '/patient', roles: [roles.PATIENT || 'patient'] },

    // Shared
    { icon: Search, label: 'ICD Registry', path: '/icd-browser', roles: [roles.CLINICIAN || 'clinician', roles.DOCTOR || 'doctor', roles.NURSE || 'nurse', roles.ADMIN || 'admin', roles.AUDITOR || 'auditor', roles.CSER || roles.STAFF || 'staff', roles.PATIENT || 'patient'] },
    { icon: MessageSquare, label: 'Quick Chat', path: '/chat', roles: [roles.CLINICIAN || 'clinician', roles.DOCTOR || 'doctor', roles.NURSE || 'nurse', roles.ADMIN || 'admin', roles.AUDITOR || 'auditor', roles.CSER || roles.STAFF || 'staff', roles.PATIENT || 'patient'] },
  ];

  const filteredItems = menuItems.filter(item => user && (item.roles as string[]).includes(user.role as string));
  // Deduplicate by path (keep first match)
  const uniqueItems = filteredItems.filter((item, idx, arr) => arr.findIndex(a => a.path === item.path && a.roles.join() === item.roles.join()) === idx);

  return (
    <aside className="fixed left-0 top-0 h-screen w-64 border-r-2 border-jet-black/30 bg-gradient-to-b from-cool-steel to-cool-steel z-20 flex flex-col shadow-2xl">
      {/* Logo */}
      <div className="flex items-center gap-4 px-10 py-12">
        <div className="flex h-10 w-10 items-center justify-center bg-blue-slate border-2 border-jet-black shadow-[0_0_20px_rgba(255,215,0,0.4)]">
          <Activity className="h-6 w-6 text-cool-steel" />
        </div>
        <div className="flex flex-col">
          <span className="text-xl font-display font-black tracking-[0.3em] text-white uppercase drop-shadow-md">ENTITY</span>
          <span className="text-[10px] font-black tracking-[0.5em] text-blue-slate uppercase -mt-1">EASE GOLD</span>
        </div>
      </div>

      <div className="px-10 mb-8">
        <span className="text-[9px] font-black tracking-[0.4em] text-white uppercase bg-black/30 border border-blue-slate/30 px-4 py-2 rounded-none block text-center">
          {user?.role?.toUpperCase()} // AUTHORIZED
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
                'group relative flex items-center gap-5 px-8 py-4 text-[10px] font-black tracking-[0.2em] transition-all duration-300 rounded-none border-l-4',
                isActive
                  ? 'text-blue-slate bg-black/20 border-blue-slate'
                  : 'text-light-cyan/60 border-transparent hover:text-white hover:bg-white/5 hover:border-light-cyan/30'
              )}
            >
              {isActive && (
                <motion.div
                  layoutId="sidebar-indicator"
                  className="absolute left-0 top-1/4 h-1/2 w-0.5 bg-blue-slate shadow-[0_0_12px_rgba(255,215,0,0.6)]"
                />
              )}
              <item.icon className={cn(
                'h-5 w-5 flex-shrink-0 transition-all group-hover:scale-110',
                isActive ? 'text-blue-slate' : 'text-cool-steel group-hover:text-white'
              )} />
              <span className="uppercase">{item.label}</span>
            </Link>
          );
        })}
      </nav>

      <div className="mt-auto p-8 border-t-2 border-jet-black/30 bg-black/20">
        <div className="mb-8">
          <p className="text-[9px] font-black text-white/40 uppercase tracking-[0.4em] mb-2">Authenticated Operator</p>
          <p className="text-[13px] font-black text-blue-slate truncate uppercase tracking-widest">{user?.name}</p>
          <p className="text-[9px] font-black text-light-cyan/60 uppercase tracking-[0.3em] mt-1">{user?.role} NODE // PROMETHEUS</p>
        </div>
        <button
          onClick={logout}
          className="flex w-full items-center justify-center gap-3 py-3 border-2 border-cool-steel/30 text-[10px] font-black tracking-[0.4em] text-light-cyan/80 transition-all duration-300 hover:text-white hover:bg-red-600 hover:border-red-600 group uppercase"
        >
          <LogOut className="h-4 w-4 transition-transform group-hover:-translate-x-1" />
          Terminate
        </button>
      </div>
    </aside>
  );
};

