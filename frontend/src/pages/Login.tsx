import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Activity, Shield, User as UserIcon, Search, Lock } from 'lucide-react';
import { useAuthStore, getRoleRedirectPath } from '../store/authStore';
import { Button } from '../components/ui/Button';
import { Card } from '../components/ui/Card';
import { Input } from '../components/ui/Input';
import { motion } from 'motion/react';

export const Login = () => {
  const navigate = useNavigate();
  const { login, initializeAuth, isAuthenticated } = useAuthStore();
  const [isLoading, setIsLoading] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    initializeAuth();
  }, [initializeAuth]);

  useEffect(() => {
    if (isAuthenticated) {
      const { user } = useAuthStore.getState();
      const path = user ? getRoleRedirectPath(user.role) : '/dashboard';
      navigate(path);
    }
  }, [isAuthenticated, navigate]);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email || !password) {
      setError('Email and password are required');
      return;
    }

    setIsLoading(true);
    setError(null);
    try {
      await login(email, password);
      const { user } = useAuthStore.getState();
      const path = user ? getRoleRedirectPath(user.role) : '/dashboard';
      navigate(path);
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'Authentication failed';
      setError(errorMessage);
    } finally {
      setIsLoading(false);
    }
  };

  const quickLogin = async (roleEmail: string) => {
    setEmail(roleEmail);
    setPassword('password123'); // Default password for demo
    setIsLoading(true);
    setError(null);
    try {
      await login(roleEmail, 'password123');
      const { user } = useAuthStore.getState();
      const path = user ? getRoleRedirectPath(user.role) : '/dashboard';
      navigate(path);
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'Authentication failed';
      setError(errorMessage);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-base-950 p-6 selection:bg-clinical-accent/20 relative overflow-hidden">
      {/* Neural Background Elements */}
      <div className="absolute inset-0 overflow-hidden pointer-events-none">
        <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 h-[800px] w-[800px] rounded-full bg-clinical-accent/[0.02] blur-[160px] neural-activity" />
        <div className="scanline" />
      </div>

      <div className="z-10 w-full max-w-md space-y-12">
        <motion.div 
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="flex flex-col items-center text-center"
        >
          <div className="mb-8 flex h-16 w-16 items-center justify-center bg-base-900 border border-base-800 clinical-glow relative">
            <Shield className="h-8 w-8 text-clinical-accent" />
          </div>
          <h1 className="text-5xl font-display font-bold tracking-tighter text-ivory uppercase">
            Entity<span className="text-clinical-accent">Ease</span>
          </h1>
          <p className="mt-6 text-[10px] font-bold tracking-[0.4em] text-clinical-accent uppercase">Clinical Intelligence Interface</p>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, scale: 0.98 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ delay: 0.1 }}
        >
          <Card className="p-12 space-y-10 shadow-2xl border-base-800/50 panel-clinical">
            <form onSubmit={handleLogin} className="space-y-8">
              <div className="space-y-2 text-center">
                <p className="text-[10px] font-bold text-base-700 uppercase tracking-[0.3em]">Secure Node Authentication</p>
              </div>
              
              <Input
                label="Institutional Identifier"
                type="email"
                placeholder="USER@HOSPITAL.ORG"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                error={error || undefined}
                required
                className="text-center tracking-widest"
              />

              <Input
                label="Access Code"
                type="password"
                placeholder="••••••••"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                className="text-center tracking-widest"
              />

              <Button
                type="submit"
                size="lg"
                className="w-full"
                isLoading={isLoading}
              >
                <Lock className="h-4 w-4 mr-3" />
                Initialize Access
              </Button>
            </form>

            <div className="relative">
              <div className="absolute inset-0 flex items-center">
                <div className="w-full border-t border-base-800"></div>
              </div>
              <div className="relative flex justify-center text-[9px] font-bold uppercase tracking-[0.3em]">
                <span className="bg-base-900 px-6 text-base-700">Quick Access Roles</span>
              </div>
            </div>
            
            <div className="grid grid-cols-3 gap-4">
              <button
                type="button"
                onClick={() => quickLogin('gangash@entityease.org')}
                className="flex flex-col items-center gap-3 p-4 rounded-none border border-base-800 bg-base-950/50 hover:bg-base-900 transition-all duration-300 group hover:border-clinical-accent/30"
              >
                <UserIcon className="h-5 w-5 text-base-700 group-hover:text-clinical-accent transition-colors" />
                <span className="text-[8px] font-bold tracking-[0.2em] uppercase text-base-700 group-hover:text-ivory">Clinician</span>
              </button>
              <button
                type="button"
                onClick={() => quickLogin('godfrey@entityease.org')}
                className="flex flex-col items-center gap-3 p-4 rounded-none border border-base-800 bg-base-950/50 hover:bg-base-900 transition-all duration-300 group hover:border-clinical-accent/30"
              >
                <Shield className="h-5 w-5 text-base-700 group-hover:text-clinical-accent transition-colors" />
                <span className="text-[8px] font-bold tracking-[0.2em] uppercase text-base-700 group-hover:text-ivory">Admin</span>
              </button>
              <button
                type="button"
                onClick={() => quickLogin('devicharan@entityease.org')}
                className="flex flex-col items-center gap-3 p-4 rounded-none border border-base-800 bg-base-950/50 hover:bg-base-900 transition-all duration-300 group hover:border-clinical-accent/30"
              >
                <Search className="h-5 w-5 text-base-700 group-hover:text-clinical-accent transition-colors" />
                <span className="text-[8px] font-bold tracking-[0.2em] uppercase text-base-700 group-hover:text-ivory">Auditor</span>
              </button>
            </div>
          </Card>
        </motion.div>

        <motion.div 
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 0.2 }}
          className="flex flex-col items-center gap-6 text-center"
        >
          <p className="text-[10px] text-base-800 tracking-[0.3em] uppercase leading-relaxed max-w-xs">
            Proprietary Deep Learning Environment<br />
            Phase 1 Simulator | Secure Node: 842-AX-9
          </p>
          <div className="flex gap-4">
            <div className="h-1 w-1 rounded-full bg-base-800" />
            <div className="h-1 w-1 rounded-full bg-base-800" />
            <div className="h-1 w-1 rounded-full bg-base-800" />
          </div>
        </motion.div>
      </div>
    </div>
  );
};
