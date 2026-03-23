import { FileText, Clock, CheckCircle, TrendingUp } from 'lucide-react';
import { useAuthStore } from '../../store/authStore';

export const ClinicianDashboard = () => {
  const { user } = useAuthStore();

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-display font-medium text-ivory tracking-wide">Welcome, {user?.name}</h1>
        <p className="text-warm-gray mt-1 font-medium">Your clinical workspace and recent activity</p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        <div className="bg-base-900 border border-base-800 p-6">
          <div className="flex items-center gap-4">
            <div className="h-12 w-12 flex items-center justify-center bg-clinical-teal/10 border border-clinical-teal/20 text-clinical-teal">
              <FileText className="h-6 w-6" />
            </div>
            <div>
              <p className="text-sm font-bold tracking-widest text-base-500 uppercase">Total Notes</p>
              <h3 className="text-2xl font-display font-bold text-ivory">142</h3>
            </div>
          </div>
        </div>
        
        <div className="bg-base-900 border border-base-800 p-6">
          <div className="flex items-center gap-4">
            <div className="h-12 w-12 flex items-center justify-center bg-gold-500/10 border border-gold-500/20 text-gold-500">
              <Clock className="h-6 w-6" />
            </div>
            <div>
              <p className="text-sm font-bold tracking-widest text-base-500 uppercase">Pending Review</p>
              <h3 className="text-2xl font-display font-bold text-ivory">14</h3>
            </div>
          </div>
        </div>

        <div className="bg-base-900 border border-base-800 p-6">
          <div className="flex items-center gap-4">
            <div className="h-12 w-12 flex items-center justify-center bg-clinical-slate/10 border border-clinical-slate/20 text-clinical-slate">
              <CheckCircle className="h-6 w-6" />
            </div>
            <div>
              <p className="text-sm font-bold tracking-widest text-base-500 uppercase">Approved</p>
              <h3 className="text-2xl font-display font-bold text-ivory">128</h3>
            </div>
          </div>
        </div>

        <div className="bg-base-900 border border-base-800 p-6">
          <div className="flex items-center gap-4">
            <div className="h-12 w-12 flex items-center justify-center bg-clinical-amber/10 border border-clinical-amber/20 text-clinical-amber">
              <TrendingUp className="h-6 w-6" />
            </div>
            <div>
              <p className="text-sm font-bold tracking-widest text-base-500 uppercase">NER Accuracy</p>
              <h3 className="text-2xl font-display font-bold text-ivory">94%</h3>
            </div>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-base-900 border border-base-800 p-6">
          <div className="flex justify-between items-center mb-6 border-b border-base-800 pb-4">
            <h2 className="text-sm font-bold tracking-widest text-base-500 uppercase">Recent Notes</h2>
            <button className="text-xs font-bold text-gold-500 hover:text-gold-400 uppercase tracking-widest transition-colors">View All</button>
          </div>
          <div className="space-y-4">
            {[
              { id: 'NT-5591', patient: 'Michael T.', date: 'Today, 09:42 AM', status: 'Pending' },
              { id: 'NT-5590', patient: 'Sarah K.', date: 'Yesterday, 14:15 PM', status: 'Approved' },
              { id: 'NT-5589', patient: 'David L.', date: 'Mar 21, 11:30 AM', status: 'Approved' },
            ].map((note, i) => (
              <div key={i} className="flex justify-between items-center group cursor-pointer border border-base-800 p-3 hover:border-gold-500/50 transition-colors bg-base-950/50">
                <div className="flex items-center gap-3">
                  <FileText className="h-5 w-5 text-base-600 group-hover:text-gold-500 transition-colors" />
                  <div>
                    <p className="text-sm font-bold text-ivory">{note.patient}</p>
                    <p className="text-xs text-base-500 tracking-wider font-mono">{note.id} • {note.date}</p>
                  </div>
                </div>
                <span className={`px-2 py-1 text-[10px] font-bold tracking-widest uppercase border ${
                  note.status === 'Approved' ? 'text-clinical-slate border-clinical-slate/30' : 'text-gold-500 border-gold-500/30'
                }`}>
                  {note.status}
                </span>
              </div>
            ))}
          </div>
        </div>
        
        <div className="bg-base-900 border border-base-800 p-6 flex flex-col items-center justify-center text-center space-y-4 min-h-[300px]">
          <div className="h-16 w-16 rounded-full border border-base-800 bg-base-950 flex flex-col items-center justify-center text-ivory/50">
            <div className="h-2 w-2 rounded-full bg-gold-500 animate-pulse mb-1"></div>
            <span className="text-[10px] font-bold uppercase tracking-widest text-gold-500">AI</span>
          </div>
          <p className="text-sm font-bold text-base-500 max-w-sm cursor-default">
            Create a new clinical note to let the Neural Extraction Engine assist you with ICD coding points and entity breakdowns.
          </p>
          <a href="/notes/new" className="inline-block border border-gold-500/50 hover:border-gold-500 bg-gold-500/10 text-gold-500 px-6 py-2.5 text-xs font-bold tracking-widest uppercase transition-all">
            Draft New Note
          </a>
        </div>
      </div>
    </div>
  );
};
