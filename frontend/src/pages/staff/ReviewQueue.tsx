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
    const matchesSearch = item.note.title.toLowerCase().includes(search.toLowerCase()) || 
                         item.note_id.toLowerCase().includes(search.toLowerCase()) ||
                         item.note.created_by.toLowerCase().includes(search.toLowerCase());
    const matchesSpecialty = selectedSpecialty === 'ALL' || (item.note?.title || '').toUpperCase().includes(selectedSpecialty);
    return matchesSearch && matchesSpecialty;
  });

  const handleStartBatch = () => {
    if (filteredQueue.length > 0) {
      navigate(`/auditor/review/${filteredQueue[0].id}`);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-end justify-between">
        <div>
          <h1 className="text-2xl font-display font-medium text-text-primary tracking-wide">Review Queue</h1>
          <p className="text-text-secondary mt-1 font-medium">Notes requiring AI output validation</p>
        </div>
        <div className="flex gap-4">
          <button 
            onClick={fetchQueue}
            className="flex items-center justify-center border border-silver-medium bg-silver-light p-2 text-base-500 hover:text-text-primary transition-colors"
          >
            <RefreshCw className={isLoading ? "h-5 w-5 animate-spin" : "h-5 w-5"} />
          </button>
          <button 
            onClick={handleStartBatch}
            disabled={filteredQueue.length === 0}
            className="flex items-center gap-2 bg-gold-500 text-silver-light px-6 py-2 font-bold tracking-widest text-sm hover:bg-gold-400 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
          >
            <Play className="h-4 w-4" />
            START REVIEW BATCH
          </button>
        </div>
      </div>

      {/* Load Capacity Warning */}
      {filteredQueue.length > 10 && (
        <div className="bg-clinical-amber/10 border border-clinical-amber/30 p-4 flex items-start gap-4">
          <AlertCircle className="h-5 w-5 text-clinical-amber shrink-0 mt-0.5" />
          <div>
            <h3 className="text-xs font-bold text-clinical-amber tracking-widest uppercase mb-1">Queue Load Advisory: Elevated</h3>
            <p className="text-sm text-base-400">The current queue size is elevated. Priority routing is active to ensure critical cases are reviewed first.</p>
          </div>
        </div>
      )}

      <div className="bg-white border border-silver-medium p-4 flex flex-col gap-4">
        {/* Specialty Routing Tabs */}
        <div className="flex gap-2 border-b border-silver-medium pb-4 overflow-x-auto">
          {specialties.map((spec) => (
            <button 
              key={spec} 
              onClick={() => setSelectedSpecialty(spec)}
              className={`px-4 py-2 text-[10px] font-bold tracking-widest uppercase transition-colors whitespace-nowrap ${selectedSpecialty === spec ? 'bg-gold-500/10 text-gold-500 border border-gold-500/30' : 'bg-silver-light text-base-500 border border-silver-medium hover:text-text-primary'}`}
            >
              {spec} {spec !== 'ALL' && `(${queue.filter(item => (item.note?.title || '').toUpperCase().includes(spec)).length})`}
            </button>
          ))}
        </div>

        <div className="flex gap-4">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-base-500" />
            <input 
              type="text" 
              placeholder="Search by Note ID or Clinician..." 
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full bg-silver-light border border-silver-medium py-2 pl-10 pr-4 text-text-primary focus:border-gold-500 focus:outline-none transition-colors"
            />
          </div>
          <button 
            onClick={() => {
              const sorted = [...queue].sort((a, b) => a.average_confidence - b.average_confidence);
              setQueue(sorted);
            }}
            className="flex items-center gap-2 border border-silver-medium bg-silver-light px-4 py-2 text-text-primary font-bold tracking-widest text-xs uppercase hover:border-gold-500 transition-colors"
          >
            <Filter className="h-4 w-4" /> Priority Sort
          </button>
        </div>
      </div>

      <div className="bg-white border border-silver-medium overflow-x-auto">
        {isLoading && filteredQueue.length === 0 ? (
          <div className="flex h-32 items-center justify-center">
            <Spinner size="md" />
          </div>
        ) : (
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-silver-medium bg-silver-light/50">
                <th className="px-6 py-4 text-xs font-bold tracking-widest text-base-500 uppercase">Note ID</th>
                <th className="px-6 py-4 text-xs font-bold tracking-widest text-base-500 uppercase">Title / Specialty</th>
                <th className="px-6 py-4 text-xs font-bold tracking-widest text-base-500 uppercase">Clinician</th>
                <th className="px-6 py-4 text-xs font-bold tracking-widest text-base-500 uppercase">Confidence</th>
                <th className="px-6 py-4 text-xs font-bold tracking-widest text-base-500 uppercase text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-silver-medium">
              {filteredQueue.map((item) => (
                <tr key={item.id} className="hover:bg-silver-medium/50 transition-colors">
                  <td className="px-6 py-4 font-mono text-sm text-text-primary">{(item.note_id || '').slice(0, 8).toUpperCase()}</td>
                  <td className="px-6 py-4">
                    <span className="text-[10px] bg-silver-light border border-silver-medium px-2 py-1 text-base-400 font-bold uppercase tracking-widest">
                      {(item.note?.title || 'Untitled Record').toUpperCase()}
                    </span>
                  </td>
                  <td className="px-6 py-4 text-sm text-text-primary">{item.note.created_by}</td>
                  <td className="px-6 py-4">
                    <div className="flex items-center gap-2">
                      <div className="w-full bg-silver-light h-1.5 overflow-hidden">
                        <div 
                          className={`h-full ${item.average_confidence > 0.9 ? 'bg-gold-dark' : item.average_confidence > 0.8 ? 'bg-gold-500' : 'bg-red-600'}`} 
                          style={{ width: `${item.average_confidence * 100}%` }}
                        ></div>
                      </div>
                      <span className="text-xs font-bold text-base-400 w-8">{Math.round(item.average_confidence * 100)}%</span>
                    </div>
                  </td>
                  <td className="px-6 py-4 text-right">
                    <button 
                      onClick={() => navigate(`/auditor/review/${item.id}`)}
                      className="border border-silver-medium bg-silver-light text-gold-500 px-4 py-1.5 text-xs font-bold tracking-widest uppercase hover:border-gold-500 transition-colors"
                    >
                      Review
                    </button>
                  </td>
                </tr>
              ))}
              {filteredQueue.length === 0 && !isLoading && (
                <tr>
                  <td colSpan={5} className="px-6 py-20 text-center text-silver-dark italic">
                    Great job! The review queue is empty.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
};

