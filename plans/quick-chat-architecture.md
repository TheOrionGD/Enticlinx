# Quick Chat Module Architecture

## Executive Summary

This document defines the production-ready architecture for a unified Quick Chat module that will be accessible across all role-based dashboards [Admin, Auditor, Clinician] in the EntityEase system. The design leverages existing fully-functional chat components [AIChatPanel, UserChatPanel] while introducing a new reusable QuickChatWidget that provides seamless chat access without disrupting the existing dashboard UX.

---

## 1. Component Hierarchy

```mermaid
graph TD
    A[Dashboard Layout] --> B[Sidebar]
    A --> C[Dashboard Content Area]
    A --> D[QuickChatWidget]
    
    D --> D1[Floating Toggle Button]
    D --> D2[Expanded Chat Panel]
    
    D2 --> E[Chat Tabs Container]
    E --> E1[AI Chat Tab]
    E --> E2[User Chat Tab]
    
    E1 --> F1[AIChatPanel Component]
    E2 --> F2[UserChatPanel Component]
    
    F1 --> G1[chatApi.sendMessage]
    F2 --> G2[useWebSocket Hook]
    
    D -.->|uses| H[QuickChatStore Zustand]
    G1 -.->|HTTP POST| I[/api/v1/chat]
    G2 -.->|WebSocket| J[/api/v1/ws/role]
```

### Component Relationships

| Component | Parent | Responsibility |
|-----------|--------|----------------|
| QuickChatWidget | Dashboard Layout | Container managing minimized/expanded states |
| FloatingToggle | QuickChatWidget | Visual trigger button with notification badges |
| ChatPanel | QuickChatWidget | Expanded panel with tab navigation |
| AIChatPanel | ChatPanel | AI assistant interface [existing] |
| UserChatPanel | ChatPanel | User-to-user messaging [existing] |
| QuickChatStore | Global | Persisted state for open/close and unread counts |

---

## 2. QuickChatWidget Component Design

### 2.1 Props Interface

```typescript
interface QuickChatWidgetProps {
  // No required props - fully self-contained
  // Uses global authStore for user role/context
}

interface ChatTab {
  id: 'ai' | 'user';
  label: string;
  icon: LucideIcon;
  badge?: number;
}
```

### 2.2 State Management

```typescript
interface QuickChatState {
  // UI State
  isExpanded: boolean;
  activeTab: 'ai' | 'user';
  
  // Notification State
  unreadAiMessages: number;
  unreadUserMessages: number;
  lastReadAiTimestamp: string | null;
  lastReadUserTimestamp: string | null;
  
  // Persistence State
  isMinimizedToCorner: boolean;
  panelPosition: { x: number; y: number } | null; // For future drag positioning
}

interface QuickChatActions {
  toggleExpanded: () => void;
  setExpanded: (expanded: boolean) => void;
  setActiveTab: (tab: 'ai' | 'user') => void;
  markTabAsRead: (tab: 'ai' | 'user') => void;
  incrementUnread: (tab: 'ai' | 'user') => void;
}
```

### 2.3 Component Lifecycle

```
Mount Phase:
  └── Restore persisted state from localStorage [Zustand persist]
  └── Initialize WebSocket connection for user chat
  └── Render floating toggle button [minimized state]

Expand Phase [on toggle click]:
  └── Animate panel expansion [framer-motion]
  └── Render tab navigation
  └── Mount active tab component [AIChatPanel or UserChatPanel]
  └── Mark active tab as read
  └── Dimiss any notification badges for active tab

Tab Switch Phase:
  └── Unmount current tab component [optional: keep mounted for performance]
  └── Mount new tab component
  └── Mark new active tab as read

Collapse Phase:
  └── Animate panel collapse
  └── Unmount panel content [or keep in DOM hidden]
  └── Show floating toggle with updated badge counts

Unmount Phase:
  └── State automatically persisted by Zustand
  └── WebSocket remains connected at layout level
```

---

## 3. Integration Points

### 3.1 Mounting Strategy: Layout-Level vs Page-Level

**Decision: Layout-Level Mounting**

The QuickChatWidget will be mounted at the dashboard layout level, NOT within individual dashboard views. This ensures:

- Chat persists across dashboard navigation without state loss
- Single WebSocket connection per session
- Consistent position across all role dashboards
- No duplication of component instances

**Integration Location:**

```typescript
// In the main dashboard layout wrapper or each dashboard view wrapper
<DashboardLayout>
  <Sidebar />
  <MainContent>
    {dashboardContent}
  </MainContent>
  <QuickChatWidget />  {/* Mounted once at layout level */}
</DashboardLayout>
```

### 3.2 Dashboard Integration Points

| Dashboard | Integration Location | Notes |
|-----------|---------------------|-------|
| AdminDashboardView | Bottom-right corner | z-index above all content |
| AuditorDashboardView | Bottom-right corner | Same positioning |
| ClinicianDashboardView | Bottom-right corner | Same positioning |

### 3.3 CSS Positioning Strategy

```css
/* QuickChatWidget container */
.quick-chat-widget {
  position: fixed;
  bottom: 24px;
  right: 24px;
  z-index: 50; /* Above dashboard content, below modals */
}

/* Expanded panel */
.quick-chat-panel {
  position: absolute;
  bottom: 80px; /* Above toggle button */
  right: 0;
  width: 400px;
  height: 600px;
  max-height: calc(100vh - 120px);
}
```

---

## 4. Backend Changes Required

### 4.1 RBAC Fix for chat.py

**Current Issue:** Line 17 restricts chat to CLINICIAN role only.

**File:** [`Backend/routes/chat.py`](Backend/routes/chat.py:17)

**Change Required:**

```python
# BEFORE [line 17]:
@router.post("", response_model=SuccessResponse[dict])
async def chat(request: ChatRequest, user: dict = Depends(require_role(Role.CLINICIAN))):

# AFTER:
@router.post("", response_model=SuccessResponse[dict])
async def chat(
    request: ChatRequest, 
    user: dict = Depends(get_current_user)  # Any authenticated role
):
```

### 4.2 Alternative RBAC Approach [If role restriction is desired]

If certain AI features should be restricted, use a multi-role guard:

```python
from typing import List

def require_any_role(allowed_roles: List[Role]):
    async def role_checker(user: dict = Depends(get_current_user)):
        user_role = user.get("role")
        if user_role == Role.ADMIN.value:
            return user
        if user_role not in [r.value for r in allowed_roles]:
            raise ForbiddenException(f"Required one of: {[r.value for r in allowed_roles]}")
        return user
    return role_checker

# Usage:
@router.post("", response_model=SuccessResponse[dict])
async def chat(
    request: ChatRequest,
    user: dict = Depends(require_any_role([Role.CLINICIAN, Role.AUDITOR, Role.ADMIN]))
):
```

### 4.3 WebSocket Role Support [Already Implemented]

The WebSocket endpoint at [`Backend/routes/ws.py`](Backend/routes/ws.py:67) already supports all roles:

```python
# Line 67-70: Already allows any role or ADMIN
if user["role"] != role and user["role"] != Role.ADMIN:
    await websocket.close(code=1008)
    return
```

**No changes required** - WebSocket already works for all authenticated roles.

### 4.4 Files to Modify Summary

| File | Change | Lines |
|------|--------|-------|
| [`Backend/routes/chat.py`](Backend/routes/chat.py:17) | Replace `require_role(Role.CLINICIAN)` with `get_current_user` | 17 |

---

## 5. Navigation Updates

### 5.1 Sidebar Changes

**File:** [`Frontend/src/components/layout/Sidebar.tsx`](Frontend/src/components/layout/Sidebar.tsx:21)

**Add Chat Link to Shared Section:**

```typescript
import { MessageSquare, Bot, Users } from 'lucide-react'; // Add MessageSquare import

const menuItems = [
  // ... existing items ...
  
  // Shared - Add Chat link
  { 
    icon: MessageSquare, 
    label: 'Chat', 
    path: '/chat', 
    roles: [ROLES.CLINICIAN, ROLES.ADMIN, ROLES.AUDITOR] 
  },
  { icon: Search, label: 'ICD Registry', path: '/icd-browser', roles: [ROLES.CLINICIAN, ROLES.ADMIN, ROLES.AUDITOR] },
];
```

### 5.2 Navigation Section Placement

The Chat link should be placed in the **Shared** section after ICD Registry, or create a new **Communication** section:

```typescript
// Option A: In Shared section [Recommended]
Shared Section:
  - ICD Registry
  - Chat [NEW]

// Option B: New Communication Section
Communication Section:
  - Chat [NEW]
```

**Recommendation:** Place in Shared section for immediate visibility and simplicity.

---

## 6. State Management Strategy

### 6.1 Store Selection: Zustand with Persist

**Rationale:**
- Existing codebase uses Zustand for all global state
- `persist` middleware already used in [`authStore.ts`](Frontend/src/store/authStore.ts:2)
- Simple, no boilerplate, TypeScript-friendly

### 6.2 QuickChatStore Design

**File:** [`Frontend/src/store/quickChatStore.ts`](Frontend/src/store/quickChatStore.ts) [NEW]

```typescript
import { create } from 'zustand';
import { persist } from 'zustand/middleware';

interface QuickChatState {
  isExpanded: boolean;
  activeTab: 'ai' | 'user';
  unreadCounts: {
    ai: number;
    user: number;
  };
}

interface QuickChatActions {
  toggleExpanded: () => void;
  setExpanded: (value: boolean) => void;
  setActiveTab: (tab: 'ai' | 'user') => void;
  incrementUnread: (tab: 'ai' | 'user') => void;
  markTabRead: (tab: 'ai' | 'user') => void;
  resetUnread: () => void;
}

export const useQuickChatStore = create<QuickChatState & QuickChatActions>()(
  persist(
    (set, get) => ({
      // Initial state
      isExpanded: false,
      activeTab: 'ai',
      unreadCounts: { ai: 0, user: 0 },
      
      // Actions
      toggleExpanded: () => set((state) => ({ 
        isExpanded: !state.isExpanded 
      })),
      
      setExpanded: (value) => set({ isExpanded: value }),
      
      setActiveTab: (tab) => set({ 
        activeTab: tab,
        // Clear unread for the tab being activated
        unreadCounts: {
          ...get().unreadCounts,
          [tab]: 0
        }
      }),
      
      incrementUnread: (tab) => set((state) => ({
        unreadCounts: {
          ...state.unreadCounts,
          [tab]: state.unreadCounts[tab] + 1
        }
      })),
      
      markTabRead: (tab) => set((state) => ({
        unreadCounts: {
          ...state.unreadCounts,
          [tab]: 0
        }
      })),
      
      resetUnread: () => set({ unreadCounts: { ai: 0, user: 0 } }),
    }),
    {
      name: 'quickchat-storage',
      partialize: (state) => ({ 
        isExpanded: state.isExpanded,
        activeTab: state.activeTab 
        // Note: unreadCounts intentionally NOT persisted
      }),
    }
  )
);
```

### 6.3 State Persistence Strategy

| State | Persisted? | Rationale |
|-------|-----------|-----------|
| `isExpanded` | Yes | User preference for chat being open |
| `activeTab` | Yes | Last used chat mode |
| `unreadCounts` | No | Session-only, reset on reload |
| `panelPosition` | Yes [future] | Custom positioning |

---

## 7. File Structure

### 7.1 New Files to Create

```
Frontend/src/
├── components/
│   └── chat/
│       ├── QuickChatWidget.tsx       # Main container component
│       ├── FloatingToggle.tsx        # Minimized toggle button
│       ├── ChatPanel.tsx             # Expanded panel shell
│       └── ChatTabs.tsx              # Tab navigation component
├── store/
│   └── quickChatStore.ts             # Zustand store for chat state
└── types/
    └── chat.types.ts                 # [If new types needed]
```

### 7.2 Existing Files to Modify

```
Frontend/src/
├── components/
│   ├── layout/
│   │   └── Sidebar.tsx               # Add Chat navigation link
│   ├── dashboard/
│   │   ├── AdminDashboardView.tsx    # Add QuickChatWidget
│   │   ├── AuditorDashboardView.tsx  # Add QuickChatWidget
│   │   └── ClinicianDashboardView.tsx # Add QuickChatWidget
│   └── chat/
│       ├── AIChatPanel.tsx           # No changes [embedded as-is]
│       └── UserChatPanel.tsx         # No changes [embedded as-is]

Backend/
├── routes/
│   └── chat.py                       # Fix RBAC to allow all roles
```

---

## 8. UX Specifications

### 8.1 Visual Design - Floating Toggle Button

**Position:** Fixed, bottom-right corner [24px from edges]

**States:**

| State | Appearance |
|-------|-----------|
| Default | Gold/gold-500 circular button, 56px diameter |
| Hover | Scale 1.05, shadow increase |
| Active/Pressed | Scale 0.95 |
| Unread Badge | Red dot with count, positioned top-right |
| Expanded | Hidden [panel takes precedence] |

**Icon:** MessageSquare from lucide-react

**Animation:** 
- Entry: Scale from 0 to 1 with spring [framer-motion]
- Hover: Gentle bounce on notification
- Badge: Pulse animation when unread count increases

```typescript
// Animation config
const buttonVariants = {
  initial: { scale: 0, opacity: 0 },
  animate: { 
    scale: 1, 
    opacity: 1,
    transition: { type: 'spring', stiffness: 260, damping: 20 }
  },
  hover: { scale: 1.05 },
  tap: { scale: 0.95 }
};
```

### 8.2 Visual Design - Expanded Panel

**Dimensions:**
- Width: 400px [desktop], 100vw [mobile < 480px]
- Height: 600px max, 500px default
- Position: Above toggle button, aligned right

**Layout:**
```
┌─────────────────────────────────────────┐
│  🤖 AI Chat    │    👥 User Chat   [×] │  ← Tab Bar
├─────────────────────────────────────────┤
│                                         │
│         [AIChatPanel OR               │  ← Content Area
│          UserChatPanel]                 │
│                                         │
└─────────────────────────────────────────┘
```

**Styling:**
- Background: white with shadow-2xl
- Border: 1px solid gray-200
- Border-radius: 16px [rounded-2xl]
- Shadow: 0 25px 50px -12px rgba(0, 0, 0, 0.25)

### 8.3 Transition Animations

**Panel Expand:**
```typescript
const panelVariants = {
  hidden: { 
    opacity: 0, 
    scale: 0.95, 
    y: 20,
    transformOrigin: 'bottom right'
  },
  visible: { 
    opacity: 1, 
    scale: 1, 
    y: 0,
    transition: { 
      duration: 0.2, 
      ease: [0.4, 0, 0.2, 1] 
    }
  },
  exit: { 
    opacity: 0, 
    scale: 0.95, 
    y: 20,
    transition: { duration: 0.15 }
  }
};
```

**Tab Switch:**
- Fade out current tab [100ms]
- Fade in new tab [150ms]
- Crossfade for smooth transition

### 8.4 Mobile Responsiveness

| Breakpoint | Behavior |
|------------|----------|
| >= 768px | Full panel [400x600px] positioned bottom-right |
| 480-767px | Full panel [350x500px] positioned bottom-right |
| < 480px | Full-screen overlay, takes entire viewport |

**Mobile Full-Screen Mode:**
- Panel becomes fixed position, inset 0
- Header with back/close button
- Maintain tab navigation
- Preserve all functionality

### 8.5 Notification Badges

**Badge Types:**

| Type | Trigger | Display |
|------|---------|---------|
| AI Tab Badge | New AI response received while AI tab inactive | Red dot with count |
| User Tab Badge | New user message received while User tab inactive | Red dot with count |
| Toggle Badge | Sum of all unread, widget collapsed | Red dot with total count |

**Badge Styling:**
- Background: clinical-rose [red-500]
- Text: white, 10px font
- Size: 18px min-width circle
- Position: -8px offset from corner
- Animation: Scale pulse on new notification

---

## 9. Implementation Steps [High-Level]

### Phase 1: Backend Foundation
1. Modify [`Backend/routes/chat.py`](Backend/routes/chat.py:17) to allow all authenticated roles
2. Test AI chat endpoint with different role tokens
3. Verify WebSocket connections work for all roles [already supported]

### Phase 2: Frontend State Management
1. Create [`Frontend/src/store/quickChatStore.ts`](Frontend/src/store/quickChatStore.ts)
2. Define state interface and actions
3. Add persist configuration
4. Test store in isolation

### Phase 3: Core Widget Components
1. Create [`FloatingToggle.tsx`](Frontend/src/components/chat/FloatingToggle.tsx)
   - Implement button with badge support
   - Add framer-motion animations
   - Connect to quickChatStore

2. Create [`ChatPanel.tsx`](Frontend/src/components/chat/ChatPanel.tsx)
   - Implement panel shell with header
   - Add close button
   - Implement responsive sizing

3. Create [`ChatTabs.tsx`](Frontend/src/components/chat/ChatTabs.tsx)
   - Implement tab navigation
   - Add badge integration
   - Handle tab switching

4. Create [`QuickChatWidget.tsx`](Frontend/src/components/chat/QuickChatWidget.tsx)
   - Compose all sub-components
   - Manage expand/collapse state
   - Handle positioning

### Phase 4: Integration
1. Add QuickChatWidget to AdminDashboardView
2. Add QuickChatWidget to AuditorDashboardView
3. Add QuickChatWidget to ClinicianDashboardView
4. Add Chat link to Sidebar navigation

### Phase 5: Testing & Polish
1. Test across all three roles
2. Verify WebSocket connections persist
3. Test mobile responsive behavior
4. Verify state persistence across navigation
5. Test notification badge functionality
6. Run E2E tests

### Phase 6: Documentation
1. Update component documentation
2. Add usage examples
3. Document state management approach
4. Update API documentation if needed

---

## 10. Key Design Decisions

| Decision | Choice | Rationale |
|----------|--------|-----------|
| Mount Level | Layout-level | Single instance, persistent state |
| State Library | Zustand | Consistent with existing codebase |
| Positioning | Fixed bottom-right | Industry standard, non-intrusive |
| AI/User Tabs | Tabbed interface | Clean separation, scalable |
| Component Reuse | Embed existing panels | No duplication, leverages tested code |
| RBAC Approach | All authenticated roles | Chat is universal tool |
| Persistence | Partial [UI state only] | Unread counts session-only |

---

## 11. Future Considerations

### 11.1 Potential Enhancements

1. **Drag Positioning:** Allow users to reposition the widget
2. **Resizable Panel:** User-adjustable panel dimensions
3. **Keyboard Shortcut:** Cmd/Ctrl + Shift + C to toggle
4. **Sound Notifications:** Optional audio alerts for new messages
5. **Message Search:** Search through chat history
6. **Export Chat:** Download conversation as text/PDF

### 11.2 Scalability Considerations

- WebSocket connection is shared across chat instances
- AI chat uses HTTP POST [stateless, scales horizontally]
- Message history could be persisted to database [future]
- Consider Redis for WebSocket state if scaling beyond single server

---

**Document Version:** 1.0  
**Last Updated:** 2026-03-24  
**Author:** Architect Mode  
**Status:** Ready for Implementation Review
