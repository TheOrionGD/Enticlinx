import { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Users } from 'lucide-react';

interface ActiveUser {
  id: string;
  name: string;
  role: string;
  color: string;
}

export const LivePresence = ({ noteId }: { noteId: string }) => {
  const [activeUsers, setActiveUsers] = useState<ActiveUser[]>([]);

  // Mock real-time presence feed
  useEffect(() => {
    // Initial mock state
    const roles = ['Auditor', 'Specialist'];
    const mockUsers: ActiveUser[] = [
      { id: 'usr-1', name: 'Dr. House', role: 'Auditor', color: 'bg-red-600' }
    ];
    
    setActiveUsers(mockUsers);
    
    // Simulate someone joining later
    const timer = setTimeout(() => {
      setActiveUsers(prev => [
        ...prev,
        { id: 'usr-2', name: 'Dr. Wilson', role: 'Specialist', color: 'bg-gold-dark' }
      ]);
    }, 4000);

    return () => clearTimeout(timer);
  }, [noteId]);

  if (activeUsers.length === 0) return null;

  return (
    <div className="flex items-center gap-3 border border-silver-medium bg-silver-light/80 backdrop-blur-sm px-3 py-1.5 rounded-full shadow-lg h-fit">
      <div className="flex items-center gap-1.5 pr-2 border-r border-silver-medium">
        <span className="relative flex h-2 w-2">
          <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-gold-500 opacity-75"></span>
          <span className="relative inline-flex rounded-full h-2 w-2 bg-gold-500"></span>
        </span>
        <span className="text-[10px] font-bold text-gold-500 tracking-widest uppercase">Live View</span>
      </div>
      
      <div className="flex -space-x-2">
        <AnimatePresence>
          {activeUsers.map((u, i) => (
            <motion.div
              initial={{ scale: 0, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0, opacity: 0 }}
              key={u.id}
              className={`h-6 w-6 rounded-full flex items-center justify-center text-[10px] font-bold text-silver-light border-2 border-silver-light ${u.color} shadow-sm z-${10-i} relative group cursor-help`}
            >
              {u.name.charAt(4) || u.name.charAt(0)}
              <div className="absolute top-8 left-1/2 -translate-x-1/2 bg-white border border-silver-medium px-2 py-1 text-[10px] text-text-primary whitespace-nowrap opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none rounded shadow-xl flex flex-col items-center z-50">
                <span className="font-bold">{u.name}</span>
                <span className="text-base-500 tracking-wider text-[8px] uppercase">{u.role}</span>
              </div>
            </motion.div>
          ))}
        </AnimatePresence>
      </div>
    </div>
  );
};

