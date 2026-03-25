import React from 'react';
import ChatInterface from '../components/chat/SplitChatInterface';
import { RoleGuard } from '../components/layout/RoleGuard';
import { ROLES } from '../config/constants';

/**
 * Main Chat page - AI-Powered Clinical Intelligence
 * 
 * Features:
 * - Unified header with system branding and status indicators
 * - AI-powered clinical assistance panel
 * - Real-time status badges showing ML Core states
 * - Footer with connection status and panel information
 * 
 * Primary: AI Medical Assistant
 *   POST /api/v1/chat → ML_core HAN/BioBERT/ICD logged usage
 */
const Chat = () => (
  <RoleGuard allowedRoles={[ROLES.CLINICIAN, ROLES.AUDITOR]}>
    <ChatInterface />
  </RoleGuard>
);

export default Chat;

