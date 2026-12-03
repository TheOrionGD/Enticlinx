import React, { useState, useEffect } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { cn } from '../../lib/utils';
import { Menu, X, Activity } from 'lucide-react';
import { Button } from '../ui/Button';
import { motion, AnimatePresence } from 'motion/react';

const navLinks = [
  { name: 'Features', href: '/#features', section: 'features' },
  { name: 'How It Works', href: '/#how-it-works', section: 'how-it-works' },
  { name: 'Security', href: '/#security', section: 'security' },
  { name: 'Architecture', href: '/#architecture', section: 'architecture' },
  { name: 'Docs', href: '/documentation', section: null },
];

export const LandingNavbar: React.FC = () => {
  const [isScrolled, setIsScrolled] = useState(false);
  const [isMobileOpen, setIsMobileOpen] = useState(false);
  const [activeSection, setActiveSection] = useState('');
  const location = useLocation();
  const navigate = useNavigate();

  useEffect(() => {
    const handleScroll = () => {
      setIsScrolled(window.scrollY > 20);

      // Detect active section
      const sectionIds = ['features', 'how-it-works', 'security', 'architecture', 'live-preview'];
      for (const id of sectionIds) {
        const el = document.getElementById(id);
        if (el) {
          const rect = el.getBoundingClientRect();
          if (rect.top <= 120 && rect.bottom >= 120) {
            setActiveSection(id);
            break;
          }
        }
      }
    };
    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  const handleLinkClick = (e: React.MouseEvent, link: typeof navLinks[0]) => {
    if (!link.section) return;
    if (location.pathname === '/') {
      e.preventDefault();
      document.getElementById(link.section)?.scrollIntoView({ behavior: 'smooth' });
    } else {
      navigate(link.href);
    }
  };

  return (
    <motion.nav
      initial={{ y: -100, opacity: 0 }}
      animate={{ y: 0, opacity: 1 }}
      transition={{ duration: 0.5, ease: 'easeOut' }}
      className={cn(
        'fixed top-0 left-0 w-full z-40 transition-all duration-500 ease-in-out',
        isScrolled
          ? 'bg-white/95 backdrop-blur-2xl border-b border-cool-steel/50 shadow-lg shadow-jet-black/5'
          : 'bg-transparent'
      )}
    >
      <div className="max-w-7xl mx-auto px-6 lg:px-8">
        <div className="flex justify-between items-center h-20">

          {/* Logo */}
          <Link to="/" className="flex items-center gap-3 group">
            <motion.div
              whileHover={{ scale: 1.1, rotate: 3 }}
              transition={{ type: 'spring', stiffness: 400 }}
              className="w-10 h-10 bg-jet-black text-light-cyan border border-blue-slate/40 rounded-none flex items-center justify-center shadow-md"
            >
              <span className="text-xs font-black uppercase tracking-widest">EE</span>
            </motion.div>
            <div>
              <h1 className="text-xl font-display font-black tracking-tighter uppercase text-jet-black leading-none">
                Entity<span className="text-blue-slate">Ease</span>
              </h1>
              <div className="hidden md:flex items-center gap-1.5 mt-0.5">
                <div className="w-1.5 h-1.5 bg-success-green rounded-full animate-pulse" />
                <p className="text-[8px] font-black tracking-[0.3em] uppercase text-blue-slate/70">
                  HAN · ICD-11 · Live
                </p>
              </div>
            </div>
          </Link>

          {/* Desktop Nav */}
          <div className="hidden md:flex items-center gap-1">
            {navLinks.map((link) => {
              const isActive = link.section ? activeSection === link.section : false;
              return (
                <Link
                  key={link.name}
                  to={link.href}
                  onClick={(e) => handleLinkClick(e, link)}
                  className={cn(
                    'relative px-4 py-2 text-[11px] font-black uppercase tracking-widest transition-colors duration-200 group',
                    isActive ? 'text-jet-black' : 'text-blue-slate hover:text-jet-black'
                  )}
                >
                  {link.name}
                  <motion.span
                    className="absolute bottom-0 left-0 h-0.5 bg-blue-slate rounded-none"
                    initial={false}
                    animate={{ width: isActive ? '100%' : '0%' }}
                    transition={{ duration: 0.25 }}
                  />
                  <span className="absolute bottom-0 left-0 w-0 h-0.5 bg-blue-slate/40 transition-all duration-300 group-hover:w-full rounded-none" />
                </Link>
              );
            })}
          </div>

          {/* CTA */}
          <div className="hidden md:flex items-center gap-4">
            <div className="flex items-center gap-2 text-[9px] font-black uppercase tracking-[0.3em] text-blue-slate/70">
              <Activity className="h-3 w-3 text-success-green animate-pulse" />
              System Live
            </div>
            <Link to="/login">
              <motion.button
                whileHover={{ scale: 1.05 }}
                whileTap={{ scale: 0.97 }}
                className="px-6 py-2.5 bg-jet-black text-light-cyan text-[11px] font-black uppercase tracking-widest border border-jet-black hover:bg-blue-slate transition-colors duration-200 shadow-md"
              >
                Launch Console
              </motion.button>
            </Link>
          </div>

          {/* Mobile */}
          <div className="md:hidden flex items-center gap-3">
            <Link to="/login">
              <button className="px-4 py-2 bg-jet-black text-light-cyan text-[10px] font-black uppercase tracking-widest">
                Login
              </button>
            </Link>
            <button
              onClick={() => setIsMobileOpen(!isMobileOpen)}
              className="p-2 border border-cool-steel hover:bg-cool-steel/20 transition-colors"
            >
              {isMobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </button>
          </div>
        </div>
      </div>

      {/* Mobile Menu */}
      <AnimatePresence>
        {isMobileOpen && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            className="md:hidden border-t border-cool-steel bg-white/98 backdrop-blur-xl overflow-hidden"
          >
            <div className="py-6 space-y-1 px-6">
              {navLinks.map((link, i) => (
                <motion.div
                  key={link.name}
                  initial={{ opacity: 0, x: -20 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: i * 0.05 }}
                >
                  <Link
                    to={link.href}
                    className="block py-3 text-sm font-black uppercase tracking-widest text-jet-black/70 hover:text-jet-black border-b border-cool-steel/30 transition-colors"
                    onClick={(e) => {
                      handleLinkClick(e, link);
                      setIsMobileOpen(false);
                    }}
                  >
                    {link.name}
                  </Link>
                </motion.div>
              ))}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.nav>
  );
};
