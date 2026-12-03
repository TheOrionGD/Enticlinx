import { env } from '../config/env';

export function getWebSocketUrl(role: string): string {
  const normalizedRole = (role || 'user').toLowerCase();
  const baseApiUrl = env.apiUrl.trim();
  const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';

  let wsUrl = baseApiUrl;
  if (!wsUrl.startsWith('http')) {
    wsUrl = `${protocol}//${window.location.host}${wsUrl}`;
  } else {
    wsUrl = wsUrl.replace(/^http/, protocol);
  }

  // Normalize the URL and ensure a clean websocket endpoint.
  wsUrl = wsUrl.replace(/\/+$|\/api\/v1$/, '');
  return `${wsUrl}/api/v1/ws/${normalizedRole}`;
}
