import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Shield, Lock, Eye, Fingerprint, AlertTriangle, Bell } from 'lucide-react';

interface TipItem {
  icon: React.ReactNode;
  title: string;
  description: string;
  color: string;
}

const TIPS: TipItem[] = [
  {
    icon: <Lock size={20} />,
    title: 'Strong Authentication',
    description: 'Always use strong, unique passwords and enable 2FA where available.',
    color: 'text-emerald-400',
  },
  {
    icon: <Eye size={20} />,
    title: 'Phishing Awareness',
    description: 'Verify sender identity before clicking links or downloading attachments.',
    color: 'text-amber-400',
  },
  {
    icon: <Fingerprint size={20} />,
    title: 'Biometric Ready',
    description: 'System supports modern biometric login for enhanced convenience.',
    color: 'text-violet-400',
  },
  {
    icon: <Shield size={20} />,
    title: 'Data Encryption',
    description: 'All clinical data is encrypted at rest and in transit per HIPAA standards.',
    color: 'text-cyan-400',
  },
  {
    icon: <Bell size={20} />,
    title: 'Session Monitoring',
    description: 'Inactive sessions auto-terminate after 15 minutes for your safety.',
    color: 'text-rose-400',
  },
  {
    icon: <AlertTriangle size={20} />,
    title: 'Audit Logging',
    description: 'Every access is logged and auditable by system administrators.',
    color: 'text-orange-400',
  },
];

export const SecurityTipPanel: React.FC = () => {
  const [activeIndex, setActiveIndex] = useState(0);

  useEffect(() => {
    const timer = setInterval(() => {
      setActiveIndex((prev) => (prev + 1) % TIPS.length);
    }, 5000);
    return () => clearInterval(timer);
  }, []);

  return (
    <div className="w-full max-w-md">
      <div className="flex items-center gap-2 mb-4">
        <Shield size={16} className="text-violet-400" />
        <span className="text-[10px] font-bold uppercase tracking-[0.2em] text-slate-400">
          Security Awareness
        </span>
      </div>
      <AnimatePresence mode="wait">
        <motion.div
          key={activeIndex}
          initial={{ opacity: 0, y: 12, filter: 'blur(4px)' }}
          animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
          exit={{ opacity: 0, y: -12, filter: 'blur(4px)' }}
          transition={{ duration: 0.5, ease: 'easeOut' }}
          className="bg-white/5 border border-white/10 rounded-2xl p-5 backdrop-blur-md"
        >
          <div className={`flex items-center gap-3 mb-2 ${TIPS[activeIndex].color}`}>
            {TIPS[activeIndex].icon}
            <h4 className="text-sm font-semibold">{TIPS[activeIndex].title}</h4>
          </div>
          <p className="text-slate-300 text-sm leading-relaxed">
            {TIPS[activeIndex].description}
          </p>
        </motion.div>
      </AnimatePresence>
      {/* Dots indicator */}
      <div className="flex justify-center gap-1.5 mt-4">
        {TIPS.map((_, i) => (
          <button
            key={i}
            onClick={() => setActiveIndex(i)}
            className={`h-1.5 rounded-full transition-all duration-300 ${
              i === activeIndex ? 'w-6 bg-violet-400' : 'w-1.5 bg-white/20 hover:bg-white/40'
            }`}
            aria-label={`Show tip ${i + 1}`}
          />
        ))}
      </div>
    </div>
  );
};

