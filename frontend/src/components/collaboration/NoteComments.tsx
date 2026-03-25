import { useState } from 'react';
import { MessageSquare, Send, X, MoreVertical } from 'lucide-react';
import { useAuthStore } from '../../store/authStore';
import { motion, AnimatePresence } from 'motion/react';
import { cn } from '../../lib/utils'; // Assumes cn exists

export const NoteComments = ({ isOpen, onClose, noteId }: { isOpen: boolean, onClose: () => void, noteId: string }) => {
  const { user } = useAuthStore();
  const [messages, setMessages] = useState([
    { id: 1, sender: 'Dr. House', role: 'Auditor', time: '10:42 AM', content: 'Can we verify the exact dosage of Lisinopril mentioned here?', isSelf: false },
    { id: 2, sender: 'System', role: 'AI Agent', time: '10:43 AM', content: 'Contextual flag: "Lisinopril 10mg" was extracted with 72% confidence.', isSystem: true },
  ]);
  const [reply, setReply] = useState('');

  const handleSend = () => {
    if (!reply.trim()) return;
    setMessages(prev => [...prev, {
      id: Date.now(),
      sender: user?.name || 'Unknown',
      role: user?.role || 'Clinician',
      time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      content: reply,
      isSelf: true
    }]);
    setReply('');
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          initial={{ x: '100%' }}
          animate={{ x: 0 }}
          exit={{ x: '100%' }}
          transition={{ type: 'spring', damping: 25, stiffness: 200 }}
          className="fixed top-20 right-0 bottom-0 w-[400px] border-l border-silver-medium bg-silver-light z-30 flex flex-col shadow-[-20px_0_40px_rgba(0,0,0,0.5)]"
        >
           <div className="h-16 border-b border-silver-medium flex items-center justify-between px-6 bg-white/50 backdrop-blur-sm shrink-0">
             <div className="flex items-center gap-3">
               <MessageSquare className="h-4 w-4 text-gold-500" />
               <h2 className="text-sm font-bold tracking-widest text-text-primary uppercase">Case Discussion</h2>
             </div>
             <button onClick={onClose} className="p-2 text-base-500 hover:text-text-primary transition-colors">
               <X className="h-5 w-5" />
             </button>
           </div>

           <div className="flex-1 overflow-y-auto p-6 space-y-6">
              {messages.map((msg) => (
                msg.isSystem ? (
                  <div key={msg.id} className="flex flex-col items-center my-4 group">
                    <span className="text-[10px] font-bold tracking-widest text-base-500 uppercase bg-white px-3 py-1 border border-silver-medium">{msg.time}</span>
                    <p className="text-xs text-center text-clinical-amber bg-clinical-amber/10 border border-clinical-amber/20 px-4 py-2 mt-2 w-full mx-auto">
                      {msg.content}
                    </p>
                  </div>
                ) : (
                  <div key={msg.id} className={`flex flex-col ${msg.isSelf ? 'items-end' : 'items-start'}`}>
                    <div className={`flex items-baseline gap-2 mb-1 ${msg.isSelf ? 'flex-row-reverse' : 'flex-row'}`}>
                      <span className="text-xs font-bold text-text-primary">{msg.isSelf ? 'You' : msg.sender}</span>
                      <span className="text-[9px] font-bold text-gold-500 tracking-widest uppercase">{msg.role}</span>
                      <span className="text-[10px] text-base-600">{msg.time}</span>
                    </div>
                    <div className={`p-3 max-w-[85%] text-sm shadow-md border ${
                      msg.isSelf 
                        ? 'bg-white border-silver-medium text-text-primary' 
                        : 'bg-silver-light border-silver-medium text-text-primary'
                    }`}>
                      {msg.content}
                    </div>
                  </div>
                )
              ))}
           </div>

           <div className="p-4 border-t border-silver-medium bg-white shrink-0">
             <div className="flex items-end gap-2 bg-silver-light border border-silver-medium p-1 focus-within:border-gold-500 transition-colors">
               <button className="p-2 text-base-500 hover:text-text-primary transition-colors h-10 w-10 flex items-center justify-center shrink-0">
                 <MoreVertical className="h-4 w-4" />
               </button>
               <textarea 
                 value={reply}
                 onChange={e => setReply(e.target.value)}
                 onKeyDown={e => {
                   if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); handleSend(); }
                 }}
                 placeholder="Reply contextually..."
                 className="w-full bg-transparent text-sm text-text-primary resize-none py-2.5 focus:outline-none min-h-[40px] max-h-[120px]"
                 rows={1}
               />
               <button 
                onClick={handleSend}
                disabled={!reply.trim()}
                className="h-10 w-10 bg-gold-500 text-silver-light flex items-center justify-center hover:bg-gold-400 disabled:opacity-50 disabled:hover:bg-gold-500 transition-colors shrink-0"
               >
                 <Send className="h-4 w-4" />
               </button>
             </div>
             <p className="text-[9px] text-center text-base-600 font-bold tracking-widest mt-2 uppercase">Press Enter to send</p>
           </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};

