import React, { useState } from 'react';
import { User, Mail, ShieldCheck, Key, LogOut } from 'lucide-react';
import { useAuthStore } from '../../store/authStore';
import { useToastStore } from '../../store/toastStore';

export const Profile = () => {
  const { user, logout, updateUserProfile, updateUserPassword, isLoading } = useAuthStore();
  const { addToast } = useToastStore();
  
  const [firstName, setFirstName] = useState(user?.name.split(' ')[0] || '');
  const [lastName, setLastName] = useState(user?.name.split(' ')[1] || '');
  const [displayName, setDisplayName] = useState(user?.name || '');
  const [password, setPassword] = useState('');
  const [isChangingPassword, setIsChangingPassword] = useState(false);

  const handleSaveDetails = async () => {
    try {
      await updateUserProfile(displayName);
      addToast({ type: 'success', title: 'Profile Updated', message: 'Your details have been saved successfully.' });
    } catch (error: any) {
      addToast({ type: 'error', title: 'Update Failed', message: error.message || 'Failed to update profile' });
    }
  };

  const handleChangePassword = async () => {
    if (!password) {
      addToast({ type: 'warning', title: 'Required Field', message: 'Please enter a new password.' });
      return;
    }
    
    try {
      await updateUserPassword(password);
      addToast({ type: 'success', title: 'Password Updated', message: 'Your password has been changed successfully.' });
      setIsChangingPassword(false);
      setPassword('');
    } catch (error: any) {
      addToast({ type: 'error', title: 'Update Failed', message: error.message || 'Failed to update password. You may need to re-authenticate.' });
    }
  };

  return (
    <div className="space-y-6 max-w-4xl mx-auto">
      <div>
        <h1 className="text-2xl font-display font-medium text-text-primary tracking-wide">Operator Profile</h1>
        <p className="text-text-secondary mt-1 font-medium">Manage your personal settings and security credentials</p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="md:col-span-1 border border-cool-steel bg-white p-6 flex flex-col items-center top-0 space-y-4">
          <div className="h-24 w-24 bg-light-cyan border border-cool-steel flex items-center justify-center text-blue-slate text-3xl font-display font-bold">
            {user?.name?.charAt(0) || 'U'}
          </div>
          <div className="text-center">
            <h2 className="text-lg font-bold text-text-primary">{user?.name}</h2>
            <p className="text-xs font-bold tracking-widest text-blue-slate uppercase mt-1">{user?.role}</p>
          </div>
          
          <div className="w-full h-px bg-cool-steel my-4" />
          
          <div className="w-full space-y-3">
            <div className="flex items-center text-xs font-bold tracking-widest text-base-500 bg-light-cyan border border-cool-steel p-2.5">
              <Mail className="h-4 w-4 mr-3 shrink-0" />
              <span className="truncate">{user?.email}</span>
            </div>
            <div className="flex items-center text-xs font-bold tracking-widest text-base-500 bg-light-cyan border border-cool-steel p-2.5">
              <User className="h-4 w-4 mr-3 shrink-0" />
              <span className="truncate">UID: {user?.id.substring(0,8)}...</span>
            </div>
            <div className="flex items-center text-xs font-bold tracking-widest text-jet-black bg-light-cyan border border-cool-steel p-2.5">
              <ShieldCheck className="h-4 w-4 mr-3 shrink-0" />
              <span>Status: Active</span>
            </div>
          </div>
        </div>

        <div className="md:col-span-2 space-y-6">
          <div className="bg-white border border-cool-steel p-6">
            <h3 className="text-sm font-bold tracking-widest text-text-primary uppercase mb-6 flex items-center gap-2">
              <User className="h-4 w-4 text-blue-slate" />
              Personal Information
            </h3>
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-[10px] font-bold text-base-500 tracking-widest uppercase mb-1.5">First Name</label>
                  <input type="text" value={firstName} onChange={e => { setFirstName(e.target.value); setDisplayName(`${e.target.value} ${lastName}`.trim()); }} className="w-full bg-light-cyan border border-cool-steel px-4 py-2.5 text-sm text-text-primary focus:border-blue-slate focus:outline-none" />
                </div>
                <div>
                  <label className="block text-[10px] font-bold text-base-500 tracking-widest uppercase mb-1.5">Last Name</label>
                  <input type="text" value={lastName} onChange={e => { setLastName(e.target.value); setDisplayName(`${firstName} ${e.target.value}`.trim()); }} className="w-full bg-light-cyan border border-cool-steel px-4 py-2.5 text-sm text-text-primary focus:border-blue-slate focus:outline-none" />
                </div>
              </div>
              <div>
                <label className="block text-[10px] font-bold text-base-500 tracking-widest uppercase mb-1.5">Display Name</label>
                <input type="text" value={displayName} onChange={e => setDisplayName(e.target.value)} className="w-full bg-light-cyan border border-cool-steel px-4 py-2.5 text-sm text-text-primary focus:border-blue-slate focus:outline-none" />
              </div>
              <div className="pt-2">
                <button onClick={handleSaveDetails} disabled={isLoading || displayName === user?.name} className="bg-light-cyan border border-cool-steel text-text-primary px-6 py-2.5 font-bold tracking-widest text-xs uppercase hover:border-blue-slate hover:text-blue-slate transition-colors disabled:opacity-50">
                  Save Details
                </button>
              </div>
            </div>
          </div>

          <div className="bg-white border border-cool-steel p-6">
            <h3 className="text-sm font-bold tracking-widest text-text-primary uppercase mb-6 flex items-center gap-2">
              <Key className="h-4 w-4 text-blue-slate" />
              Security Settings
            </h3>
            
            <div className="space-y-4 flex flex-col items-start border-l-2 border-red-600/50 pl-4">
              <div>
                <p className="text-sm font-bold text-text-primary">Password Update</p>
                <p className="text-xs text-base-500 mt-1">Requires re-authentication with current credentials.</p>
              </div>
              
              {isChangingPassword ? (
                <div className="w-full space-y-3 mt-2">
                  <input 
                    type="password" 
                    placeholder="New Password" 
                    value={password}
                    onChange={e => setPassword(e.target.value)}
                    className="w-full bg-light-cyan border border-cool-steel px-4 py-2 text-sm focus:border-blue-slate focus:outline-none"
                  />
                  <div className="flex gap-2">
                    <button onClick={handleChangePassword} disabled={isLoading} className="border border-blue-slate bg-blue-slate text-white px-4 py-2 font-bold tracking-widest text-xs uppercase hover:bg-jet-black transition-colors disabled:opacity-50">
                      Save Password
                    </button>
                    <button onClick={() => { setIsChangingPassword(false); setPassword(''); }} className="border border-cool-steel bg-light-cyan text-text-primary px-4 py-2 font-bold tracking-widest text-xs uppercase hover:bg-cool-steel transition-colors">
                      Cancel
                    </button>
                  </div>
                </div>
              ) : (
                <button onClick={() => setIsChangingPassword(true)} className="border border-cool-steel bg-light-cyan text-text-primary px-4 py-2 font-bold tracking-widest text-xs uppercase hover:border-text-primary transition-colors">
                  Change Password
                </button>
              )}
            </div>
          </div>

          <div className="flex justify-end pt-4">
             <button 
                onClick={logout}
                className="flex items-center gap-2 border border-red-600/30 bg-red-600/5 hover:bg-red-600/20 text-red-600 px-6 py-2.5 font-bold tracking-widest text-xs uppercase transition-colors">
                <LogOut className="h-4 w-4" />
                Sign Out Everywhere
              </button>
          </div>
        </div>
      </div>
    </div>
  );
};

