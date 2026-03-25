import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { cn } from '../../lib/utils';
import { Menu, X } from 'lucide-react';
import { Button } from '../ui/Button';
import { motion } from 'motion/react';

const navLinks = [
  { name: 'How It Works', href: '#how-it-works' },
  { name: 'Features', href: '#features' },
  { name: 'Live Preview', href: '#live-preview' },
  { name: 'Architecture', href: '#architecture' },
];

export const LandingNavbar: React.FC = () => {
  const [isScrolled, setIsScrolled] = useState(false);
  const [isMobileOpen, setIsMobileOpen] = useState(false);

  useEffect(() => {
    const handleScroll = () => {
      setIsScrolled(window.scrollY > 20);
    };
    window.addEventListener('scroll', handleScroll);
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  return (
    <motion.nav 
      initial={{ y: -100 }}
      animate={{ y: 0 }}
      className={`fixed top-0 left-0 w-full z-40 transition-all duration-300 ease-in-out ${
        isScrolled 
          ? 'bg-white/95 backdrop-blur-xl border-b border-silver-medium shadow-xl' 
          : 'bg-silver-light/70 backdrop-blur-sm'
      }`}
    >
      <div className="max-w-7xl mx-auto px-6 lg:px-8">
        <div className="flex justify-between items-center h-20">
          {/* Logo */}
          <Link to="/" className="flex items-center gap-2 group">
            <div className="w-10 h-10 bg-gold-medium text-silver-dark border border-gold-medium/30 rounded-none flex items-center justify-center shadow-sm group-hover:scale-110 transition-all">
              <span className="text-xs font-black uppercase tracking-widest">EE</span>
            </div>
            <div>
              <h1 className="text-xl lg:text-2xl font-display font-black tracking-tight uppercase text-text-primary">
                Entity<span className="text-gold-dark">Ease</span>
              </h1>
              <p className="text-[8px] font-black tracking-[0.3em] uppercase text-gold-dark/80 hidden md:block">
                Clinical Intelligence
              </p>
            </div>
          </Link>

          {/* Desktop Nav */}
          <div className="hidden md:flex items-center gap-8">
            {navLinks.map((link) => (
              <a
                key={link.name}
                href={link.href}
                className="text-xs font-black uppercase tracking-widest text-text-primary/70 hover:text-gold-dark transition-colors group relative"
                onClick={(e) => {
                  e.preventDefault();
                  document.querySelector(link.href)?.scrollIntoView({ behavior: 'smooth' });
                }}
              >
                {link.name}
                <span className="absolute -bottom-1 left-0 w-0 h-0.5 bg-gold-medium transition-all duration-300 group-hover:w-full" />
              </a>
            ))}
            <Button size="sm" className="uppercase tracking-widest font-bold">
              <Link to="/login">Get Started</Link>
            </Button>
          </div>

          {/* Mobile menu button */}
          <div className="md:hidden flex items-center gap-4">
            <Button size="sm" className="uppercase tracking-widest font-bold">
              <Link to="/login">Get Started</Link>
            </Button>
            <button
              onClick={() => setIsMobileOpen(!isMobileOpen)}
              className="p-2 rounded-none hover:bg-silver-medium/20 transition-colors border border-silver-medium"
            >
              {isMobileOpen ? <X className="h-5 w-5 text-text-primary" /> : <Menu className="h-5 w-5 text-text-primary" />}
            </button>
          </div>
        </div>

        {/* Mobile menu */}
        {isMobileOpen && (
          <motion.div 
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            className="md:hidden border-t border-silver-medium bg-silver-light/95"
          >
            <div className="py-6 space-y-4 px-6">
              {navLinks.map((link) => (
                <a
                  key={link.name}
                  href={link.href}
                  className="block py-3 text-sm font-bold uppercase tracking-wider text-text-primary/80 hover:text-text-primary transition-colors"
                  onClick={() => {
                    setIsMobileOpen(false);
                    document.querySelector(link.href)?.scrollIntoView({ behavior: 'smooth' });
                  }}
                >
                  {link.name}
                </a>
              ))}
            </div>
          </motion.div>
        )}
      </div>
    </motion.nav>
  );
};

