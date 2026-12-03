import { useState, useEffect, useCallback } from 'react';
import { Users, UserPlus, Search, Edit2, Trash2, Shield, X, Check, AlertCircle } from 'lucide-react';
import { usersApi, UserRecord } from '../../api/usersApi';
import { useToastStore } from '../../store/toastStore';
import { Spinner } from '../../components/ui/Spinner';
import { Button } from '../../components/ui/Button';
import { Badge } from '../../components/ui/Badge';
import { cn } from '../../lib/utils';

export const UserManagement = () => {
  const [users, setUsers] = useState<UserRecord[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [roleFilter, setRoleFilter] = useState('');
  
  // Modal states
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [currentUser, setCurrentUser] = useState<UserRecord | null>(null);
  const [formData, setFormData] = useState({ email: '', role: 'clinician', name: '' });
  const [isSubmitting, setIsSubmitting] = useState(false);

  const { addToast } = useToastStore();

  const fetchUsers = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const data = await usersApi.getAll();
      setUsers(data);
    } catch (err: any) {
      setError(err.message || 'Failed to fetch users');
      addToast({
        type: 'error',
        title: 'Fetch Error',
        message: 'Could not load the user list.'
      });
    } finally {
      setIsLoading(false);
    }
  }, [addToast]);

  useEffect(() => {
    fetchUsers();
  }, [fetchUsers]);

  const handleAddUser = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.email) return;

    setIsSubmitting(true);
    try {
      await usersApi.create({ email: formData.email, role: formData.role });
      addToast({
        type: 'success',
        title: 'User Created',
        message: `User ${formData.email} has been added successfully.`
      });
      setIsAddModalOpen(false);
      setFormData({ email: '', role: 'clinician', name: '' });
      fetchUsers();
    } catch (err: any) {
      addToast({
        type: 'error',
        title: 'Creation Failed',
        message: err.message || 'Could not create user.'
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleUpdateRole = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentUser) return;

    setIsSubmitting(true);
    try {
      await usersApi.updateRole({ email: currentUser.email, role: formData.role });
      addToast({
        type: 'success',
        title: 'Role Updated',
        message: `Role for ${currentUser.email} updated to ${formData.role}.`
      });
      setIsEditModalOpen(false);
      setCurrentUser(null);
      fetchUsers();
    } catch (err: any) {
      addToast({
        type: 'error',
        title: 'Update Failed',
        message: err.message || 'Could not update user role.'
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDeleteUser = async (email: string) => {
    if (!window.confirm(`Are you sure you want to delete user ${email}?`)) return;

    try {
      await usersApi.deleteUser(email);
      addToast({
        type: 'success',
        title: 'User Deleted',
        message: `User ${email} has been removed.`
      });
      fetchUsers();
    } catch (err: any) {
      addToast({
        type: 'error',
        title: 'Delete Failed',
        message: err.message || 'Could not delete user.'
      });
    }
  };

  const openEditModal = (user: UserRecord) => {
    setCurrentUser(user);
    setFormData({ email: user.email, role: user.role, name: user.name || '' });
    setIsEditModalOpen(true);
  };

  const filteredUsers = users.filter(user => {
    const matchesSearch = user.email.toLowerCase().includes(searchQuery.toLowerCase()) || 
                         (user.name?.toLowerCase().includes(searchQuery.toLowerCase()));
    const matchesRole = !roleFilter || user.role === roleFilter;
    return matchesSearch && matchesRole;
  });

  return (
    <div className="space-y-6">
      <div className="flex items-end justify-between">
        <div>
          <h1 className="text-3xl font-display font-black text-jet-black tracking-widest uppercase">Clinical Directory</h1>
          <p className="text-[10px] font-black text-cool-steel mt-2 tracking-[0.2em] uppercase opacity-70">Node Provisioning & Access Governance</p>
        </div>
        <button 
          onClick={() => setIsAddModalOpen(true)}
          className="flex items-center gap-3 bg-blue-slate text-cool-steel px-8 py-4 font-black tracking-[0.2em] text-xs hover:bg-jet-black hover:text-white transition-all shadow-lg active:scale-95 rounded-none"
        >
          <UserPlus className="h-4 w-4" />
          ADD USER NODE
        </button>
      </div>

      <div className="bg-white border border-cool-steel p-6 flex gap-4 shadow-sm">
        <div className="relative flex-1">
          <Search className="absolute left-4 top-1/2 -translate-y-1/2 h-4 w-4 text-cool-steel" />
          <input 
            type="text" 
            placeholder="Search clinical directory..." 
            className="w-full bg-light-cyan/30 border border-cool-steel py-3 pl-12 pr-4 text-text-primary focus:border-blue-slate focus:outline-none transition-all placeholder:text-cool-steel/60 font-medium"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
          />
        </div>
        <select 
          className="bg-light-cyan/30 border border-cool-steel px-6 py-3 text-text-primary focus:border-blue-slate focus:outline-none font-black uppercase text-[10px] tracking-widest"
          value={roleFilter}
          onChange={(e) => setRoleFilter(e.target.value)}
        >
          <option value="">All Roles</option>
          <option value="clinician">Clinician</option>
          <option value="admin">Admin</option>
          <option value="auditor">Auditor</option>
        </select>
      </div>

      <div className="bg-white border border-cool-steel overflow-hidden shadow-lg">
        {isLoading ? (
          <div className="flex flex-col items-center justify-center py-24 gap-6">
            <Spinner size="lg" />
            <p className="text-cool-steel font-black uppercase tracking-[0.3em] text-[10px] animate-pulse">Synchronizing clinical directory...</p>
          </div>
        ) : error ? (
          <div className="flex flex-col items-center justify-center py-24 text-red-600">
            <AlertCircle className="h-12 w-12 mb-4 opacity-20" />
            <p className="font-black uppercase tracking-[0.4em] text-xs">Connection Error</p>
            <p className="text-sm opacity-70 mt-2 font-medium">{error}</p>
            <Button onClick={fetchUsers} variant="outline" className="mt-8 border-red-600/30 text-red-600 hover:bg-red-50 px-8">Retry Sync</Button>
          </div>
        ) : (
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-cool-steel bg-light-cyan/50">
                <th className="px-8 py-5 text-[10px] font-black tracking-[0.35em] text-cool-steel uppercase">User Identity</th>
                <th className="px-8 py-5 text-[10px] font-black tracking-[0.35em] text-cool-steel uppercase">Access Level</th>
                <th className="px-8 py-5 text-[10px] font-black tracking-[0.35em] text-cool-steel uppercase">Node Activity</th>
                <th className="px-8 py-5 text-[10px] font-black tracking-[0.35em] text-cool-steel uppercase text-right">Operations</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-cool-steel/50 text-text-primary">
              {filteredUsers.map((user) => (
                <tr key={user.id || user.email} className="hover:bg-light-cyan/30 transition-colors group">
                  <td className="px-8 py-6">
                    <div className="flex items-center gap-4">
                      <div className="h-10 w-10 bg-white flex items-center justify-center text-jet-black font-black border border-cool-steel shadow-sm group-hover:border-blue-slate transition-colors">
                        {(user.name || user.email || 'U')[0].toUpperCase()}
                      </div>
                      <div>
                        <p className="text-sm font-black text-text-primary uppercase tracking-tight">{user.name || 'External User'}</p>
                        <p className="text-[10px] font-bold text-cool-steel tracking-wider">{user.email}</p>
                      </div>
                    </div>
                  </td>
                  <td className="px-8 py-6">
                    <Badge variant={user.role as any} className="px-3 py-1">
                      <Shield className="h-3 w-3 mr-1.5" /> {user.role}
                    </Badge>
                  </td>
                  <td className="px-8 py-6">
                    <span className="text-[10px] text-cool-steel font-black tracking-widest uppercase">
                      {user.last_login ? new Date(user.last_login).toLocaleDateString() : 'Inactive'}
                    </span>
                  </td>
                  <td className="px-8 py-6 text-right">
                    <div className="flex justify-end gap-2">
                      <button 
                        onClick={() => openEditModal(user)}
                        className="p-2 text-cool-steel hover:text-jet-black hover:bg-light-blue transition-all shadow-sm border border-transparent hover:border-blue-slate/30" title="Edit Permissions"
                      >
                        <Edit2 className="h-4 w-4" />
                      </button>
                      <button 
                        onClick={() => handleDeleteUser(user.email)}
                        className="p-2 text-cool-steel hover:text-red-700 hover:bg-red-50 transition-all shadow-sm border border-transparent hover:border-red-200" title="Decommission User"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
              {filteredUsers.length === 0 && (
                <tr>
                  <td colSpan={4} className="px-8 py-20 text-center">
                    <div className="border-2 border-dashed border-cool-steel p-12 bg-light-cyan/10">
                      <Search className="h-10 w-10 text-cool-steel mx-auto mb-4" />
                      <p className="text-[10px] font-black uppercase tracking-[0.3em] text-cool-steel">No entries found in clinical directory matching criteria.</p>
                    </div>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        )}
      </div>

      {/* Add User Modal */}
      {(isAddModalOpen || isEditModalOpen) && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-6 bg-cool-steel/40 backdrop-blur-md transition-all duration-300">
          <div className="bg-white border-2 border-cool-steel w-full max-w-lg shadow-[0_32px_64px_-12px_rgba(0,0,0,0.14)] scale-in-center rounded-none overflow-hidden">
            <div className="flex border-b border-cool-steel p-8 bg-light-cyan/40 justify-between items-center">
              <h2 className="text-sm font-black text-text-primary tracking-[0.3em] uppercase">
                {isAddModalOpen ? 'Identify New Clinical Node' : 'Initialize Access Revision'}
              </h2>
              <button 
                onClick={() => { setIsAddModalOpen(false); setIsEditModalOpen(false); }}
                className="text-cool-steel hover:text-text-primary transition-colors p-1"
              >
                <X className="h-6 w-6" />
              </button>
            </div>
            
            <form onSubmit={isAddModalOpen ? handleAddUser : handleUpdateRole} className="p-10 space-y-8">
              <div className="space-y-3">
                <label className="text-[10px] font-black text-jet-black uppercase tracking-[0.4em]">Node Identifier (Email)</label>
                <input 
                  type="email"
                  required
                  disabled={isEditModalOpen}
                  className="w-full bg-light-cyan/20 border-2 border-cool-steel p-4 text-sm text-text-primary focus:border-blue-slate focus:outline-none transition-all disabled:opacity-50 font-black uppercase tracking-widest placeholder:text-cool-steel"
                  placeholder="USER@HOSPITAL.ORG"
                  value={formData.email}
                  onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                />
              </div>

              <div className="space-y-3">
                <label className="text-[10px] font-black text-jet-black uppercase tracking-[0.4em]">Security Permission Level</label>
                <div className="grid grid-cols-3 gap-3">
                  {['clinician', 'auditor', 'admin'].map(role => (
                    <button
                      key={role}
                      type="button"
                      onClick={() => setFormData({ ...formData, role })}
                      className={cn(
                        "py-4 text-[10px] font-black uppercase tracking-widest border-2 transition-all shadow-sm",
                        formData.role === role 
                          ? "bg-blue-slate text-cool-steel border-jet-black" 
                          : "bg-light-cyan/10 border-cool-steel text-cool-steel hover:border-blue-slate/50"
                      )}
                    >
                      {role}
                    </button>
                  ))}
                </div>
              </div>

              <div className="pt-6 flex gap-4">
                <button 
                  type="button"
                  onClick={() => { setIsAddModalOpen(false); setIsEditModalOpen(false); }}
                  className="flex-1 border-2 border-cool-steel text-cool-steel py-4 font-black tracking-[0.3em] text-[10px] uppercase hover:bg-light-cyan transition-colors"
                >
                  ABORT
                </button>
                <button 
                  type="submit"
                  disabled={isSubmitting}
                  className="flex-1 bg-blue-slate text-cool-steel py-4 font-black tracking-[0.3em] text-[10px] uppercase hover:bg-jet-black hover:text-white transition-all flex items-center justify-center gap-3 shadow-lg"
                >
                  {isSubmitting ? <Spinner size="sm" /> : <Check className="h-4 w-4" />}
                  {isAddModalOpen ? 'PROVISION' : 'AUTHORIZE'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

