import { create } from 'zustand';
import { User, AuthState, UserRole } from '../types';
import { authApi } from '../api/authApi';

interface AuthActions {
  login: (email: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
  setLoading: (isLoading: boolean) => void;
  initializeAuth: () => Promise<void>;
  updateUserProfile: (displayName: string) => Promise<void>;
  updateUserPassword: (password: string) => Promise<void>;
}

/** Map a role string to a redirect path */
export function getRoleRedirectPath(role: UserRole): string {
  const normRole = role?.toLowerCase();
  switch (normRole) {
    case 'admin': return '/admin/dashboard';
    case 'doctor': return '/doctor/dashboard';
    case 'nurse': return '/nurse/dashboard';
    case 'auditor': return '/auditor/dashboard';
    case 'coder': return '/doctor/dashboard';
    case 'patient': return '/patient';
    default:
      console.warn('Unknown role for redirect:', role, '- redirecting to login');
      return '/login';
  }
}


export const useAuthStore = create<AuthState & AuthActions>((set, get) => ({
  user: null,
  isAuthenticated: false,
  isLoading: false,

  login: async (emailOrUsername: string, password: string) => {
    set({ isLoading: true });
    try {
      const response = await authApi.login({ username_or_email: emailOrUsername, password });
      const user = response.data.user;

      set({
        user: {
          id: user.id,
          email: user.email,
          name: user.username,
          role: user.role as UserRole,
        },
        isAuthenticated: true,
        isLoading: false
      });
    } catch (error) {
      set({ isLoading: false });
      throw error;
    }
  },

  logout: async () => {
    set({ isLoading: true });
    try {
      await authApi.logout();
    } catch (error) {
      console.error('Logout failed:', error);
    }
    set({ user: null, isAuthenticated: false, isLoading: false });
  },

  setLoading: (isLoading) => set({ isLoading }),

  initializeAuth: async () => {
    console.log('[AuthStore] initializeAuth started');
    set({ isLoading: true });
    try {
      const user = await authApi.getMe();
      console.log('[AuthStore] initializeAuth success:', user.username);
      
      set({
        user: {
          id: user.id,
          email: user.email,
          name: user.username,
          role: user.role as UserRole,
        },
        isAuthenticated: true,
        isLoading: false
      });
    } catch (error: any) {
      if (error.response?.status !== 401) {
        console.log('[AuthStore] initializeAuth failed:', error.response?.status || error.message);
      }
      set({
        user: null,
        isAuthenticated: false,
        isLoading: false
      });
    }
  },

  updateUserProfile: async (displayName: string) => {
    set({ isLoading: true });
    try {
      const currentUser = get().user;
      if (currentUser) {
        set({ user: { ...currentUser, name: displayName }, isLoading: false });
      }
    } catch (error) {
      set({ isLoading: false });
      throw error;
    }
  },

  updateUserPassword: async (password: string) => {
    set({ isLoading: true });
    try {
       await authApi.updateMe({ password });
       set({ isLoading: false });
    } catch (error) {
      set({ isLoading: false });
      throw error;
    }
  },
}));
