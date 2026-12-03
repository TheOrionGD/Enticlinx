import { useState, useEffect, useCallback } from 'react';
import { Search, Hash, ChevronRight, AlertCircle, Database } from 'lucide-react';
import { ICDResult, ApiError } from '../types';
import { icdApi } from '../api/icdApi';
import { Card } from '../components/ui/Card';
import { Spinner } from '../components/ui/Spinner';
import { EmptyState } from '../components/ui/EmptyState';
import { motion } from 'motion/react';

export const ICDBrowser = () => {
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<ICDResult[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<ApiError | null>(null);
  const [page, setPage] = useState(1);
  const [totalCount, setTotalCount] = useState(0);
  const itemsPerPage = 5;

  const performSearch = useCallback(async (searchQuery: string) => {
    if (searchQuery.length < 2) {
      setResults([]);
      setTotalCount(0);
      return;
    }

    setIsLoading(true);
    setError(null);
    try {
      const response = await icdApi.search({
        query: searchQuery,
        limit: 100, // Fetch more for client-side pagination
        offset: 0,
        fuzzy: true, // Enable fuzzy search for better UX
      });
      setResults(response.results);
      setTotalCount(response.total);
      setPage(1);
    } catch (err) {
      setError(err as ApiError);
      setResults([]);
      setTotalCount(0);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    const timer = setTimeout(() => {
      performSearch(query);
    }, 300);

    return () => clearTimeout(timer);
  }, [query, performSearch]);

  const paginatedResults = results.slice((page - 1) * itemsPerPage, page * itemsPerPage);
  const totalPages = Math.ceil(totalCount / itemsPerPage);

  const highlightMatch = (text: string, match: string) => {
    if (!match) return text;
    const parts = text.split(new RegExp(`(${match})`, 'gi'));
    return (
      <>
        {parts.map((part, i) => 
          part.toLowerCase() === match.toLowerCase() ? (
            <span key={i} className="text-blue-slate bg-blue-slate/10 px-0.5">{part}</span>
          ) : (
            part
          )
        )}
      </>
    );
  };

  return (
    <div className="space-y-10">
      <div className="border-b border-cool-steel pb-8">
        <h1 className="text-4xl font-display font-bold tracking-tight text-text-primary uppercase">ICD Registry</h1>
        <p className="mt-2 text-[10px] font-bold tracking-[0.2em] text-blue-slate uppercase">Clinical Ontology Search Engine</p>
      </div>

      <Card className="p-8 panel-clinical">
        <div className="relative">
          <Search className="absolute left-6 top-1/2 h-5 w-5 -translate-y-1/2 text-cool-steel" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="SEARCH BY CODE OR SEMANTIC DESCRIPTION..."
            className="w-full bg-light-cyan border border-cool-steel py-5 pl-16 pr-6 text-sm font-bold tracking-widest text-text-primary placeholder:text-cool-steel focus:border-blue-slate/50 focus:outline-none transition-colors uppercase"
          />
        </div>
      </Card>

      {error ? (
        <EmptyState
          icon={AlertCircle}
          title="Registry Connection Error"
          description={error.message || "Unable to synchronize with the clinical ontology database."}
          action={<Button onClick={() => performSearch(query)}>Retry Connection</Button>}
        />
      ) : (
        <div className="grid gap-px bg-cool-steel border border-cool-steel rounded-panel overflow-hidden">
          {isLoading ? (
            <div className="bg-light-cyan py-32">
              <Spinner size="lg" />
            </div>
          ) : paginatedResults.length > 0 ? (
            <>
              {paginatedResults.map((result, index) => (
                <motion.div
                  key={result.code}
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  transition={{ delay: index * 0.05 }}
                >
                  <div className="group flex items-center justify-between bg-light-cyan p-8 transition-all duration-300 hover:bg-white">
                    <div className="flex items-center gap-8">
                      <div className="flex h-12 w-12 items-center justify-center bg-white border border-cool-steel text-blue-slate group-hover:text-blue-slate/80 transition-colors">
                        <Hash className="h-6 w-6" />
                      </div>
                      <div>
                        <h3 className="text-xl font-display font-bold text-text-primary tracking-wider group-hover:text-blue-slate transition-colors">
                          {highlightMatch(result.code, query)}
                        </h3>
                        <p className="text-[11px] font-medium text-text-secondary tracking-wide mt-1 uppercase">
                          {highlightMatch(result.description, query)}
                        </p>
                      </div>
                    </div>
                    <button className="flex items-center gap-3 text-[10px] font-bold tracking-[0.2em] text-cool-steel hover:text-blue-slate transition-colors uppercase">
                      View Protocol
                      <ChevronRight className="h-4 w-4" />
                    </button>
                  </div>
                </motion.div>
              ))}
              
              {totalPages > 1 && (
                <div className="bg-light-cyan p-6 flex items-center justify-center gap-6 border-t border-cool-steel">
                  <button 
                    onClick={() => setPage(p => Math.max(1, p - 1))}
                    disabled={page === 1}
                    className="text-[10px] font-bold tracking-widest text-cool-steel hover:text-blue-slate disabled:opacity-30 uppercase transition-colors"
                  >
                    Previous
                  </button>
                  <span className="text-[10px] font-bold tracking-[0.3em] text-cool-steel uppercase">
                    Page {page} of {totalPages}
                  </span>
                  <button 
                    onClick={() => setPage(p => Math.min(totalPages, p + 1))}
                    disabled={page === totalPages}
                    className="text-[10px] font-bold tracking-widest text-cool-steel hover:text-blue-slate disabled:opacity-30 uppercase transition-colors"
                  >
                    Next
                  </button>
                </div>
              )}
            </>
          ) : query.length > 1 ? (
            <EmptyState
              icon={Database}
              title="No Matching Sequences"
              description={`No ontology records match the query parameters for "${query}".`}
            />
          ) : (
            <EmptyState
              icon={Search}
              title="Initialize Registry Query"
              description="Enter at least 2 characters to start searching the ICD-10 clinical ontology database."
            />
          )}
        </div>
      )}

      <div className="flex items-center justify-between text-[9px] font-bold tracking-[0.2em] text-cool-steel uppercase border-t border-cool-steel pt-8">
        <p>Registry Version: 2024.Q1.v2-PRO</p>
        <div className="flex gap-8">
          <button className="hover:text-text-secondary transition-colors">Download Dataset</button>
          <button className="hover:text-text-secondary transition-colors">Neural API Docs</button>
        </div>
      </div>
    </div>
  );
};

// Helper Button component for ICDBrowser if needed, but using native for simplicity in this file
const Button = ({ children, onClick, variant = 'primary' }: any) => (
  <button 
    onClick={onClick}
    className={`px-6 py-2.5 text-[10px] font-bold tracking-widest uppercase transition-all ${
      variant === 'primary' 
        ? 'bg-blue-slate text-text-primary hover:bg-blue-slate/90' 
        : 'border border-cool-steel text-text-primary hover:bg-white'
    }`}
  >
    {children}
  </button>
);

