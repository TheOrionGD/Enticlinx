import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { User, AuthState, UserRole } from '../types';
import { auth } from '../config/firebase';
import { signInWithEmailAndPassword, signOut, onAuthStateChanged, updateProfile, updatePassword, User as FirebaseUser } from 'firebase/auth';
import { authApi } from '../api/authApi';
import { ROLES } from '../config/constants';

interface AuthActions {
  login: (email: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
  setLoading: (isLoading: boolean) => void;
  initializeAuth: () => void;
  updateUserProfile: (displayName: string) => Promise<void>;
  updateUserPassword: (password: string) => Promise<void>;
}

/** Map a role string to a redirect path */
export function getRoleRedirectPath(role: UserRole): string {
  console.log('getRoleRedirectPath called with role:', role);
  switch (role) {
    case ROLES.ADMIN: return '/admin';
    case ROLES.AUDITOR: return '/auditor';
    case ROLES.CLINICIAN: return '/clinician';
    default:
      console.warn('Unknown role for redirect:', role, '- redirecting to login');
      return '/login';
  }
}

/** Resolve user role from backend /auth/me with retry */
async function resolveUserFromBackend(
  firebaseUser: FirebaseUser
): Promise<User | null> {
  const email = firebaseUser.email || '';
  const name = firebaseUser.displayName || email.split('@')[0] || '';

  console.log('Resolving backend user role for:', email);

  // Retry logic for /auth/me
  const maxRetries = 3;
  let lastError: any = null;
  
  for (let attempt = 1; attempt <= maxRetries; attempt++) {
    try {
      const meResponse = await authApi.getMe();
      const backendUser = meResponse.data;
      
      console.log('Backend user resolved:', {
        email: backendUser.email,
        role: backendUser.role,
        name: backendUser.name
      });
      
      return {
        id: firebaseUser.uid,
        email: backendUser.email || email,
        name: name,
        role: backendUser.role as UserRole,
      };
    } catch (error) {
      lastError = error;
      console.warn(`/auth/me attempt ${attempt} failed:`, error);
      
      if (attempt < maxRetries) {
        // Exponential backoff: 500ms * 2^(attempt-1)
        const delay = 500 * Math.pow(2, attempt - 1);
        await new Promise(resolve => setTimeout(resolve, delay));
      }
    }
  }
  
  console.error('Failed to resolve user role after 3 retries:', lastError);
  return null;
}

export const useAuthStore = create<AuthState & AuthActions>()(
  persist(
    (set, get) => ({
      user: null,
      isAuthenticated: false,
      isLoading: false,

      login: async (email: string, password: string) => {
        set({ isLoading: true });
        try {
          const userCredential = await signInWithEmailAndPassword(auth, email, password);
          const token = await userCredential.user.getIdToken();
          localStorage.setItem('auth_token', token);

          const user = await resolveUserFromBackend(userCredential.user);
          
          if (!user) {
            console.error('Login failed: could not resolve user role from backend');
            await signOut(auth); // Force logout on resolution failure
            throw new Error('Unable to verify user role. Please contact support.');
          }

          set({
            user,
            isAuthenticated: true,
            isLoading: false
          });
        } catch (error) {
          set({ isLoading: false });
          throw error;
        }
      },

      logout: async () => {
        await signOut(auth);
        localStorage.removeItem('auth_token');
        set({ user: null, isAuthenticated: false, isLoading: false });
      },

      setLoading: (isLoading) => set({ isLoading }),

      initializeAuth: () => {
        onAuthStateChanged(auth, async (firebaseUser: FirebaseUser | null) => {
          if (firebaseUser) {
            const token = await firebaseUser.getIdToken();
            localStorage.setItem('auth_token', token);

            const user = await resolveUserFromBackend(firebaseUser);
            
            if (user) {
              set({
                user,
                isAuthenticated: true,
                isLoading: false
              });
            } else {
              console.warn('initializeAuth: backend role resolution failed, forcing logout');
              localStorage.removeItem('auth_token');
              await signOut(auth);
              set({
                user: null,
                isAuthenticated: false,
                isLoading: false
              });
            }
          } else {
            localStorage.removeItem('auth_token');
            set({
              user: null,
              isAuthenticated: false,
              isLoading: false
            });
          }
        });
      },

      updateUserProfile: async (displayName: string) => {
        set({ isLoading: true });
        try {
          if (auth.currentUser) {
            await updateProfile(auth.currentUser, { displayName });
            const currentUser = get().user;
            if (currentUser) {
              set({ user: { ...currentUser, name: displayName }, isLoading: false });
            }
          }
        } catch (error) {
          set({ isLoading: false });
          throw error;
        }
      },

      updateUserPassword: async (password: string) => {
        set({ isLoading: true });
        try {
          if (auth.currentUser) {
            await updatePassword(auth.currentUser, password);
            set({ isLoading: false });
          }
        } catch (error) {
          set({ isLoading: false });
          throw error;
        }
      },
    }),
    {
      name: 'auth-storage',
      partialize: (state) => ({
        user: state.user,
        isAuthenticated: state.isAuthenticated,
      }),
    }
  )
);
