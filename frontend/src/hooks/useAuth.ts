import { useEffect, useState, useRef } from 'react';
import { useAuthStore } from '../store/authStore';

export const useAuth = (options?: { skipCheck?: boolean }) => {
  const { user, isAuthenticated, isLoading, initializeAuth } = useAuthStore();
  const [hasChecked, setHasChecked] = useState(false);
  const initializedRef = useRef(false);

  useEffect(() => {
    if (options?.skipCheck) {
      setHasChecked(true);
      return;
    }

    const checkSession = async () => {
      if (initializedRef.current) return;
      initializedRef.current = true;
      
      console.log('[useAuth] Starting session check...');
      try {
        await initializeAuth();
      } catch (err) {
        console.error('[useAuth] Session check error:', err);
      } finally {
        console.log('[useAuth] Session check finished');
        setHasChecked(true);
      }
    };
    
    checkSession();
  }, [initializeAuth, options?.skipCheck]);

  const finalLoading = (isLoading || !hasChecked) && !options?.skipCheck;
  
  useEffect(() => {
    console.log('[useAuth] State:', { isAuthenticated, isLoading, hasChecked, finalLoading });
  }, [isAuthenticated, isLoading, hasChecked, finalLoading]);

  return {
    user,
    isAuthenticated,
    isLoading: finalLoading,
  };
};
