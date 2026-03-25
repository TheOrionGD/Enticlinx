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
    <div className="flex min-h-screen items-center justify-center bg-silver-light p-6 selection:bg-gold-medium/20 relative overflow-hidden">
      {/* Neural Background Elements */}
      <div className="absolute inset-0 overflow-hidden pointer-events-none">
        <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 h-[1000px] w-[1000px] rounded-none bg-gold-medium/[0.03] blur-[120px]" />
      </div>

      <div className="z-10 w-full max-w-lg space-y-12">
        <motion.div 
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="flex flex-col items-center text-center"
        >
          <div className="mb-10 flex h-20 w-20 items-center justify-center bg-white border border-gold-medium shadow-xl relative rounded-none">
            <Shield className="h-10 w-10 text-gold-dark" />
          </div>
          <h1 className="text-6xl font-display font-black tracking-tighter text-text-primary uppercase leading-none">
            Entity<span className="text-gold-dark">Ease</span>
          </h1>
          <p className="mt-6 text-[11px] font-black tracking-[0.5em] text-gold-dark uppercase opacity-80">Clinical Intelligence Interface</p>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, scale: 0.98 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ delay: 0.1 }}
        >
          <Card className="p-12 lg:p-16 space-y-12 shadow-2xl border-silver-medium bg-white rounded-none border-t-4 border-t-gold-medium">
            <form onSubmit={handleLogin} className="space-y-10">
              <div className="space-y-3 text-center">
                <p className="text-[10px] font-black text-text-secondary uppercase tracking-[0.4em]">Secure Node Authentication</p>
              </div>
              
              <div className="space-y-6">
                <Input
                  label="Institutional Identifier"
                  type="email"
                  placeholder="USER@HOSPITAL.ORG"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  error={error || undefined}
                  required
                  className="text-center tracking-widest font-black uppercase placeholder:text-silver-medium"
                />

                <Input
                  label="Access Code"
                  type="password"
                  placeholder="••••••••"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                  className="text-center tracking-widest font-black"
                />
              </div>

              <Button
                type="submit"
                size="lg"
                className="w-full bg-gold-medium text-silver-dark hover:bg-gold-dark hover:text-white uppercase tracking-widest font-black py-8 rounded-none shadow-lg transition-all"
                isLoading={isLoading}
              >
                <Lock className="h-5 w-5 mr-4" />
                Initialize Access
              </Button>
            </form>

            <div className="relative">
              <div className="absolute inset-0 flex items-center">
                <div className="w-full border-t border-silver-medium"></div>
              </div>
              <div className="relative flex justify-center text-[10px] font-black uppercase tracking-[0.4em]">
                <span className="bg-white px-8 text-text-secondary">Quick Access Roles</span>
              </div>
            </div>
            
            <div className="grid grid-cols-3 gap-6">
              {[
                { email: 'gangash@entityease.org', label: 'Clinician', icon: UserIcon },
                { email: 'godfrey@entityease.org', label: 'Admin', icon: Shield },
                { email: 'devicharan@entityease.org', label: 'Auditor', icon: Search }
              ].map((role) => (
                <button
                  key={role.email}
                  type="button"
                  onClick={() => quickLogin(role.email)}
                  className="flex flex-col items-center gap-4 p-6 rounded-none border border-silver-medium bg-silver-light/30 hover:bg-white hover:border-gold-medium transition-all duration-300 group shadow-sm hover:shadow-md"
                >
                  <role.icon className="h-6 w-6 text-text-secondary group-hover:text-gold-dark transition-colors" />
                  <span className="text-[9px] font-black tracking-[0.2em] uppercase text-text-secondary group-hover:text-text-primary">{role.label}</span>
                </button>
              ))}
            </div>
          </Card>
        </motion.div>

        <motion.div 
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 0.2 }}
          className="flex flex-col items-center gap-8 text-center"
        >
          <p className="text-[10px] text-text-secondary tracking-[0.4em] uppercase leading-relaxed max-w-sm font-black opacity-60">
            Proprietary Deep Learning Environment<br />
            Phase 1 Simulator | Secure Node: 842-AX-9
          </p>
          <div className="flex gap-6">
            <div className="h-1.5 w-1.5 bg-silver-medium" />
            <div className="h-1.5 w-1.5 bg-gold-medium animate-pulse" />
            <div className="h-1.5 w-1.5 bg-silver-medium" />
          </div>
        </motion.div>
      </div>
    </div>
  );
};

