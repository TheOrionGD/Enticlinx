import { useEffect, useRef, useCallback, useState } from 'react';
import { env } from '../config/env';
import type { WSMessage } from '../types/api.types';

interface UseWebSocketOptions {
  role: string;
  onMessage?: (msg: WSMessage) => void;
  enabled?: boolean;
}

export function useWebSocket({ role, onMessage, enabled = true }: UseWebSocketOptions) {
  const wsRef = useRef<WebSocket | null>(null);
  const reconnectTimer = useRef<ReturnType<typeof setTimeout>>();
  const [connected, setConnected] = useState(false);

  const connect = useCallback(() => {
    if (!enabled || !role) return;

    const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const host = window.location.host;
    
    let wsUrl = env.apiUrl;
    if (!wsUrl.startsWith('http')) {
      // Handle relative URL (e.g., /api/v1)
      wsUrl = `${protocol}//${host}${wsUrl}`;
    } else {
      wsUrl = wsUrl.replace(/^http/, 'ws');
    }

    wsUrl = wsUrl.replace(/\/api\/v1$/, '') + `/api/v1/ws/${role.toLowerCase()}`;

    try {
      const ws = new WebSocket(wsUrl);
      wsRef.current = ws;

      ws.onopen = () => {
        setConnected(true);
        // Single Authority: Role is defined by endpoint path
        ws.send(JSON.stringify({ type: 'ping' }));
      };

      ws.onmessage = (event) => {
        try {
          const msg: WSMessage = JSON.parse(event.data);
          onMessage?.(msg);
        } catch {
          // ignore malformed messages
        }
      };

      ws.onclose = () => {
        setConnected(false);
        // Reconnect after 5s
        reconnectTimer.current = setTimeout(connect, 5000);
      };

      ws.onerror = () => {
        ws.close();
      };
    } catch {
      // WebSocket not available or URL error - silent fail
    }
  }, [role, enabled, onMessage]);

  useEffect(() => {
    connect();
    return () => {
      clearTimeout(reconnectTimer.current);
      if (wsRef.current) {
        // Prevent reconnect on cleanup
        wsRef.current.onclose = null;
        wsRef.current.close();
        wsRef.current = null;
      }
    };
  }, [connect]);

  const send = useCallback((msg: object) => {
    if (wsRef.current?.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify(msg));
    }
  }, []);

  return { connected, send };
}
