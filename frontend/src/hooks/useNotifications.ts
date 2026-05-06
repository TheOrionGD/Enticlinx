import { useEffect, useRef } from 'react';
import { useToastStore } from '../store/toastStore';
import { useNoteStore } from '../store/noteStore';
import { useAuthStore } from '../store/authStore';
import { env } from '../config/env';

export const useNotifications = () => {
  const { addToast } = useToastStore();
  const { fetchNotes, fetchNote, currentNote } = useNoteStore();
  const { user } = useAuthStore();
  const socketRef = useRef<WebSocket | null>(null);

  useEffect(() => {
    if (!user) return;

    const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const host = window.location.host;
    const role = (user.role || '').toLowerCase();
    
    // Construct robust WebSocket URL
    const apiUrl = env.apiUrl;
    let wsUrl = apiUrl.startsWith('http') 
      ? apiUrl.replace(/^http/, 'ws') 
      : `${protocol}//${host}${apiUrl}`;
    
    // Ensure we point to the correct WebSocket router path
    wsUrl = wsUrl.replace(/\/api\/v1$/, '') + `/api/v1/ws/${role}`;

    let reconnectTimeout: number;

    const connect = () => {
      if (socketRef.current) return;

      const socket = new WebSocket(wsUrl);
      socketRef.current = socket;

      socket.onmessage = (event) => {
        try {
          const data = JSON.parse(event.data);
          
          switch (data.type) {
            case 'NOTE_CREATED':
              addToast({
                type: 'info',
                title: 'New Case Assigned',
                message: `Patient ${data.patient_name || 'Unknown'} case submitted for review.`,
              });
              fetchNotes(); // Refresh list
              break;

            case 'NOTE_REVISED':
              addToast({
                type: 'info',
                title: 'Note Ready for Audit',
                message: data.message || 'A note has been approved and moved to your queue.',
              });
              fetchNotes();
              break;

            case 'NOTE_AUDITED':
              addToast({
                type: 'success',
                title: 'Note Finalized',
                message: data.message || 'Your note has been successfully audited and finalized.',
              });
              fetchNotes();
              break;

            case 'note_status_updated':
              // Global refresh if the current note changed
              if (currentNote && currentNote.id === data.note_id) {
                fetchNote(data.note_id);
              } else {
                fetchNotes();
              }
              break;

            case 'ai_response':
              // Handle AI chat response if needed globally
              break;

            case 'connected':
              console.log('[Notifications] Real-time session established');
              break;

            case 'user_online':
            case 'user_offline':
            case 'online_users':
            case 'pong':
            case 'user_activity':
              // Silent - these are for presence tracking or heartbeats
              break;
              
            default:
              console.warn('Unhandled WS message:', data.type, data);
          }
        } catch (err) {
          console.error('Failed to parse WS message', err);
        }
      };

      socket.onclose = () => {
        console.log('WS connection closed, reconnecting...');
        socketRef.current = null;
        reconnectTimeout = window.setTimeout(connect, 3000);
      };

      socket.onerror = (err) => {
        console.error('WS error', err);
        socket.close();
      };
    };

    connect();

    return () => {
      clearTimeout(reconnectTimeout);
      if (socketRef.current) {
        socketRef.current.onclose = null;
        socketRef.current.onerror = null;
        socketRef.current.close();
        socketRef.current = null;
      }
    };
  }, [user, addToast, fetchNotes, fetchNote, currentNote]);
};
