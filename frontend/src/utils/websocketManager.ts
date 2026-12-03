import { getWebSocketUrl } from './websocket';

/**
 * WebSocket Connection Manager
 * Handles real-time presence, notifications, and messaging
 * 
 * Features:
 * - Automatic reconnection with exponential backoff
 * - Presence tracking for real-time user updates
 * - Event subscription system
 * - Connection state management
 */



export type WebSocketEventType = 
  | 'presence' 
  | 'notification' 
  | 'message' 
  | 'typing' 
  | 'update'
  | 'online_users'
  | 'user_online'
  | 'user_offline'
  | 'user_activity'
  | 'connected'
  | 'presence_update'
  | 'ping'
  | 'pong'
  | 'auth_rejected'
  | 'ai_processing'
  | 'ai_response'
  | 'message_sent';

export interface WebSocketMessage {
  type: WebSocketEventType;
  data: any;
  timestamp?: number;
}

export interface OnlineUser {
  userId: string;
  email: string;
  role: string;
  lastSeen: string;
}

type EventListener = (data: any) => void;

export class WebSocketManager {
  private ws: WebSocket | null = null;
  private reconnectAttempts = 0;
  private maxReconnectAttempts = 5;
  private reconnectDelay = 1000;
  private listeners: Map<WebSocketEventType, Set<EventListener>> = new Map();
  private shouldReconnect = true;
  private connectionPromise: Promise<void> | null = null;
  private connectionResolve: (() => void) | null = null;
  private isHeartbeating = false;
  private heartbeatInterval: NodeJS.Timeout | null = null;

  constructor() {
    // No-op constructor; URL is resolved dynamically via getWebSocketUrl
  }

  /**
   * Connect to WebSocket server
   */
  async connect(role: string = 'user'): Promise<void> {
    if (this.ws?.readyState === WebSocket.OPEN) {
      return; // Already connected
    }

    return new Promise((resolve, reject) => {
      try {
        // Note: Tokens are not required for session-based websocket auth; session cookies flow automatically.
        const wsUrl = getWebSocketUrl(role);
        
        this.ws = new WebSocket(wsUrl);

        this.ws.addEventListener('open', () => {
          console.log('[WebSocket] Connected');
          this.reconnectAttempts = 0;
          this.startHeartbeat();
          this.connectionResolve?.();
          resolve();
        });

        this.ws.addEventListener('message', (event) => {
          this.handleMessage(event);
        });

        this.ws.addEventListener('close', () => {
          console.log('[WebSocket] Disconnected');
          this.stopHeartbeat();
          
          if (this.shouldReconnect) {
            this.attemptReconnect();
          }
        });

        this.ws.addEventListener('error', (error) => {
          console.error('[WebSocket] Error:', error);
          reject(new Error('WebSocket connection failed'));
        });
      } catch (error) {
        reject(error);
      }
    });
  }

  /**
   * Disconnect WebSocket
   */
  disconnect(): void {
    this.shouldReconnect = false;
    this.stopHeartbeat();
    
    if (this.ws) {
      this.ws.close();
      this.ws = null;
    }
  }

  /**
   * Send message through WebSocket
   */
  send(type: WebSocketEventType, data: any): void {
    if (this.ws?.readyState !== WebSocket.OPEN) {
      console.warn('[WebSocket] Not connected, queuing message...');
      return;
    }

    const message: WebSocketMessage = {
      type,
      data,
      timestamp: Date.now(),
    };

    try {
      this.ws.send(JSON.stringify(message));
    } catch (error) {
      console.error('[WebSocket] Failed to send message:', error);
    }
  }

  /**
   * Subscribe to WebSocket events
   */
  subscribe(type: WebSocketEventType, listener: EventListener): () => void {
    if (!this.listeners.has(type)) {
      this.listeners.set(type, new Set());
    }

    this.listeners.get(type)?.add(listener);

    // Return unsubscribe function
    return () => {
      this.listeners.get(type)?.delete(listener);
    };
  }

  /**
   * Check if connected
   */
  isConnected(): boolean {
    return this.ws?.readyState === WebSocket.OPEN;
  }

  /**
   * Wait for connection
   */
  async waitForConnection(timeout = 5000): Promise<void> {
    if (this.isConnected()) {
      return;
    }

    return Promise.race([
      new Promise<void>((resolve) => {
        const checkConnection = () => {
          if (this.isConnected()) {
            resolve();
          } else {
            setTimeout(checkConnection, 100);
          }
        };
        checkConnection();
      }),
      new Promise<void>((_, reject) =>
        setTimeout(() => reject(new Error('Connection timeout')), timeout)
      ),
    ]);
  }

  /**
   * Handle incoming WebSocket message
   */
  private handleMessage(event: MessageEvent): void {
    try {
      const message: WebSocketMessage = JSON.parse(event.data);
      
      const listeners = this.listeners.get(message.type);
      if (listeners) {
        listeners.forEach((listener) => {
          try {
            listener(message.data);
          } catch (error) {
            console.error(`[WebSocket] Error in ${message.type} listener:`, error);
          }
        });
      }
    } catch (error) {
      console.error('[WebSocket] Failed to parse message:', error);
    }
  }

  /**
   * Attempt to reconnect with exponential backoff
   */
  private attemptReconnect(): void {
    if (this.reconnectAttempts >= this.maxReconnectAttempts) {
      console.error('[WebSocket] Max reconnection attempts reached');
      this.shouldReconnect = false;
      return;
    }

    this.reconnectAttempts += 1;
    const delay = Math.min(
      this.reconnectDelay * Math.pow(2, this.reconnectAttempts - 1) + Math.random() * 1000,
      30000 // Max 30 seconds
    );

    console.log(
      `[WebSocket] Reconnecting in ${Math.round(delay)}ms (attempt ${this.reconnectAttempts}/${this.maxReconnectAttempts})`
    );

    setTimeout(() => {
      this.connect().catch((error) => {
        console.error('[WebSocket] Reconnection failed:', error);
      });
    }, delay);
  }

  /**
   * Start sending heartbeat to keep connection alive
   */
  private startHeartbeat(): void {
    if (this.isHeartbeating) {
      return;
    }

    this.isHeartbeating = true;
    
    this.heartbeatInterval = setInterval(() => {
      if (this.isConnected()) {
        try {
          this.ws?.send(JSON.stringify({ type: 'ping' }));
        } catch (error) {
          console.warn('[WebSocket] Heartbeat failed:', error);
        }
      }
    }, 30000); // Every 30 seconds
  }

  /**
   * Stop sending heartbeat
   */
  private stopHeartbeat(): void {
    if (this.heartbeatInterval) {
      clearInterval(this.heartbeatInterval);
      this.heartbeatInterval = null;
    }
    this.isHeartbeating = false;
  }
}

/**
 * Global WebSocket manager instance
 */
let _wsManager: WebSocketManager | null = null;

export function getWebSocketManager(): WebSocketManager {
  if (!_wsManager) {
    _wsManager = new WebSocketManager();
  }
  return _wsManager;
}

/**
 * Initialize WebSocket manager and connect
 */
export async function initializeWebSocket(): Promise<void> {
  const manager = getWebSocketManager();
  try {
    await manager.connect();
  } catch (error) {
    console.error('[WebSocket] Initialization failed:', error);
    // Non-fatal - app continues to work without real-time features
  }
}

/**
 * Clean up WebSocket connection
 */
export function disconnectWebSocket(): void {
  if (_wsManager) {
    _wsManager.disconnect();
  }
}
