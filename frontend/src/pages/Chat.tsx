import React from 'react';
import AIChatPanel from '../components/chat/AIChatPanel';
import UserChatPanel from '../components/chat/UserChatPanel';
// Frontend/src/pages/Chat.tsx

// Fixed imports with exact paths
import { RoleGuard } from '../components/layout/RoleGuard';
import { ROLES } from '../config/constants';
import {useAuthStore} from '../store/authStore';

/**
 * Main Chat page: Split layout
 * Left: AI Medical Assistant (POST /api/v1/chat → ML_core HAN/BioBERT/ICD logged usage)
 * Right: Real-time User Chat (WS /api/v1/ws/{role} → type:chat_message by user_id)
 * Responsive: grid-cols-1 mobile, grid-cols-2 desktop
 */
const Chat = () => (
  <RoleGuard allowedRoles={[ROLES.CLINICIAN, ROLES.AUDITOR]}>
    <div className="h-screen grid grid-cols-1 lg:grid-cols-2 overflow-hidden bg-gray-50">
      {/* Left Panel: AI Chat - Blue theme */}
      <div className="border-r border-gray-200">
        <AIChatPanel />
      </div>
      
      {/* Right Panel: User Chat - Green theme */}
      <div>
        <UserChatPanel />
      </div>
    </div>
  </RoleGuard>
);

export default Chat;

