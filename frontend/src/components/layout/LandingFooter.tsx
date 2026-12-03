import React from 'react';
import { Link } from 'react-router-dom';
import { Shield, Activity, Database, ShieldCheck, Github } from 'lucide-react';

const Footer: React.FC = () => {
  return (
    <footer className="border-t border-cool-steel bg-white">
      <div className="max-w-7xl mx-auto px-6 lg:px-8 py-16 lg:py-24">
        <div className="grid md:grid-cols-4 gap-12 lg:gap-16">
          {/* Brand */}
          <div className="space-y-6">
            <div className="flex items-center gap-3">
              <div className="w-12 h-12 bg-blue-slate text-cool-steel border border-blue-slate/30 rounded-none flex items-center justify-center shadow-lg">
                <span className="text-xs font-black uppercase tracking-widest">EE</span>
              </div>
              <div>
                <h3 className="text-xl font-display font-black uppercase text-text-primary tracking-tight">
                  Entity<span className="text-jet-black">Ease</span>
                </h3>
                <p className="text-[9px] font-black tracking-[0.4em] uppercase text-text-secondary">
                  HAN Extraction Framework
                </p>
              </div>
            </div>
            <p className="text-xs text-text-secondary font-medium leading-relaxed max-w-md">
              A production-grade <strong>HAN-based Clinical Entity Extraction Framework</strong>. 
              Built for healthcare scale, medical-grade accuracy, and ICD-11 mapping.
            </p>
          </div>

          {/* Product Links */}
          <div>
            <h4 className="text-xs font-black uppercase tracking-[0.2em] text-jet-black mb-8 flex items-center gap-2">
              <Activity className="h-4 w-4" />
              Product
            </h4>
            <ul className="space-y-4 text-xs font-bold uppercase tracking-wider text-text-secondary">
              <li><Link to="/login" className="hover:text-jet-black transition-colors">Dashboard</Link></li>
              <li><a href="#live-preview" className="hover:text-jet-black transition-colors cursor-pointer">Live Preview</a></li>
              <li><a href="#architecture" className="hover:text-jet-black transition-colors cursor-pointer">Architecture</a></li>
            </ul>
          </div>

          {/* Company */}
          <div>
            <h4 className="text-xs font-black uppercase tracking-[0.2em] text-jet-black mb-8 flex items-center gap-2">
              <Database className="h-4 w-4" />
              Company
            </h4>
            <ul className="space-y-4 text-xs font-bold uppercase tracking-wider text-text-secondary">
              <li><Link to="/documentation#about" className="hover:text-jet-black transition-colors">About</Link></li>
              <li><Link to="/documentation#careers" className="hover:text-jet-black transition-colors">Careers</Link></li>
              <li><Link to="/documentation#security" className="hover:text-jet-black transition-colors">Security</Link></li>
            </ul>
          </div>

          {/* Legal */}
          <div>
            <h4 className="text-xs font-black uppercase tracking-[0.2em] text-jet-black mb-8 flex items-center gap-2">
              <ShieldCheck className="h-4 w-4" />
              Legal
            </h4>
            <ul className="space-y-4 text-xs font-bold uppercase tracking-wider text-text-secondary">
              <li><Link to="/documentation#privacy" className="hover:text-jet-black transition-colors">Privacy</Link></li>
              <li><Link to="/documentation#terms" className="hover:text-jet-black transition-colors">Terms</Link></li>
              <li><Link to="/documentation#compliance" className="hover:text-jet-black transition-colors">Compliance</Link></li>
            </ul>
          </div>
        </div>

        <div className="border-t border-cool-steel mt-16 pt-12 flex flex-col md:flex-row justify-between items-center gap-6">
          <p className="text-[10px] font-black tracking-[0.4em] uppercase text-text-secondary text-center md:text-left">
            © 2026 Enticlinx. All rights reserved. Node 842-AX
          </p>
          <div className="flex items-center gap-6">
            <div className="flex gap-1">
              <div className="h-1.5 w-1.5 rounded-full bg-blue-slate/40" />
              <div className="h-1.5 w-1.5 rounded-full bg-blue-slate/60 animate-pulse" />
              <div className="h-1.5 w-1.5 rounded-full bg-blue-slate/40" />
            </div>
            <a href="#" className="p-2 border border-cool-steel hover:border-blue-slate rounded-none transition-colors group bg-light-cyan/30">
              <Github className="h-4 w-4 text-text-secondary group-hover:text-jet-black" />
            </a>
          </div>
        </div>
      </div>
    </footer>
  );
};

export const LandingFooter = Footer;

