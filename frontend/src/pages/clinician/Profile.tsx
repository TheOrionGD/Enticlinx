import { User, Mail, ShieldCheck, Key, LogOut } from 'lucide-react';
import { useAuthStore } from '../../store/authStore';

export const Profile = () => {
  const { user, logout } = useAuthStore();

  return (
    <div className="space-y-6 max-w-4xl mx-auto">
      <div>
        <h1 className="text-2xl font-display font-medium text-ivory tracking-wide">Operator Profile</h1>
        <p className="text-warm-gray mt-1 font-medium">Manage your personal settings and security credentials</p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="md:col-span-1 border border-base-800 bg-base-900 p-6 flex flex-col items-center top-0 space-y-4">
          <div className="h-24 w-24 bg-base-950 border border-base-800 flex items-center justify-center text-gold-500 text-3xl font-display font-bold">
            {user?.name.charAt(0)}
          </div>
          <div className="text-center">
            <h2 className="text-lg font-bold text-ivory">{user?.name}</h2>
            <p className="text-xs font-bold tracking-widest text-gold-500 uppercase mt-1">{user?.role}</p>
          </div>
          
          <div className="w-full h-px bg-base-800 my-4" />
          
          <div className="w-full space-y-3">
            <div className="flex items-center text-xs font-bold tracking-widest text-base-500 bg-base-950 border border-base-800 p-2.5">
              <Mail className="h-4 w-4 mr-3 shrink-0" />
              <span className="truncate">{user?.email}</span>
            </div>
            <div className="flex items-center text-xs font-bold tracking-widest text-base-500 bg-base-950 border border-base-800 p-2.5">
              <User className="h-4 w-4 mr-3 shrink-0" />
              <span className="truncate">UID: {user?.id.substring(0,8)}...</span>
            </div>
            <div className="flex items-center text-xs font-bold tracking-widest text-clinical-teal bg-base-950 border border-base-800 p-2.5">
              <ShieldCheck className="h-4 w-4 mr-3 shrink-0" />
              <span>Status: Active</span>
            </div>
          </div>
        </div>

        <div className="md:col-span-2 space-y-6">
          <div className="bg-base-900 border border-base-800 p-6">
            <h3 className="text-sm font-bold tracking-widest text-ivory uppercase mb-6 flex items-center gap-2">
              <User className="h-4 w-4 text-gold-500" />
              Personal Information
            </h3>
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-[10px] font-bold text-base-500 tracking-widest uppercase mb-1.5">First Name</label>
                  <input type="text" defaultValue={user?.name.split(' ')[0]} className="w-full bg-base-950 border border-base-800 px-4 py-2.5 text-sm text-ivory focus:border-gold-500 focus:outline-none" />
                </div>
                <div>
                  <label className="block text-[10px] font-bold text-base-500 tracking-widest uppercase mb-1.5">Last Name</label>
                  <input type="text" defaultValue={user?.name.split(' ')[1] || ''} className="w-full bg-base-950 border border-base-800 px-4 py-2.5 text-sm text-ivory focus:border-gold-500 focus:outline-none" />
                </div>
              </div>
              <div>
                <label className="block text-[10px] font-bold text-base-500 tracking-widest uppercase mb-1.5">Display Name</label>
                <input type="text" defaultValue={user?.name} className="w-full bg-base-950 border border-base-800 px-4 py-2.5 text-sm text-ivory focus:border-gold-500 focus:outline-none" />
              </div>
              <div className="pt-2">
                <button className="bg-base-950 border border-base-800 text-ivory px-6 py-2.5 font-bold tracking-widest text-xs uppercase hover:border-gold-500 hover:text-gold-500 transition-colors">
                  Save Details
                </button>
              </div>
            </div>
          </div>

          <div className="bg-base-900 border border-base-800 p-6">
            <h3 className="text-sm font-bold tracking-widest text-ivory uppercase mb-6 flex items-center gap-2">
              <Key className="h-4 w-4 text-gold-500" />
              Security Settings
            </h3>
            
            <div className="space-y-4 flex flex-col items-start border-l-2 border-clinical-rose/50 pl-4">
              <div>
                <p className="text-sm font-bold text-ivory">Password Update</p>
                <p className="text-xs text-base-500 mt-1">Requires re-authentication with current credentials.</p>
              </div>
              <button className="border border-base-800 bg-base-950 text-ivory px-4 py-2 font-bold tracking-widest text-xs uppercase hover:border-ivory transition-colors">
                Change Password
              </button>
            </div>
          </div>

          <div className="flex justify-end pt-4">
             <button 
                onClick={logout}
                className="flex items-center gap-2 border border-clinical-rose/30 bg-clinical-rose/5 hover:bg-clinical-rose/20 text-clinical-rose px-6 py-2.5 font-bold tracking-widest text-xs uppercase transition-colors">
                <LogOut className="h-4 w-4" />
                Sign Out Everywhere
              </button>
          </div>
        </div>
      </div>
    </div>
  );
};
