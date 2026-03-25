import React, { createContext, useContext, useEffect, useRef, useState, useCallback, ReactNode } from 'react';
import { useAuthStore } from '../store/authStore';
import { WSMessage } from '../types/api.types';
import { useAuditStore } from '../store/auditStore';

interface WSContextType {
  isConnected: boolean;
  sendMessage: (msg: WSMessage) => void;
}

const WSContext = createContext<WSContextType | null>(null);

export const WebSocketProvider = ({ children }: { children: ReactNode }) => {
  const [isConnected, setIsConnected] = useState(false);
  const ws = useRef<WebSocket | null>(null);
  const { user } = useAuthStore();
  const { fetchPendingReviews } = useAuditStore();

  const connectWebSocket = useCallback(() => {
    if (!user?.role) return;

    const token = localStorage.getItem('auth_token');
    if (!token) {
      console.warn('No auth_token found in localStorage');
      return;
    }

    // Build WebSocket URL from the API URL
    const apiUrl = import.meta.env.VITE_API_URL || 'http://localhost:8000/api/v1';
    const wsProtocol = apiUrl.startsWith('https') ? 'wss' : 'ws';
    
    // Extract host and base path from API URL
    const urlMatch = apiUrl.match(/https?:\/\/([^\/]+)(\/[^\/]*)?/);
    const host = urlMatch ? urlMatch[1] : 'localhost:8000';
    
    const url = `${wsProtocol}://${host}/api/v1/ws/${user.role}?token=${encodeURIComponent(token)}`;
    
    console.log('Connecting to WebSocket:', url.replace(token, '[TOKEN_REDACTED]'));
    ws.current = new WebSocket(url);

    ws.current.onopen = () => {
      setIsConnected(true);
      console.log('WS connected for role', user.role);
    };

    ws.current.onmessage = (event) => {
      const msg: WSMessage = JSON.parse(event.data);
      console.log('WS message', msg);
      if (msg.type === 'audit_update') {
        fetchPendingReviews(); // Refresh
      }
    };

    ws.current.onclose = (event) => {
      console.log('WS closed', event.code, event.reason);
      setIsConnected(false);
    };
    ws.current.onerror = (event) => {
      console.error('WS error', event);
      setIsConnected(false);
    };
  }, [user?.role, fetchPendingReviews]);

  useEffect(() => {
    if (user?.role) {
      connectWebSocket();

      return () => {
        ws.current?.close();
      };
    }
  }, [connectWebSocket]);

  const sendMessage = useCallback((msg: WSMessage) => {
    ws.current?.send(JSON.stringify(msg));
  }, []);

  return (
    <WSContext.Provider value={{ isConnected, sendMessage }}>
      {children}
    </WSContext.Provider>
  );
};

export const useWebSocket = () => {
  const context = useContext(WSContext);
  if (!context) {
    throw new Error('useWebSocket must be used within WebSocketProvider');
  }
  return context;
};


