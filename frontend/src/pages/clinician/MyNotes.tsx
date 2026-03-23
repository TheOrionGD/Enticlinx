import { FileText, Search, Filter, ArrowRight } from 'lucide-react';
import { useAuthStore } from '../../store/authStore';
import { Link } from 'react-router-dom';

export const MyNotes = () => {
  const { user } = useAuthStore();

  return (
    <div className="space-y-6">
      <div className="flex items-end justify-between">
        <div>
          <h1 className="text-2xl font-display font-medium text-ivory tracking-wide">My Notes</h1>
          <p className="text-warm-gray mt-1 font-medium">Browse and manage your personal clinical notes</p>
        </div>
        <Link to="/notes/new" className="flex items-center gap-2 bg-gold-500 text-base-950 px-4 py-2 font-bold tracking-widest text-sm hover:bg-gold-400 transition-colors">
          <FileText className="h-4 w-4" />
          CREATE NOTE
        </Link>
      </div>

      <div className="bg-base-900 border border-base-800 p-4 flex gap-4">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-base-500" />
          <input 
            type="text" 
            placeholder="Search notes by ID, patient name, or keyword..." 
            className="w-full bg-base-950 border border-base-800 py-2 pl-10 pr-4 text-ivory focus:border-gold-500 focus:outline-none transition-colors"
          />
        </div>
        <button className="flex items-center gap-2 border border-base-800 bg-base-950 px-4 py-2 text-ivory font-bold tracking-widest text-xs uppercase hover:border-gold-500 transition-colors">
          <Filter className="h-4 w-4" />
          Filter
        </button>
      </div>

      <div className="space-y-4">
        {[
          { id: 'NT-5591', patient: 'Michael T.', ptId: 'PT-8941', status: 'Pending Review', entities: 12, date: 'Today, 09:42 AM' },
          { id: 'NT-5590', patient: 'Sarah K.', ptId: 'PT-3105', status: 'Approved', entities: 8, date: 'Yesterday, 14:15 PM' },
          { id: 'NT-5589', patient: 'David L.', ptId: 'PT-4482', status: 'Approved', entities: 5, date: 'Mar 21, 11:30 AM' },
          { id: 'NT-5588', patient: 'Emma W.', ptId: 'PT-1290', status: 'Flagged', entities: 14, date: 'Mar 20, 16:45 PM' },
        ].map((note, i) => (
          <div key={note.id} className="bg-base-900 border border-base-800 p-4 hover:border-gold-500/50 transition-colors group flex items-center justify-between">
            <div className="flex gap-6 items-center flex-1">
              <div className="h-12 w-12 bg-base-950 border border-base-800 flex items-center justify-center text-base-500 group-hover:text-gold-500 transition-colors shrink-0">
                <FileText className="h-5 w-5" />
              </div>
              <div>
                <div className="flex items-center gap-3 mb-1">
                  <h3 className="text-lg font-bold text-ivory">{note.patient}</h3>
                  <span className="text-xs font-mono text-base-500 bg-base-950 px-1.5 py-0.5 border border-base-800">{note.ptId}</span>
                </div>
                <div className="flex gap-4 text-xs font-bold tracking-widest text-base-500 uppercase">
                  <span>Note ID: <span className="text-ivory">{note.id}</span></span>
                  <span>•</span>
                  <span>Extracted: <span className="text-clinical-teal">{note.entities} Entities</span></span>
                  <span>•</span>
                  <span>{note.date}</span>
                </div>
              </div>
            </div>
            <div className="flex items-center gap-6">
              <span className={`px-2.5 py-1 text-[10px] font-bold tracking-widest uppercase border ${
                note.status === 'Approved' ? 'text-clinical-slate border-clinical-slate/30' : 
                note.status === 'Flagged' ? 'text-clinical-rose border-clinical-rose/30 bg-clinical-rose/5' :
                'text-gold-500 border-gold-500/30'
              }`}>
                {note.status}
              </span>
              <button className="h-8 w-8 flex items-center justify-center border border-base-800 bg-base-950 text-base-500 hover:text-gold-500 hover:border-gold-500 transition-colors">
                <ArrowRight className="h-4 w-4" />
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};
