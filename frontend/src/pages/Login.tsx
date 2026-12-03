import React, { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Eye,
  EyeOff,
  Loader2,
  CheckCircle2,
  Mail,
  Lock,
  ArrowRight,
  Activity,
  ShieldCheck,
  Zap,
  Fingerprint,
  AlertTriangle,
} from 'lucide-react';
import { useAuthStore, getRoleRedirectPath } from '../store/authStore';
import { useAuth } from '../hooks/useAuth';
import { motion, AnimatePresence } from 'motion/react';
import { AnimatedBackground } from '../components/auth/AnimatedBackground';
import { SecurityTipPanel } from '../components/auth/SecurityTipPanel';
import { GlassCard } from '../components/auth/GlassCard';

/* ── Feature highlights for the left panel ─────────────────── */
const FEATURES = [
  { icon: <Zap size={18} />, label: 'Real-time AI Extraction' },
  { icon: <ShieldCheck size={18} />, label: 'HIPAA Compliant' },
  { icon: <Activity size={18} />, label: 'Live System Monitoring' },
  { icon: <Fingerprint size={18} />, label: 'Biometric Ready' },
];

/* ── Social login placeholders ─────────────────────────────── */
const SOCIAL_PROVIDERS = [
  { name: 'Google', icon: 'G' },
  { name: 'GitHub', icon: 'GH' },
];

export const Login: React.FC = () => {
  const navigate = useNavigate();
  const { login } = useAuthStore();
  const { isAuthenticated, isLoading: sessionChecking } = useAuth({ skipCheck: true });

  /* Form state */
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [shake, setShake] = useState(false);
  const [success, setSuccess] = useState(false);
  const [focusedField, setFocusedField] = useState<'email' | 'password' | null>(null);

  /* Redirect if already authenticated */
  useEffect(() => {
    if (isAuthenticated) {
      navigate('/dashboard', { replace: true });
    }
  }, [isAuthenticated, navigate]);

  /* Trigger shake animation */
  const triggerShake = useCallback(() => {
    setShake(true);
    setTimeout(() => setShake(false), 600);
  }, []);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!identifier || !password) {
      setError('Please enter both your email/username and password');
      triggerShake();
      return;
    }

    setIsLoading(true);
    setError(null);

    try {
      await login(identifier, password);
      const user = useAuthStore.getState().user;

      if (user) {
        setSuccess(true);
        /* Success transition before navigation */
        setTimeout(() => {
          const redirectPath = getRoleRedirectPath(user.role);
          navigate(redirectPath, { replace: true });
        }, 800);
      }
    } catch (err: any) {
      const msg = err.response?.data?.detail || 'Invalid credentials. Please try again.';
      setError(msg);
      triggerShake();
    } finally {
      if (!success) setIsLoading(false);
    }
  };

  /* Session loading state */
  if (sessionChecking) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-deep-space">
        <Loader2 className="h-8 w-8 text-blue-slate animate-spin" />
      </div>
    );
  }

  return (
    <div className="flex min-h-screen bg-deep-space overflow-hidden relative">
      <AnimatedBackground />

      {/* ═════════════════════════════════════════════════════════
          LEFT PANEL — Branding, Illustration, Storytelling
          ═════════════════════════════════════════════════════════ */}
      <div className="hidden lg:flex flex-1 relative flex-col justify-between p-12 z-10">
        {/* Top: Logo + tagline */}
        <motion.div
          initial={{ opacity: 0, y: -20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.7, ease: 'easeOut' }}
          className="flex items-center gap-3"
        >
          <div className="w-10 h-10 rounded-none bg-blue-slate flex items-center justify-center shadow-lg shadow-blue-slate/20">
            <Activity size={20} className="text-light-cyan" />
          </div>
          <div>
            <h3 className="text-white font-display font-bold text-lg tracking-tight">
              Enticlinx
            </h3>
            <p className="text-cool-steel text-[10px] uppercase tracking-[0.2em] font-medium">
              Clinical Intelligence Platform
            </p>
          </div>
        </motion.div>

        {/* Middle: Hero headline */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.8, delay: 0.2, ease: 'easeOut' }}
          className="max-w-lg"
        >
          <div className="inline-flex items-center gap-2 bg-white/5 backdrop-blur-md border border-white/10 px-4 py-2 rounded-none mb-8">
            <CheckCircle2 size={14} className="text-success-green" />
            <span className="text-light-blue text-[11px] font-bold uppercase tracking-widest">
              Active Intelligence Node
            </span>
          </div>

          <h1 className="text-5xl xl:text-6xl font-display font-black text-white leading-[1.08] mb-6">
            Precision
            <br />
            <span className="text-light-blue">
              Clinical
            </span>
            <br />
            Intelligence
          </h1>

          <p className="text-cool-steel text-lg font-medium max-w-md leading-relaxed">
            Experience the next generation of medical entity extraction,
            analysis, and ICD coding powered by advanced AI.
          </p>

          {/* Feature pills */}
          <div className="flex flex-wrap gap-3 mt-8">
            {FEATURES.map((f, i) => (
              <motion.div
                key={i}
                initial={{ opacity: 0, scale: 0.9 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={{ delay: 0.5 + i * 0.1, duration: 0.4 }}
                className="flex items-center gap-2 bg-white/5 border border-white/10 rounded-none px-4 py-2 text-light-cyan text-sm"
              >
                <span className="text-light-blue">{f.icon}</span>
                {f.label}
              </motion.div>
            ))}
          </div>
        </motion.div>

        {/* Bottom: Rotating security tips */}
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 0.8, duration: 0.6 }}
        >
          <SecurityTipPanel />
        </motion.div>
      </div>

      {/* ═════════════════════════════════════════════════════════
          RIGHT PANEL — Login Form
          ═════════════════════════════════════════════════════════ */}
      <div className="flex-1 flex items-center justify-center p-6 md:p-12 z-10 relative">
        <motion.div
          initial={{ opacity: 0, y: 24 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.7, ease: 'easeOut', delay: 0.15 }}
          className="w-full max-w-[440px]"
        >
          {/* Mobile logo (visible only on small screens) */}
          <div className="flex lg:hidden items-center justify-center gap-3 mb-8">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-violet-500 to-indigo-600 flex items-center justify-center">
              <Activity size={18} className="text-white" />
            </div>
            <span className="text-white font-display font-bold text-lg">
              Enticlinx
            </span>
          </div>

          <GlassCard padding="xl" variant="dark">
            {/* Header */}
            <div className="mb-8 text-center lg:text-left">
              <motion.h2
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.3 }}
                className="text-2xl font-display font-bold text-white mb-2"
              >
                Welcome Back
              </motion.h2>
              <motion.p
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ delay: 0.4 }}
                className="text-slate-400 text-sm"
              >
                Enter your institutional credentials to access the platform.
              </motion.p>
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ delay: 0.45 }}
                className="mt-2 inline-flex items-center gap-1.5 text-[11px] text-slate-500 uppercase tracking-wider font-medium"
              >
                <ShieldCheck size={12} className="text-violet-400" />
                System Authenticator v2.4.0
              </motion.div>
            </div>

            {/* Form */}
            <form
              onSubmit={handleLogin}
              className={`space-y-5 ${shake ? 'animate-shake' : ''}`}
              noValidate
            >
              {/* Identifier field */}
              <motion.div
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.35 }}
              >
                <label
                  htmlFor="identifier"
                  className="block text-xs font-semibold text-slate-400 mb-1.5 uppercase tracking-wider"
                >
                  Email or Username
                </label>
                <div className="relative group">
                  <Mail
                    size={18}
                    className={`absolute left-3.5 top-1/2 -translate-y-1/2 transition-colors duration-200 ${
                      focusedField === 'email' ? 'text-light-blue' : 'text-cool-steel'
                    }`}
                  />
                  <input
                    id="identifier"
                    name="identifier"
                    type="text"
                    autoComplete="username"
                    value={identifier}
                    onChange={(e) => setIdentifier(e.target.value)}
                    onFocus={() => setFocusedField('email')}
                    onBlur={() => setFocusedField(null)}
                    placeholder="name@institution.org"
                    className="w-full bg-jet-black/50 border border-cool-steel/20 rounded-none py-3 pl-11 pr-4 text-white text-sm
                      placeholder:text-cool-steel/40 transition-all duration-200
                      focus:border-light-blue/60 focus:ring-2 focus:ring-light-blue/10 focus:bg-jet-black/80
                      focus:outline-none"
                    aria-label="Email or Username"
                    aria-required="true"
                  />
                </div>
              </motion.div>

              {/* Password field */}
              <motion.div
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.4 }}
              >
                <label
                  htmlFor="password"
                  className="block text-xs font-semibold text-slate-400 mb-1.5 uppercase tracking-wider"
                >
                  Password
                </label>
                <div className="relative group">
                  <Lock
                    size={18}
                    className={`absolute left-3.5 top-1/2 -translate-y-1/2 transition-colors duration-200 ${
                      focusedField === 'password' ? 'text-light-blue' : 'text-cool-steel'
                    }`}
                  />
                  <input
                    id="password"
                    name="password"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="current-password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    onFocus={() => setFocusedField('password')}
                    onBlur={() => setFocusedField(null)}
                    placeholder="••••••••"
                    className="w-full bg-jet-black/50 border border-cool-steel/20 rounded-none py-3 pl-11 pr-11 text-white text-sm
                      placeholder:text-cool-steel/40 transition-all duration-200
                      focus:border-light-blue/60 focus:ring-2 focus:ring-light-blue/10 focus:bg-jet-black/80
                      focus:outline-none"
                    aria-label="Password"
                    aria-required="true"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-3.5 top-1/2 -translate-y-1/2 text-slate-500 hover:text-violet-400
                      transition-colors duration-200 p-1 rounded-md focus-ring-violet"
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    tabIndex={-1}
                  >
                    {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                  </button>
                </div>
              </motion.div>

              {/* Remember me + forgot password */}
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ delay: 0.45 }}
                className="flex items-center justify-between"
              >
                <label className="flex items-center gap-2.5 cursor-pointer group">
                  <div className="relative">
                    <input
                      type="checkbox"
                      checked={rememberMe}
                      onChange={(e) => setRememberMe(e.target.checked)}
                      className="sr-only peer"
                    />
                    <div
                      className="w-4 h-4 rounded border border-slate-600 bg-slate-800/50
                        peer-checked:bg-violet-500 peer-checked:border-violet-500
                        transition-all duration-200 group-hover:border-slate-500"
                    />
                    <CheckCircle2
                      size={10}
                      className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2
                        text-white opacity-0 peer-checked:opacity-100 transition-opacity duration-200"
                    />
                  </div>
                  <span className="text-slate-400 text-sm group-hover:text-slate-300 transition-colors">
                    Remember me
                  </span>
                </label>
                <a
                  href="#"
                  className="text-sm text-light-blue hover:text-white transition-colors duration-200
                    hover:underline underline-offset-4"
                >
                  Forgot password?
                </a>
              </motion.div>

              {/* Error message */}
              <AnimatePresence>
                {error && (
                  <motion.div
                    initial={{ opacity: 0, y: -8, height: 0 }}
                    animate={{ opacity: 1, y: 0, height: 'auto' }}
                    exit={{ opacity: 0, y: -8, height: 0 }}
                    transition={{ duration: 0.25 }}
                    className="overflow-hidden"
                  >
                    <div className="flex items-start gap-2.5 bg-red-500/10 border border-red-500/20 rounded-xl p-3">
                      <AlertTriangle className="text-red-400 mt-0.5 shrink-0" size={16} />
                      <p className="text-red-300 text-sm leading-snug">{error}</p>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>

              {/* Login button */}
              <motion.div
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.5 }}
              >
                <button
                  type="submit"
                  disabled={isLoading || success}
                  className={`relative w-full overflow-hidden rounded-none py-3.5 px-4 text-white font-semibold text-sm
                    transition-all duration-300 flex items-center justify-center gap-2.5
                    disabled:opacity-70 disabled:cursor-not-allowed
                    ${
                      success
                        ? 'bg-success-green hover:bg-success-green'
                        : 'bg-blue-slate hover:bg-jet-black'
                    }
                    hover:shadow-lg hover:shadow-blue-slate/25 hover:-translate-y-0.5
                    active:translate-y-0 active:shadow-none`}
                >
                  <div className="absolute inset-0 bg-gradient-to-r from-transparent via-white/10 to-transparent translate-x-[-100%] hover:translate-x-[100%] transition-transform duration-700" />
                  {isLoading && !success ? (
                    <Loader2 className="h-5 w-5 animate-spin" />
                  ) : success ? (
                    <>
                      <CheckCircle2 size={18} />
                      <span>Authenticated</span>
                    </>
                  ) : (
                    <>
                      <span>Sign In</span>
                      <ArrowRight size={16} />
                    </>
                  )}
                </button>
              </motion.div>

              {/* Divider */}
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ delay: 0.55 }}
                className="relative flex items-center gap-4 py-1"
              >
                <div className="flex-1 h-px bg-gradient-to-r from-transparent via-slate-700 to-transparent" />
                <span className="text-[11px] text-slate-500 uppercase tracking-wider font-medium">
                  Or continue with
                </span>
                <div className="flex-1 h-px bg-gradient-to-r from-transparent via-slate-700 to-transparent" />
              </motion.div>

              {/* Social login placeholders */}
              <motion.div
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.6 }}
                className="grid grid-cols-2 gap-3"
              >
                {SOCIAL_PROVIDERS.map((provider) => (
                  <button
                    key={provider.name}
                    type="button"
                    className="flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl
                      bg-white/5 border border-white/10 text-slate-300 text-sm font-medium
                      hover:bg-white/10 hover:border-white/20 hover:text-white
                      transition-all duration-200 focus-ring-violet"
                    aria-label={`Sign in with ${provider.name}`}
                  >
                    <span className="w-5 h-5 rounded bg-white/10 flex items-center justify-center text-[10px] font-bold">
                      {provider.icon}
                    </span>
                    {provider.name}
                  </button>
                ))}
              </motion.div>
            </form>
          </GlassCard>

          {/* Footer */}
          <motion.p
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: 0.8 }}
            className="mt-6 text-center text-[11px] text-slate-600"
          >
            Protected by industry-standard encryption and audit logging.
            <br />
            Unauthorized access is monitored and reported.
          </motion.p>
        </motion.div>
      </div>
    </div>
  );
};

