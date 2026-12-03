import React, { useState, useCallback, useEffect, useRef } from 'react';
import { useWebSocket } from '../../hooks/useWebSocket';
import { useAuthStore } from '../../store/authStore';
import { useQuickChatStore } from '../../store/quickChatStore';
import { usersApi, UserRecord } from '../../api/usersApi';
import { cn } from '../../lib/utils';
import { WSMessage } from '../../types';
import { Search, User as UserIcon, MessageCircle } from 'lucide-react';

/**
 * User Chat Panel - Fully functional real-time messaging
 * WS /api/v1/ws/{role} where role = authStore.user.role (dynamic CLINICIAN/AUDITOR)
 * Sends: {type: 'chat_message', target_user_id, content, from_user_id}
 * Receives: Backend ConnectionManager.send_to_user(target_user_id)
 * Role-based, private user-to-user chat
 */
interface UserChatPanelProps {
  hideHeader?: boolean;
}

export default function UserChatPanel({ hideHeader = false }: UserChatPanelProps) {
  const [messages, setMessages] = useState<WSMessage[]>([]);
  const [inputContent, setInputContent] = useState('');
  const [targetUserId, setTargetUserId] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [availableUsers, setAvailableUsers] = useState<UserRecord[]>([]);
  const [connectedStatus, setConnectedStatus] = useState<'disconnected' | 'connecting' | 'connected'>('disconnected');
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const { user } = useAuthStore();
  const { setWSConnected } = useQuickChatStore();

  const role = user?.role || 'user';

  const [typingUsers, setTypingUsers] = useState<Record<string, string>>({});
  const typingTimeoutRef = useRef<Record<string, NodeJS.Timeout>>({});

  const { connected, send } = useWebSocket({
    role,
    enabled: !!user,
    onMessage: (msg: WSMessage) => {
      if (msg.type === 'chat_message') {
        // Only show incoming messages targeted to me, excluding own echoed messages
        if (msg.target_user_id === user?.id && msg.from_user_id !== user?.id) {
          setMessages((prev) => [...prev, msg]);
          
          // Clear typing indicator for this user if message received
          if (msg.from_user_id) {
            setTypingUsers(prev => {
              const next = { ...prev };
              delete next[msg.from_user_id!];
              return next;
            });
          }
        }
      }
      if (msg.type === 'typing') {
        if (msg.from_user_id && msg.from_user_id !== user?.id && msg.target_user_id === user?.id) {
          setTypingUsers(prev => ({ ...prev, [msg.from_user_id!]: msg.from_username || 'Someone' }));
          
          // Clear timeout if exists
          if (typingTimeoutRef.current[msg.from_user_id!]) {
            clearTimeout(typingTimeoutRef.current[msg.from_user_id!]);
          }
          
          // Set new timeout to clear indicator
          typingTimeoutRef.current[msg.from_user_id!] = setTimeout(() => {
            setTypingUsers(prev => {
              const next = { ...prev };
              delete next[msg.from_user_id!];
              return next;
            });
          }, 3000);
        }
      }
      if (msg.type === 'connected') {
        setConnectedStatus('connected');
        setWSConnected(true);
      }
      if (msg.type === 'error') {
        setConnectedStatus('disconnected');
        setWSConnected(false);
      }
    },
  });

  const handleTyping = () => {
    if (!targetUserId || !user || !connected) return;
    send({
      type: 'typing',
      from_user_id: user.id,
      from_username: user.name || user.email,
      target_user_id: targetUserId,
      timestamp: new Date().toISOString()
    });
  };

  useEffect(() => {
    if (connected) {
      setConnectedStatus('connected');
      setWSConnected(true);
    } else {
      setConnectedStatus('connecting');
      setWSConnected(false);
    }
  }, [connected, setWSConnected]);

  useEffect(() => {
    const fetchUsers = async () => {
      try {
        const users = await usersApi.getAll();
        setAvailableUsers(users.filter(u => u.id !== user?.id));
      } catch (e) {
        console.error('Failed to fetch users for chat:', e);
      }
    };
    if (user) fetchUsers();
  }, [user]);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages]);

  const sendChatMessage = useCallback(() => {
    if (!inputContent.trim() || !targetUserId.trim() || !user) return;

    const chatMsg: WSMessage = {
      type: 'chat_message',
      from_user_id: user.id,
      from_username: user.name || user.email || user.id,
      target_user_id: targetUserId,
      content: inputContent,
      timestamp: new Date().toISOString(),
    };

    send(chatMsg);
    
    // Add own message to local state
    setMessages((prev) => [...prev, chatMsg]);
    setInputContent('');
  }, [inputContent, targetUserId, user, send]);

  const handleKeyPress = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      sendChatMessage();
    }
  };

  const filteredUsers = availableUsers.filter(u => 
    u.name?.toLowerCase().includes(searchQuery.toLowerCase()) || 
    u.email?.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const selectedUser = availableUsers.find(u => u.id === targetUserId);

  const isSendDisabled = !inputContent.trim() || !targetUserId.trim() || !user || !connected;

  return (
    <div className="h-full flex flex-col bg-transparent">
      {/* Header */}
      {!hideHeader && (
        <div className="p-8 border-b border-white/10 bg-white/[0.02] backdrop-blur-xl sticky top-0 z-10">
          <div className="flex flex-col gap-1">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="h-2 w-2 bg-emerald-500 shadow-[0_0_10px_rgba(16,185,129,0.8)] animate-pulse" />
                <h2 className="text-[13px] font-black tracking-[0.4em] text-white uppercase">
                  Collaborative Intelligence
                </h2>
              </div>
              <span className={cn(
                'px-3 py-1 border text-[8px] font-black uppercase tracking-widest',
                connectedStatus === 'connected' ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/30' :
                connectedStatus === 'connecting' ? 'bg-yellow-500/10 text-yellow-400 border-yellow-500/30 animate-pulse' :
                'bg-white/5 text-slate-500 border-white/10'
              )}>
                {connectedStatus === 'connected' ? 'Link Established' : connectedStatus === 'connecting' ? 'Synchronizing...' : 'Offline'}
              </span>
            </div>
            <p className="text-[9px] font-black tracking-[0.2em] text-slate-400 uppercase mt-1.5 opacity-70">
              Internal Node: {user?.id.slice(-12).toUpperCase()} // encrypted channel
            </p>
          </div>
        </div>
      )}

      {/* User Selection */}
      <div className="px-8 py-6 border-b border-white/5 bg-white/[0.01]">
        <div className="relative">
          <label className="text-[8px] font-black text-indigo-400 uppercase tracking-[0.3em] mb-3 block">
            Select Target Operator
          </label>
          <div className="relative group">
            <UserIcon className="absolute left-4 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-slate-500 group-focus-within:text-indigo-400 transition-colors" />
            <select 
              value={targetUserId}
              onChange={(e) => setTargetUserId(e.target.value)}
              className="w-full glass-surface border-white/10 pl-12 pr-6 py-3 text-[11px] font-bold text-slate-300 focus:border-indigo-500/50 appearance-none transition-all cursor-pointer uppercase tracking-wider"
            >
              <option value="" className="bg-slate-900">Select Team Member...</option>
              {availableUsers.map(u => (
                <option key={u.id} value={u.id} className="bg-slate-900">{u.name || u.email} [{u.role}]</option>
              ))}
            </select>
          </div>
          {selectedUser && (
            <div className="mt-4 flex items-center justify-between glass-surface border-emerald-500/20 bg-emerald-500/5 p-3">
              <div className="flex items-center gap-3">
                <div className="h-1.5 w-1.5 rounded-full bg-emerald-500 shadow-[0_0_8px_rgba(16,185,129,0.5)]" />
                <span className="text-[9px] font-black text-emerald-400 tracking-[0.2em] uppercase">Target: {selectedUser.name || selectedUser.email}</span>
              </div>
              <button onClick={() => setTargetUserId('')} className="text-[8px] font-black text-slate-500 hover:text-white uppercase tracking-widest transition-colors">Disconnect</button>
            </div>
          )}
        </div>
      </div>

      {/* Messages */}
      <div className="flex-1 overflow-y-auto p-8 space-y-6 custom-scrollbar">
        {messages.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-full">
            <div className="w-20 h-20 glass-surface border border-white/10 flex items-center justify-center mb-8 shadow-2xl relative">
              <div className="absolute inset-0 bg-emerald-500/10 blur-2xl" />
              <span className="text-3xl relative z-10">💬</span>
            </div>
            <h3 className="text-[14px] font-black tracking-[0.3em] text-white uppercase mb-4">Secure Channel Ready</h3>
            <p className="text-[10px] font-black tracking-[0.1em] text-slate-400 uppercase text-center max-w-[280px]">
              Establish connection with an operator to begin encrypted clinical consultation.
            </p>
          </div>
        ) : (
          messages.map((message, index) => (
            <div
              key={`${message.timestamp}-${index}`}
              className={cn(
                'flex gap-4 p-5 transition-all duration-300',
                message.from_user_id === user?.id
                  ? 'ml-auto glass-surface border-indigo-500/30 bg-indigo-500/5 max-w-[85%]'
                  : 'mr-auto glass-surface-strong border-white/10 max-w-[85%]'
              )}
            >
              <div className="flex-1 min-w-0">
                <div className="flex items-center justify-between mb-2">
                  <span className={cn(
                    "text-[9px] font-black uppercase tracking-[0.2em]",
                    message.from_user_id === user?.id ? "text-indigo-400" : "text-emerald-400"
                  )}>
                    {message.from_user_id === user?.id ? 'System User' : (message.from_username?.toUpperCase() || 'EXTERNAL NODE')}
                  </span>
                  <p className="text-[8px] text-slate-500 font-mono">
                    {new Date(message.timestamp || 0).toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'})}
                  </p>
                </div>
                <p className="text-[13px] leading-relaxed text-slate-200 font-medium tracking-wide break-words">{message.content}</p>
              </div>
            </div>
          ))
        )}
        <div ref={messagesEndRef} />
      </div>

      {/* Input */}
      <div className="p-8 border-t border-white/10 bg-white/[0.01] backdrop-blur-xl">
        {Object.entries(typingUsers).length > 0 && (
          <div className="flex items-center gap-3 mb-4 px-2">
            <div className="flex gap-1.5">
              <span className="h-1 w-1 bg-indigo-500 rounded-full animate-bounce" style={{ animationDelay: '0ms' }} />
              <span className="h-1 w-1 bg-indigo-500 rounded-full animate-bounce" style={{ animationDelay: '150ms' }} />
              <span className="h-1 w-1 bg-indigo-500 rounded-full animate-bounce" style={{ animationDelay: '300ms' }} />
            </div>
            <span className="text-[8px] font-black text-indigo-400/80 uppercase tracking-[0.2em]">
              {Object.values(typingUsers).join(', ')} is transmitting...
            </span>
          </div>
        )}
        <div className="flex gap-4 items-end">
          <textarea
            value={inputContent}
            onChange={(e) => {
              setInputContent(e.target.value);
              handleTyping();
            }}
            onKeyDown={handleKeyPress}
            placeholder={targetUserId ? "TRANSMIT MESSAGE..." : "PENDING CONNECTION..."}
            className="flex-1 resize-none glass-surface border-white/10 px-6 py-4 text-[13px] font-medium text-white focus:border-indigo-500/50 focus:ring-1 focus:ring-indigo-500/20 min-h-[56px] max-h-32 placeholder:text-slate-600 placeholder:uppercase placeholder:text-[10px] placeholder:tracking-[0.2em] custom-scrollbar transition-all"
            disabled={!user || !connected || !targetUserId}
            rows={1}
          />
          <button
            onClick={sendChatMessage}
            disabled={isSendDisabled}
            className="h-[56px] glass-surface border-indigo-500/50 bg-indigo-500/10 hover:bg-indigo-500/20 text-indigo-400 hover:text-white font-black text-[10px] uppercase tracking-[0.3em] px-8 transition-all active:scale-95 disabled:opacity-30 disabled:grayscale flex items-center gap-3"
          >
            <MessageCircle className="h-4 w-4" />
            Send
          </button>
        </div>
      </div>
    </div>
  );
}

