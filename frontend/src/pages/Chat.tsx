import React from 'react';
import ChatInterface from '../components/chat/SplitChatInterface';
import { RoleGuard } from '../components/layout/RoleGuard';
import { useConstantsStore } from '../store/constantsStore';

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
const Chat = () => {
  const { roles } = useConstantsStore();
  return (
    <RoleGuard allowedRoles={[
      roles.CLINICIAN || 'clinician',
      roles.DOCTOR || 'doctor',
      roles.AUDITOR || 'auditor',
      roles.ADMIN || 'admin'
    ]}>
      <ChatInterface />
    </RoleGuard>
  );
};

export default Chat;

