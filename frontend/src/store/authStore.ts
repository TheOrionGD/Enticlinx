import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { User, AuthState } from '../types';
import { auth } from '../config/firebase';
import { signInWithEmailAndPassword, signOut, onAuthStateChanged, User as FirebaseUser } from 'firebase/auth';
import { authApi } from '../api/authApi';

interface AuthActions {
  login: (email: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
  setLoading: (isLoading: boolean) => void;
  initializeAuth: () => void;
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

          // For now, create a mock user since we don't have user data from Firebase
          const user: User = {
            id: userCredential.user.uid,
            email: userCredential.user.email || email,
            name: userCredential.user.displayName || email.split('@')[0],
            role: 'clinician' // Default role, should be fetched from backend
          };

          localStorage.setItem('auth_token', token);
          
          try {
            await authApi.syncUser({
              email: user.email,
              uid: user.id,
              role: user.role,
              name: user.name
            });
          } catch (syncError) {
            console.error('Failed to sync user data to backend:', syncError);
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
            const user: User = {
              id: firebaseUser.uid,
              email: firebaseUser.email || '',
              name: firebaseUser.displayName || firebaseUser.email?.split('@')[0] || '',
              role: 'clinician'
            };

            localStorage.setItem('auth_token', token);
            
            try {
              await authApi.syncUser({
                email: user.email,
                uid: user.id,
                role: user.role,
                name: user.name
              });
            } catch (syncError) {
              console.error('Failed to sync user data to backend during initialization:', syncError);
            }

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
