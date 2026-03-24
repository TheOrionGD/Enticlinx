import React, { useState, useCallback, useEffect, useRef } from 'react';
import { useWebSocket } from '../../hooks/useWebSocket';
import { useAuthStore } from '../../store/authStore';
import { cn } from '../../lib/utils';
import { WSMessage } from '../../types';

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
  const [connectedStatus, setConnectedStatus] = useState<'disconnected' | 'connecting' | 'connected'>('disconnected');
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const { user } = useAuthStore();

  const role = user?.role || 'user';

  const { connected, send } = useWebSocket({
    role,
    enabled: !!user,
    onMessage: (msg: WSMessage) => {
      if (msg.type === 'chat_message') {
        // Only show incoming messages targeted to me, excluding own echoed messages
        if (msg.target_user_id === user?.id && msg.from_user_id !== user?.id) {
          setMessages((prev) => [...prev, msg]);
        }
      }
      if (msg.type === 'connected') {
        setConnectedStatus('connected');
      }
      if (msg.type === 'error') {
        setConnectedStatus('disconnected');
      }
    },
  });

  useEffect(() => {
    if (connected) {
      setConnectedStatus('connected');
    } else {
      setConnectedStatus('connecting');
    }
  }, [connected]);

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
    setInputContent('');
  }, [inputContent, targetUserId, user, send]);

  const handleKeyPress = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      sendChatMessage();
    }
  };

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
            <span>WS: /api/v1/ws/{role}</span>
            <span className={cn(
              'px-3 py-1 rounded-full font-mono text-xs font-semibold',
              connectedStatus === 'connected' ? 'bg-emerald-100 text-emerald-800' :
              connectedStatus === 'connecting' ? 'bg-yellow-100 text-yellow-800 animate-pulse' :
              'bg-gray-100 text-gray-500'
            )}>
              {connectedStatus === 'connected' ? '● Live' : connectedStatus === 'connecting' ? '● Connecting...' : '● Offline'}
            </span>
            <span className="text-xs opacity-75">User: {user?.id.slice(-8)}</span>
          </div>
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
              Send private messages to other users by target_user_id
            </p>
            <div className="text-xs bg-gray-100 p-3 rounded-xl font-mono opacity-75">
              Example: target_user_id = 'clinician-user-456' <br />
              Message sends via Backend/routes/ws.py → ConnectionManager.send_to_user()
            </div>
          </div>
        ) : (
          messages.map((message, index) => (
            <div
              key={`${message.timestamp}-${index}`}
              className={cn(
                'flex gap-3 p-4 rounded-2xl shadow-md max-w-md mx-auto transition-all hover:shadow-lg',
                message.from_user_id === user?.id
                  ? 'ml-auto bg-gradient-to-r from-emerald-500 to-green-600 text-white border-none shadow-xl'
                  : 'bg-white border border-green-200/50 backdrop-blur-sm hover:border-green-300'
              )}
            >
              {message.from_user_id !== user?.id && (
                <div className="w-12 h-12 bg-gradient-to-br from-emerald-400 to-green-500 rounded-full flex items-center justify-center flex-shrink-0 shadow-lg ring-2 ring-white/50">
                  <span className="text-white font-bold text-sm uppercase tracking-wide">
                    {message.from_username?.[0] || 'U'}
                  </span>
                </div>
              )}
              <div className="flex-1 min-w-0">
                <div className="flex items-baseline gap-2 mb-1">
                  <span className="font-semibold text-sm truncate max-w-[120px]">
                    {message.from_username?.split(' ')[0] || message.from_user_id?.slice(-6) || 'User'}
                  </span>
                  <span className="text-xs text-gray-400">
                    → {message.target_user_id === user?.id ? 'You' : message.target_user_id}
                  </span>
                </div>
                <p className="text-base leading-relaxed break-words">{message.content}</p>
                <p className="text-xs font-mono text-gray-500 mt-2 tracking-wide">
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
        <div className="space-y-3">
          <div>
            <label className="text-xs font-semibold text-gray-600 uppercase tracking-wide mb-1 block">
              Target User ID
            </label>
            <input
              type="text"
              value={targetUserId}
              onChange={(e) => setTargetUserId(e.target.value)}
              placeholder="user-clinician-123 or auditor-456"
              className="w-full border border-gray-300 rounded-xl px-4 py-3 pr-12 focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 text-sm shadow-sm"
            />
          </div>
          <div className="flex gap-3 items-end">
            <textarea
              value={inputContent}
              onChange={(e) => setInputContent(e.target.value)}
              onKeyDown={handleKeyPress}
              placeholder="Type message (Enter to send)"
              className="flex-1 resize-none border border-gray-300 rounded-xl px-4 py-3 focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 min-h-[44px] max-h-20 placeholder-gray-500 shadow-sm text-sm"
              disabled={!user || !connected}
              rows={1}
            />
            <button
              onClick={sendChatMessage}
              disabled={isSendDisabled}
              className={cn(
                'px-6 py-3 rounded-xl font-semibold shadow-lg transition-all min-h-[44px] flex-shrink-0 flex items-center gap-2',
                isSendDisabled
                  ? 'bg-gray-300 text-gray-500 cursor-not-allowed shadow-none'
                  : 'bg-gradient-to-r from-emerald-600 to-green-600 hover:from-emerald-700 hover:to-green-700 text-white shadow-xl hover:shadow-2xl active:scale-95'
              )}
            >
              {isSendDisabled ? 'Ready' : 'Send'}
            </button>
          </div>
        </div>
        <p className="text-xs text-emerald-700 mt-3 text-center font-mono bg-emerald-50 p-2 rounded-xl">
          Backend ConnectionManager tracks by user_id | RoleGuard enforces permissions
        </p>
      </div>
    </div>
  );
}
