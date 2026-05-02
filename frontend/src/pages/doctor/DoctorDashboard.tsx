import { useEffect, useState, useCallback } from 'react';
import { FileText, Clock, CheckCircle, TrendingUp } from 'lucide-react';
import { useNavigate, Link } from 'react-router-dom';
import { useAuthStore } from '../../store/authStore';
import { useNoteStore } from '../../store/noteStore';
import { dashboardApi, RoleDashboardStats } from '../../api/dashboardApi';
import { useConstantsStore } from '../../store/constantsStore';
import { Spinner } from '../../components/ui/Spinner';
import { Badge } from '../../components/ui/Badge';

export const ClinicianDashboard = () => {
  const { user } = useAuthStore();
  const { notes, fetchNotes, isLoading: isLoadingNotes } = useNoteStore();
  const [stats, setStats] = useState<RoleDashboardStats | null>(null);
  const [isLoadingStats, setIsLoadingStats] = useState(false);
  const navigate = useNavigate();
  const { roles } = useConstantsStore();

  const fetchData = useCallback(async () => {
    setIsLoadingStats(true);
    try {
      const dashboardStats = await dashboardApi.getStats(roles.CLINICIAN || 'doctor');
      setStats(dashboardStats);
      await fetchNotes();
    } catch (error) {
      console.error('Failed to fetch clinician dashboard data:', error);
    } finally {
      setIsLoadingStats(false);
    }
  }, [fetchNotes]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const recentNotes = notes.slice(0, 3);

  if (isLoadingStats && !stats) {
    return (
      <div className="flex h-[60vh] items-center justify-center">
        <Spinner size="lg" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-display font-medium text-text-primary tracking-wide">Welcome, {user?.name}</h1>
          <p className="text-text-secondary mt-1 font-medium">Your clinical workspace and recent activity</p>
        </div>
        <button 
          onClick={fetchData}
          className="p-2 text-base-500 hover:text-text-primary transition-colors"
          title="Refresh Dashboard"
        >
          <TrendingUp className="h-5 w-5 rotate-90" />
        </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        <div className="bg-white border border-silver-medium p-6 shadow-sm border-t-2 border-t-gold-medium/30 transition-all hover:shadow-md">
          <div className="flex items-center gap-4">
            <div className="h-12 w-12 flex items-center justify-center bg-gold-light border border-gold-medium/20 text-gold-dark">
              <FileText className="h-6 w-6" />
            </div>
            <div>
              <p className="text-sm font-bold tracking-widest text-text-secondary uppercase">Total Notes</p>
              <h3 className="text-2xl font-display font-bold text-text-primary">{stats?.notes_created || 0}</h3>
            </div>
          </div>
        </div>
        
        <div className="bg-white border border-silver-medium p-6 shadow-sm border-t-2 border-t-gold-medium/30 transition-all hover:shadow-md">
          <div className="flex items-center gap-4">
            <div className="h-12 w-12 flex items-center justify-center bg-gold-medium shadow-[0_0_15px_rgba(255,215,0,0.15)] text-silver-dark">
              <Clock className="h-6 w-6" />
            </div>
            <div>
              <p className="text-sm font-bold tracking-widest text-text-secondary uppercase">Pending Review</p>
              <h3 className="text-2xl font-display font-bold text-text-primary">{stats?.pending_notes || 0}</h3>
            </div>
          </div>
        </div>

        <div className="bg-white border border-silver-medium p-6 shadow-sm border-t-2 border-t-gold-medium/30 transition-all hover:shadow-md">
          <div className="flex items-center gap-4">
            <div className="h-12 w-12 flex items-center justify-center bg-silver-medium border border-silver-dark/20 text-text-primary">
              <CheckCircle className="h-6 w-6" />
            </div>
            <div>
              <p className="text-sm font-bold tracking-widest text-text-secondary uppercase">Patients</p>
              <h3 className="text-2xl font-display font-bold text-text-primary">{stats?.patients_handled || 0}</h3>
            </div>
          </div>
        </div>

        <div className="bg-white border border-silver-medium p-6 shadow-sm border-t-2 border-t-gold-medium/30 transition-all hover:shadow-md">
          <div className="flex items-center gap-4">
            <div className="h-12 w-12 flex items-center justify-center bg-gold-light border border-gold-medium/20 text-gold-dark">
              <TrendingUp className="h-6 w-6" />
            </div>
            <div>
              <p className="text-sm font-bold tracking-widest text-text-secondary uppercase">Notes Today</p>
              <h3 className="text-2xl font-display font-bold text-text-primary">{stats?.notes_today || 0}</h3>
            </div>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white border border-silver-medium p-6 shadow-sm">
          <div className="flex justify-between items-center mb-6 border-b border-silver-medium pb-4">
            <h2 className="text-sm font-bold tracking-widest text-gold-dark uppercase">Recent Notes</h2>
            <button 
              onClick={() => navigate('/clinician/notes')}
              className="text-xs font-bold text-gold-medium hover:text-gold-dark uppercase tracking-widest transition-colors"
            >
              View All
            </button>
          </div>
          <div className="space-y-4">
            {recentNotes.length > 0 ? (
              recentNotes.map((note) => (
                <div 
                  key={note.id} 
                  onClick={() => navigate(`/notes/${note.id}`)}
                  className="flex justify-between items-center group cursor-pointer border border-silver-medium p-3 hover:border-gold-medium transition-colors bg-silver-light/20"
                >
                  <div className="flex items-center gap-3">
                    <FileText className="h-5 w-5 text-text-secondary group-hover:text-gold-medium transition-colors" />
                    <div>
                      <p className="text-sm font-bold text-text-primary">{note.patient_name || 'Anonymous Patient'}</p>
                      <p className="text-xs text-text-secondary tracking-wider font-mono">
                        {(note.id || '').split('-')[0].toUpperCase()} • {new Date(note.created_at).toLocaleDateString()}
                      </p>
                    </div>
                  </div>
                  <Badge variant={note.status === 'processed' ? 'processed' : 'pending'}>
                    {note.status}
                  </Badge>
                </div>
              ))
            ) : (
              <div className="py-10 text-center text-sm text-text-secondary italic">
                No recent notes found.
              </div>
            )}
          </div>
        </div>
        
        <div className="bg-white border border-silver-medium p-6 flex flex-col items-center justify-center text-center space-y-4 min-h-[300px] shadow-sm">
          <div className="h-16 w-16 rounded-full border border-silver-medium bg-silver-light flex flex-col items-center justify-center text-silver-dark shadow-inner">
            <div className="h-2 w-2 rounded-full bg-gold-medium shadow-[0_0_8px_rgba(255,215,0,0.6)] animate-pulse mb-1"></div>
            <span className="text-[10px] font-bold uppercase tracking-widest text-gold-dark">AI</span>
          </div>
          <p className="text-sm font-bold text-text-secondary max-w-sm cursor-default">
            Create a new clinical note to let the Neural Extraction Engine assist you with ICD coding points and entity breakdowns.
          </p>
          <Link to="/notes/new" className="inline-block border border-gold-medium/50 hover:border-gold-medium bg-gold-medium text-silver-dark px-6 py-2.5 text-xs font-bold tracking-widest uppercase transition-all shadow-md active:scale-95">
            Draft New Note
          </Link>
        </div>
      </div>
    </div>
  );
};

