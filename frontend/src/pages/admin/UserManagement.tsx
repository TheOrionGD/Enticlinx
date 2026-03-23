import { Users, UserPlus, Search, Edit2, Trash2, Shield } from 'lucide-react';

export const UserManagement = () => {
  return (
    <div className="space-y-6">
      <div className="flex items-end justify-between">
        <div>
          <h1 className="text-2xl font-display font-medium text-ivory tracking-wide">User Management</h1>
          <p className="text-warm-gray mt-1 font-medium">Add, edit, and deactivate system users</p>
        </div>
        <button className="flex items-center gap-2 bg-gold-500 text-base-950 px-4 py-2 font-bold tracking-widest text-sm hover:bg-gold-400 transition-colors">
          <UserPlus className="h-4 w-4" />
          ADD USER
        </button>
      </div>

      <div className="bg-base-900 border border-base-800 p-4 flex gap-4">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-base-500" />
          <input 
            type="text" 
            placeholder="Search users..." 
            className="w-full bg-base-950 border border-base-800 py-2 pl-10 pr-4 text-ivory focus:border-gold-500 focus:outline-none transition-colors"
          />
        </div>
        <select className="bg-base-950 border border-base-800 px-4 py-2 text-ivory focus:border-gold-500 focus:outline-none">
          <option value="">All Roles</option>
          <option value="clinician">Clinician</option>
          <option value="admin">Admin</option>
          <option value="auditor">Auditor</option>
        </select>
      </div>

      <div className="bg-base-900 border border-base-800 overflow-x-auto">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="border-b border-base-800 bg-base-950/50">
              <th className="px-6 py-4 text-xs font-bold tracking-widest text-base-500 uppercase">User</th>
              <th className="px-6 py-4 text-xs font-bold tracking-widest text-base-500 uppercase">Role</th>
              <th className="px-6 py-4 text-xs font-bold tracking-widest text-base-500 uppercase">Status</th>
              <th className="px-6 py-4 text-xs font-bold tracking-widest text-base-500 uppercase text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-base-800">
            {/* Sample Data */}
            <tr className="hover:bg-base-800/50 transition-colors">
              <td className="px-6 py-4">
                <div className="flex items-center gap-3">
                  <div className="h-8 w-8 bg-base-800 flex items-center justify-center text-gold-500 font-bold">J</div>
                  <div>
                    <p className="text-sm font-bold text-ivory">Dr. Jane Smith</p>
                    <p className="text-xs text-base-500">jane.smith@hospital.org</p>
                  </div>
                </div>
              </td>
              <td className="px-6 py-4">
                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-none text-xs font-medium bg-clinical-teal/10 text-clinical-teal border border-clinical-teal/20">
                  <Shield className="h-3 w-3" /> Clinician
                </span>
              </td>
              <td className="px-6 py-4">
                <span className="inline-flex items-center gap-1.5 text-xs text-gold-500 uppercase tracking-widest">
                  <span className="h-1.5 w-1.5 rounded-full bg-gold-500 animate-pulse"></span>
                  Active
                </span>
              </td>
              <td className="px-6 py-4 text-right">
                <div className="flex justify-end gap-3 text-base-500">
                  <button className="hover:text-gold-500 transition-colors"><Edit2 className="h-4 w-4" /></button>
                  <button className="hover:text-clinical-rose transition-colors"><Trash2 className="h-4 w-4" /></button>
                </div>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>
  );
};
