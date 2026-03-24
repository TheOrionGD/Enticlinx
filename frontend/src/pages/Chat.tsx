import React from 'react';
import SplitChatInterface from '../components/chat/SplitChatInterface';
import { RoleGuard } from '../components/layout/RoleGuard';
import { ROLES } from '../config/constants';

/**
 * Main Chat page - Professional Split Interface
 * 
 * Features:
 * - Unified header with system branding and status indicators
 * - Split-panel layout with AI Assistant (left) and Team Chat (right)
 * - Draggable divider for flexible panel sizing (25%-75% range)
 * - Real-time status badges showing ML Core and WebSocket states
 * - Footer with connection status and panel width indicators
 * 
 * Left Panel: AI Medical Assistant
 *   POST /api/v1/chat → ML_core HAN/BioBERT/ICD logged usage
 *   Blue theme with gradient accents
 * 
 * Right Panel: Real-time User Chat
 *   WS /api/v1/ws/{role} → type:chat_message by user_id
 *   Emerald theme with gradient accents
 * 
 * Responsive: 
 *   Desktop: Side-by-side split panels
 *   Mobile: Panels stacked with swipe/tab navigation
 */
const Chat = () => (
  <RoleGuard allowedRoles={[ROLES.CLINICIAN, ROLES.AUDITOR]}>
    <SplitChatInterface />
  </RoleGuard>
);

export default Chat;
