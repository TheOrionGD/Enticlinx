import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { User, AuthState, UserRole } from '../types';
import { auth } from '../config/firebase';
import { signInWithEmailAndPassword, signOut, onAuthStateChanged, User as FirebaseUser } from 'firebase/auth';
import { authApi } from '../api/authApi';
import { ROLES } from '../config/constants';

interface AuthActions {
  login: (email: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
  setLoading: (isLoading: boolean) => void;
  initializeAuth: () => void;
}

/** Map a role string to a redirect path */
export function getRoleRedirectPath(role: UserRole): string {
  switch (role) {
    case ROLES.ADMIN: return '/admin';
    case ROLES.AUDITOR: return '/auditor';
    case ROLES.CLINICIAN:
    default:
      return '/clinician';
  }
}

/** Resolve user role from backend /auth/me */
async function resolveUserFromBackend(
  firebaseUser: FirebaseUser,
  fallbackRole: UserRole = 'clinician'
): Promise<User> {
  const email = firebaseUser.email || '';
  const name = firebaseUser.displayName || email.split('@')[0] || '';

  // Sync user to backend first
  try {
    await authApi.syncUser({
      email,
      uid: firebaseUser.uid,
      role: fallbackRole,
      name,
    });
  } catch (syncError) {
    console.error('Failed to sync user data to backend:', syncError);
  }

  // Fetch role from backend
  try {
    const meResponse = await authApi.getMe();
    const backendUser = meResponse.data;
    return {
      id: firebaseUser.uid,
      email: backendUser.email || email,
      name: name,
      role: (backendUser.role as UserRole) || fallbackRole,
    };
  } catch (meError) {
    console.warn('Failed to fetch /auth/me, using fallback role:', meError);
    return {
      id: firebaseUser.uid,
      email,
      name,
      role: fallbackRole,
    };
  }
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

            // Try to resolve user from backend; use persisted role as fallback
            const persistedRole = get().user?.role || 'clinician';
            const user = await resolveUserFromBackend(firebaseUser, persistedRole as UserRole);

            set({
              user,
              isAuthenticated: true,
              isLoading: false
            });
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
