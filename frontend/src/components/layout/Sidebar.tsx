import React, { useState } from 'react';
import { useLocation, useNavigate as navigateHook } from 'react-router-dom';
import {
  LayoutDashboard,
  FileText,
  Plus,
  ClipboardList,
  Search,
  MessageSquare,
  Activity,
  ChevronLeft,
  ChevronRight,
  Users,
  User,
  Bed,
  Truck,
  BookOpen,
  ShieldAlert,
  Server,
  BarChart3,
  Settings as SettingsIcon,
  UserCog,
  UserPlus
} from 'lucide-react';
import { useAuthStore } from '../../store/authStore';
import { cn } from '../../lib/utils';

interface MenuItem {
  id: string;
  label: string;
  icon: React.ReactNode;
  path: string;
}

interface SidebarProps {
  onWidthChange?: (width: number) => void;
}

const SIDEBAR_CONFIG: Record<string, MenuItem[]> = {
  nurse: [
    { id: 'nurse-dashboard', label: 'Dashboard', icon: <LayoutDashboard size={20} />, path: '/nurse/dashboard' },
    { id: 'patient-info', label: 'Patient Info', icon: <UserPlus size={20} />, path: '/nurse/patient-info' },
    { id: 'new-note', label: 'New Note', icon: <Plus size={20} />, path: '/nurse/new-note' },
    { id: 'my-notes', label: 'My Notes', icon: <FileText size={20} />, path: '/nurse/my-notes' }
  ],

  doctor: [
    { id: 'doctor-dashboard', label: 'Dashboard', icon: <LayoutDashboard size={20} />, path: '/doctor/dashboard' },
    { id: 'review-queue', label: 'Review Queue', icon: <ClipboardList size={20} />, path: '/doctor/review-queue' },
    { id: 'doctor-profile', label: 'Profile', icon: <UserCog size={20} />, path: '/doctor/profile' }
  ],

  auditor: [
    { id: 'auditor-dashboard', label: 'Dashboard', icon: <LayoutDashboard size={20} />, path: '/auditor/dashboard' },
    { id: 'audit-queue', label: 'Audit Queue', icon: <ShieldAlert size={20} />, path: '/auditor/audit-queue' }
  ],

  admin: [
    { id: 'admin-dashboard', label: 'Dashboard', icon: <LayoutDashboard size={20} />, path: '/admin/dashboard' },
    { id: 'admin-doctors', label: 'Doctors', icon: <User size={20} />, path: '/admin/doctors' },
    { id: 'admin-staff', label: 'Staff', icon: <Users size={20} />, path: '/admin/staff' },
    { id: 'admin-patients', label: 'Patients', icon: <Users size={20} />, path: '/admin/patients' },
    { id: 'admin-rooms', label: 'Room Allotment', icon: <Bed size={20} />, path: '/admin/rooms' },
    { id: 'admin-records', label: 'Records', icon: <BookOpen size={20} />, path: '/admin/records' },
    { id: 'admin-ambulance', label: 'Ambulance', icon: <Truck size={20} />, path: '/admin/ambulance' },
    { id: 'admin-reports', label: 'Reports', icon: <BarChart3 size={20} />, path: '/admin/reports' },
    { id: 'admin-monitoring', label: 'Monitoring', icon: <Server size={20} />, path: '/admin/monitoring' },
    { id: 'admin-users', label: 'User Management', icon: <ClipboardList size={20} />, path: '/admin/users' },
    { id: 'admin-logs', label: 'System Logs', icon: <ShieldAlert size={20} />, path: '/admin/logs' },
    { id: 'admin-settings', label: 'Settings', icon: <SettingsIcon size={20} />, path: '/admin/settings' }
  ]
};

interface SidebarProps {
  onWidthChange?: (width: number) => void;
  collapsed?: boolean;
  onCollapseChange?: (collapsed: boolean) => void;
}

export const Sidebar: React.FC<SidebarProps> = ({ onWidthChange, collapsed, onCollapseChange }) => {
  const { user } = useAuthStore();
  const location = useLocation();
  const navigate = navigateHook();
  const [isHovered, setIsHovered] = useState(false);

  const isCollapsed = collapsed ?? false;
  const roleKey = user?.role?.toLowerCase() ?? '';
  const filteredItems = SIDEBAR_CONFIG[roleKey] ?? [];
  const activeCollapsed = isCollapsed && !isHovered;
  const sidebarWidth = activeCollapsed ? 64 : 240;

  React.useEffect(() => {
    if (onWidthChange) {
      onWidthChange(sidebarWidth);
    }
  }, [sidebarWidth, onWidthChange]);

  const handleCollapseToggle = () => {
    const newCollapsed = !isCollapsed;
    if (onCollapseChange) {
      onCollapseChange(newCollapsed);
    }
  };

  return (
    <aside 
      className={cn(
        "fixed left-0 top-0 h-full glass-surface-strong text-slate-300 transition-all duration-300 ease-[cubic-bezier(0.4,0,0.2,1)] z-50 flex flex-col border-r border-white/10 shadow-[40px_0_100px_-20px_rgba(0,0,0,0.6)]",
        activeCollapsed ? "w-16" : "w-60"
      )}
      onMouseEnter={() => isCollapsed && setIsHovered(true)}
      onMouseLeave={() => isCollapsed && setIsHovered(false)}
    >
      {/* Brand - Clinical Intelligence Hub */}
      <div className="h-24 flex items-center px-6 border-b border-white/5 bg-white/[0.03]">
        <div className="flex items-center gap-4">
          <div className="w-12 h-12 bg-gradient-to-br from-indigo-500 via-purple-500 to-pink-500 rounded-2xl flex items-center justify-center shadow-[0_0_20px_rgba(99,102,241,0.3)] group-hover:scale-105 transition-transform duration-300">
            <Activity className="text-white" size={28} />
          </div>
          <div className={cn(
            "flex flex-col transition-all duration-300",
            activeCollapsed ? "opacity-0 w-0 overflow-hidden" : "opacity-100"
          )}>
            <span className="font-black text-xl tracking-tighter text-white leading-none">
              ENTITY<span className="text-indigo-400">EASE</span>
            </span>
            <span className="text-[9px] font-black tracking-[0.3em] text-slate-400 uppercase mt-1">
              Clinical Intelligence
            </span>
          </div>
        </div>
      </div>

      {/* Toggle Button - Minimalist Design */}
      <button 
        onClick={() => { if (onCollapseChange) onCollapseChange(!isCollapsed); }}
        className="absolute -right-3 top-24 w-6 h-6 glass-surface border border-white/20 rounded-full flex items-center justify-center text-slate-400 hover:text-white hover:border-indigo-500/50 transition-all duration-300 shadow-xl z-10"
      >
        {isCollapsed ? <ChevronRight size={14} /> : <ChevronLeft size={14} />}
      </button>

      {/* Navigation - High-end List */}
      <nav className="flex-1 py-6 px-3 space-y-1 overflow-y-auto custom-scrollbar">
        {filteredItems.map((item) => {
          const isActive = location.pathname === item.path;
          return (
            <button
              key={item.id}
              onClick={() => navigate(item.path)}
              className={cn(
                "w-full flex items-center gap-3 px-3 py-3 rounded-xl transition-all duration-300 group relative overflow-hidden",
                isActive 
                  ? "bg-indigo-500/10 text-indigo-400" 
                  : "hover:bg-white/[0.03] hover:text-slate-200"
              )}
            >
              {/* Active Indicator */}
              {isActive && (
                <div className="absolute left-0 top-0 w-1 h-full bg-indigo-500 shadow-[0_0_15px_rgba(99,102,241,0.8)]" />
              )}
              
              <span className={cn(
                "transition-all duration-300",
                isActive ? "text-indigo-400 scale-110" : "text-slate-500 group-hover:text-slate-200 group-hover:scale-110"
              )}>
                {item.icon}
              </span>
              <span className={cn(
                "font-bold text-sm tracking-tight transition-all duration-300 whitespace-nowrap",
                activeCollapsed ? "opacity-0 w-0 overflow-hidden" : "opacity-100"
              )}>
                {item.label}
              </span>
              
              {/* Hover Glow Effect */}
              <div className="absolute inset-0 bg-gradient-to-r from-indigo-500/0 via-indigo-500/[0.02] to-indigo-500/0 translate-x-[-100%] group-hover:translate-x-[100%] transition-transform duration-1000" />
              
              {/* Tooltip for collapsed state */}
              {activeCollapsed && (
                <div className="absolute left-full ml-6 px-4 py-2 glass-surface-strong text-white text-[10px] font-black uppercase tracking-widest rounded-xl opacity-0 group-hover:opacity-100 pointer-events-none transition-all duration-300 shadow-2xl border border-white/10 translate-x-2 group-hover:translate-x-0">
                  {item.label}
                </div>
              )}
            </button>
          );
        })}
      </nav>

      {/* Footer - Profile Section */}
      <div className="p-4 border-t border-white/5 bg-white/[0.02]">
        <button 
          onClick={() => navigate('/profile')}
          className="w-full flex items-center gap-3 px-2 py-2 rounded-xl hover:bg-white/[0.05] transition-all duration-300 group"
        >
          <div className="relative">
            <div className="w-8 h-8 rounded-xl bg-gradient-to-tr from-slate-700 to-slate-600 flex items-center justify-center text-xs font-black text-white shadow-inner group-hover:scale-105 transition-transform duration-300">
              {user?.name?.[0]?.toUpperCase() || 'U'}
            </div>
            <div className="absolute -bottom-1 -right-1 w-3.5 h-3.5 bg-emerald-500 border-2 border-[#1e293b] rounded-full" />
          </div>
          <div className={cn(
            "flex flex-col items-start transition-all duration-300",
            activeCollapsed ? "opacity-0 w-0 overflow-hidden" : "opacity-100"
          )}>
            <span className="text-sm font-black text-white truncate w-32 tracking-tight">{user?.name}</span>
            <span className="text-[9px] font-black text-slate-400 uppercase tracking-widest leading-none mt-0.5">{user?.role}</span>
          </div>
        </button>
      </div>
    </aside>
  );
};
