import { useEffect } from 'react';
import { useToastStore } from '../store/toastStore';
import { useNoteStore } from '../store/noteStore';
import { useAuthStore } from '../store/authStore';

export const useNotifications = () => {
  const { addToast } = useToastStore();
  const { fetchNotes, fetchNote, currentNote } = useNoteStore();
  const { user } = useAuthStore();

  useEffect(() => {
    if (!user) return;

    const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const host = window.location.host;
    const wsUrl = `${protocol}//${host}/ws/${user.role}`;

    let socket: WebSocket | null = null;
    let reconnectTimeout: number;

    const connect = () => {
      socket = new WebSocket(wsUrl);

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
              
            default:
              console.log('Unhandled WS message:', data);
          }
        } catch (err) {
          console.error('Failed to parse WS message', err);
        }
      };

      socket.onclose = () => {
        console.log('WS connection closed, reconnecting...');
        reconnectTimeout = window.setTimeout(connect, 3000);
      };

      socket.onerror = (err) => {
        console.error('WS error', err);
        socket?.close();
      };
    };

    connect();

    return () => {
      if (socket) {
        socket.onclose = null;
        socket.close();
      }
      clearTimeout(reconnectTimeout);
    };
  }, [user, addToast, fetchNotes, fetchNote, currentNote]);
};
