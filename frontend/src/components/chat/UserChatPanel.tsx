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
export default function UserChatPanel() {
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
    <div className="h-full flex flex-col bg-gradient-to-b from-emerald-50 to-green-100">
      {/* Header */}
      <div className="p-6 border-b bg-white/90 backdrop-blur-sm shadow-sm sticky top-0 z-10">
        <div className="flex flex-col gap-1">
          <h2 className="text-2xl font-bold bg-gradient-to-r from-emerald-600 via-green-600 to-emerald-700 bg-clip-text text-transparent">
            👥 Live User Chat
          </h2>
          <div className="flex items-center gap-4 text-sm">
            <span className={cn(
              'px-3 py-1 rounded-full font-mono text-xs font-semibold',
              connectedStatus === 'connected' ? 'bg-emerald-100 text-emerald-800' :
              connectedStatus === 'connecting' ? 'bg-yellow-100 text-yellow-800 animate-pulse' :
              'bg-gray-100 text-gray-500'
            )}>
              {connectedStatus === 'connected' ? '● Live' : connectedStatus === 'connecting' ? '● Connecting...' : '● Offline'}
            </span>
            <span className="text-xs opacity-75">Your ID: {user?.id.slice(-8)}</span>
          </div>
        </div>
      </div>

      {/* User Selection */}
      <div className="px-6 py-4 bg-white/50 border-b border-green-100">
        <div className="relative group">
          <label className="text-[10px] font-bold text-emerald-800 uppercase tracking-widest mb-2 block">
            Select Team Member
          </label>
          <div className="flex gap-2">
            <div className="relative flex-1">
              <UserIcon className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-emerald-600" />
              <select 
                value={targetUserId}
                onChange={(e) => setTargetUserId(e.target.value)}
                className="w-full bg-white border border-green-200 rounded-xl pl-10 pr-4 py-2 text-sm focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 appearance-none shadow-sm transition-all"
              >
                <option value="">Choose a user...</option>
                {availableUsers.map(u => (
                  <option key={u.id} value={u.id}>{u.name || u.email} ({u.role})</option>
                ))}
              </select>
            </div>
          </div>
          {selectedUser && (
            <div className="mt-2 flex items-center justify-between bg-emerald-100/50 p-2 rounded-lg border border-emerald-200">
              <div className="flex items-center gap-2">
                <div className="h-2 w-2 rounded-full bg-emerald-500 animate-pulse" />
                <span className="text-xs font-bold text-emerald-900 tracking-wide uppercase">Messaging: {selectedUser.name || selectedUser.email}</span>
              </div>
              <button onClick={() => setTargetUserId('')} className="text-[10px] text-emerald-700 hover:text-emerald-950 font-bold uppercase underline">Change</button>
            </div>
          )}
        </div>
      </div>

      {/* Messages */}
      <div className="flex-1 overflow-y-auto p-6 space-y-4">
        {messages.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-full text-gray-500">
            <div className="w-24 h-24 bg-emerald-100 rounded-3xl flex items-center justify-center mb-6 shadow-2xl animate-bounce">
              <span className="text-4xl">💬</span>
            </div>
            <h3 className="text-xl font-bold mb-2 text-gray-900">Role-based Messaging Ready</h3>
            <p className="text-lg mb-4 text-center max-w-md mx-auto opacity-90">
              Select a team member above to start a private clinical consultation.
            </p>
          </div>
        ) : (
          messages.map((message, index) => (
            <div
              key={`${message.timestamp}-${index}`}
              className={cn(
                'flex gap-3 p-4 rounded-2xl shadow-md max-w-md transition-all hover:shadow-lg',
                message.from_user_id === user?.id
                  ? 'ml-auto bg-gradient-to-r from-emerald-500 to-green-600 text-white border-none shadow-xl'
                  : 'bg-white border border-green-200/50 backdrop-blur-sm'
              )}
            >
              <div className="flex-1 min-w-0">
                <div className="flex items-baseline gap-2 mb-1">
                  <span className={cn(
                    "font-bold text-xs uppercase tracking-wider",
                    message.from_user_id === user?.id ? "text-emerald-100" : "text-emerald-800"
                  )}>
                    {message.from_user_id === user?.id ? 'You' : (message.from_username?.split(' ')[0] || 'Member')}
                  </span>
                </div>
                <p className="text-sm leading-relaxed break-words">{message.content}</p>
                <p className={cn(
                  "text-[9px] font-mono mt-2 tracking-wide opacity-50",
                  message.from_user_id === user?.id ? "text-white" : "text-gray-500"
                )}>
                  {new Date(message.timestamp || 0).toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'})}
                </p>
              </div>
            </div>
          ))
        )}
        <div ref={messagesEndRef} />
      </div>

      {/* Input */}
      <div className="p-6 border-t bg-white/90 backdrop-blur-sm shadow-2xl">
        {Object.entries(typingUsers).length > 0 && (
          <div className="flex items-center gap-2 mb-2 px-2 animate-pulse">
            <div className="flex gap-1">
              <span className="h-1 w-1 bg-emerald-600 rounded-full animate-bounce" style={{ animationDelay: '0ms' }} />
              <span className="h-1 w-1 bg-emerald-600 rounded-full animate-bounce" style={{ animationDelay: '150ms' }} />
              <span className="h-1 w-1 bg-emerald-600 rounded-full animate-bounce" style={{ animationDelay: '300ms' }} />
            </div>
            <span className="text-[10px] font-bold text-emerald-800 uppercase tracking-widest">
              {Object.values(typingUsers).join(', ')} is typing...
            </span>
          </div>
        )}
        <div className="flex gap-3 items-end">
          <textarea
            value={inputContent}
            onChange={(e) => {
              setInputContent(e.target.value);
              handleTyping();
            }}
            onKeyDown={handleKeyPress}
            placeholder={targetUserId ? "Type message..." : "Select a user first"}
            className="flex-1 resize-none border border-green-200 rounded-xl px-4 py-3 focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 min-h-[44px] max-h-24 placeholder-gray-400 shadow-sm text-sm transition-all"
            disabled={!user || !connected || !targetUserId}
            rows={1}
          />
          <button
            onClick={sendChatMessage}
            disabled={isSendDisabled}
            className={cn(
              'px-6 py-3 rounded-xl font-bold shadow-lg transition-all min-h-[44px] flex-shrink-0 flex items-center gap-2 uppercase tracking-widest text-xs',
              isSendDisabled
                ? 'bg-gray-200 text-gray-400 cursor-not-allowed shadow-none'
                : 'bg-gradient-to-r from-emerald-600 to-green-600 hover:from-emerald-700 hover:to-green-700 text-white shadow-xl active:scale-95'
            )}
          >
            <MessageCircle className="h-4 w-4" />
            Send
          </button>
        </div>
      </div>
    </div>
  );
}

