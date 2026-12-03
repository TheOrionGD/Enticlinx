import { useEffect, useState, useCallback } from 'react';
import { ClipboardList, Search, Play, AlertCircle, Filter, Activity, RefreshCw } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { auditApi, AuditReview } from '../../api/auditApi';
import { Spinner } from '../../components/ui/Spinner';
import { useConstantsStore } from '../../store/constantsStore';

export const ReviewQueue = () => {
  const [queue, setQueue] = useState<AuditReview[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [search, setSearch] = useState('');
  const [selectedSpecialty, setSelectedSpecialty] = useState('ALL');
  const navigate = useNavigate();
  const { departments } = useConstantsStore();
  const specialties = ['ALL', ...departments.map(d => d.name.toUpperCase())];

  const fetchQueue = useCallback(async () => {
    setIsLoading(true);
    try {
      const pending = await auditApi.getPendingReviews();
      setQueue(pending);
    } catch (error) {
      console.error('Failed to fetch review queue:', error);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchQueue();
  }, [fetchQueue]);

  const filteredQueue = queue.filter(item => {
    const matchesSearch = (item.note?.title || '').toLowerCase().includes(search.toLowerCase()) || 
                         item.note_id.toLowerCase().includes(search.toLowerCase()) ||
                         (item.note?.created_by || '').toLowerCase().includes(search.toLowerCase());
    const matchesSpecialty = selectedSpecialty === 'ALL' || (item.note?.title || '').toUpperCase().includes(selectedSpecialty);
    return matchesSearch && matchesSpecialty;
  });

  const handleStartBatch = () => {
    if (filteredQueue.length > 0) {
      navigate(`/auditor/review/${filteredQueue[0].id}`);
    }
  };

  return (
    <div className="flex-1 overflow-y-auto p-4 md:p-6 lg:p-8 bg-slate-50 min-h-screen">
      <div className="max-w-full">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-8">
          <div>
            <h1 className="text-2xl md:text-3xl font-display font-bold text-slate-900 tracking-tight">Review Queue</h1>
            <p className="text-slate-600 mt-1 font-medium">Notes requiring AI output validation</p>
          </div>
          <div className="flex gap-3">
            <button 
              onClick={fetchQueue}
              className="flex items-center justify-center border border-slate-200 bg-slate-50 p-2.5 text-slate-600 hover:text-slate-900 hover:border-slate-300 transition-colors rounded-lg"
            >
              <RefreshCw className={isLoading ? "h-5 w-5 animate-spin" : "h-5 w-5"} />
            </button>
            <button 
              onClick={handleStartBatch}
              disabled={filteredQueue.length === 0}
              className="flex items-center gap-2 bg-slate-900 text-slate-50 px-4 md:px-6 py-2.5 font-bold tracking-widest text-sm uppercase hover:bg-slate-800 transition-colors disabled:opacity-50 disabled:cursor-not-allowed rounded-lg"
            >
              <Play className="h-4 w-4" />
              Start Batch
            </button>
          </div>
        </div>

        {/* Load Capacity Warning */}
        {filteredQueue.length > 10 && (
          <div className="bg-amber-50 border border-amber-200 p-4 flex items-start gap-4 rounded-xl mb-6">
            <AlertCircle className="h-5 w-5 text-amber-600 shrink-0 mt-0.5" />
            <div>
              <h3 className="text-xs font-black text-amber-700 uppercase tracking-widest mb-1">Queue Load Advisory: Elevated</h3>
              <p className="text-sm text-amber-600">The current queue size is elevated. Priority routing is active to ensure critical cases are reviewed first.</p>
            </div>
          </div>
        )}

        <div className="bg-white rounded-2xl shadow-sm border border-slate-200 overflow-hidden mb-6">
          {/* Specialty Routing Tabs */}
          <div className="flex gap-1 border-b border-slate-200 p-1 overflow-x-auto">
            {specialties.map((spec) => (
              <button 
                key={spec} 
                onClick={() => setSelectedSpecialty(spec)}
                className={`px-4 py-2 text-[10px] font-bold tracking-widest uppercase transition-colors whitespace-nowrap rounded-md ${
                  selectedSpecialty === spec 
                    ? 'bg-slate-900 text-slate-50' 
                    : 'bg-slate-50 text-slate-500 hover:bg-slate-100 hover:text-slate-700'
                }`}
              >
                {spec} {spec !== 'ALL' && `(${queue.filter(item => (item.note?.title || '').toUpperCase().includes(spec)).length})`}
              </button>
            ))}
          </div>

          <div className="p-4 flex flex-col sm:flex-row gap-4">
            <div className="relative flex-1">
              <Search className="absolute left-4 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
              <input 
                type="text" 
                placeholder="Search by Note ID or Clinician..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="w-full bg-slate-50 border border-slate-200 pl-12 pr-4 py-3 text-slate-900 focus:border-slate-900 focus:outline-none transition-colors rounded-lg"
              />
            </div>
            <button 
              onClick={() => {
                const sorted = [...queue].sort((a, b) => a.average_confidence - b.average_confidence);
                setQueue(sorted);
              }}
              className="flex items-center gap-2 border border-slate-200 bg-slate-50 px-4 py-3 text-slate-700 font-bold tracking-widest text-xs uppercase hover:border-slate-300 hover:bg-slate-100 transition-colors rounded-lg whitespace-nowrap"
            >
              <Filter className="h-4 w-4" /> Priority Sort
            </button>
          </div>
        </div>

        <div className="bg-white rounded-2xl shadow-sm border border-slate-200 overflow-hidden">
          {isLoading && filteredQueue.length === 0 ? (
            <div className="flex h-32 items-center justify-center">
              <Spinner size="md" />
            </div>
          ) : (
            <table className="w-full text-left border-collapse">
              <thead className="bg-slate-50">
                <tr className="border-b border-slate-200">
                  <th className="px-6 py-4 text-[9px] font-bold text-slate-500 uppercase tracking-[0.2em]">Note ID</th>
                  <th className="px-6 py-4 text-[9px] font-bold text-slate-500 uppercase tracking-[0.2em]">Title / Specialty</th>
                  <th className="px-6 py-4 text-[9px] font-bold text-slate-500 uppercase tracking-[0.2em]">Clinician</th>
                  <th className="px-6 py-4 text-[9px] font-bold text-slate-500 uppercase tracking-[0.2em]">Confidence</th>
                  <th className="px-6 py-4 text-[9px] font-bold text-slate-500 uppercase tracking-[0.2em] text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredQueue.map((item) => (
                  <tr key={item.id} className="hover:bg-slate-50 transition-colors group">
                    <td className="px-6 py-4 font-mono text-sm text-slate-900">{(item.note_id || '').slice(0, 8).toUpperCase()}</td>
                    <td className="px-6 py-4">
                      <span className="text-[10px] bg-slate-100 border border-slate-200 px-2.5 py-1 text-slate-600 font-bold uppercase tracking-widest rounded-md">
                        {(item.note?.title || 'Untitled Record').toUpperCase()}
                      </span>
                    </td>
                    <td className="px-6 py-4 text-sm text-slate-900">{item.note?.created_by || 'Unknown'}</td>
                    <td className="px-6 py-4">
                      <div className="flex items-center gap-2">
                        <div className="w-full bg-slate-100 h-1.5 overflow-hidden rounded">
                          <div 
                            className={`h-full ${
                              item.average_confidence > 0.9 ? 'bg-slate-900' : 
                              item.average_confidence > 0.8 ? 'bg-slate-700' : 
                              item.average_confidence > 0.7 ? 'bg-slate-500' : 'bg-red-500'
                            }`} 
                            style={{ width: `${item.average_confidence * 100}%` }}
                          ></div>
                        </div>
                        <span className="text-xs font-bold text-slate-500 w-8">{Math.round(item.average_confidence * 100)}%</span>
                      </div>
                    </td>
                    <td className="px-6 py-4 text-right">
                      <button 
                        onClick={() => navigate(`/auditor/review/${item.id}`)}
                        className="border border-slate-200 bg-slate-50 text-slate-700 px-4 py-1.5 text-xs font-bold tracking-widest uppercase hover:bg-slate-900 hover:text-slate-50 transition-colors rounded-lg"
                      >
                        Review
                      </button>
                    </td>
                  </tr>
                ))}
                {filteredQueue.length === 0 && !isLoading && (
                  <tr>
                    <td colSpan={5} className="px-6 py-20 text-center text-slate-400 italic">
                      Great job! The review queue is empty.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          )}
        </div>
      </div>
    </div>
  );
};

