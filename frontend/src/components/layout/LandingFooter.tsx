import React from 'react';
import { Link } from 'react-router-dom';
import { Shield, Activity, Database, ShieldCheck, Github } from 'lucide-react';

const Footer: React.FC = () => {
  return (
    <footer className="border-t border-base-800/50 bg-base-950/50 backdrop-blur-sm">
      <div className="max-w-7xl mx-auto px-6 lg:px-8 py-16 lg:py-24">
        <div className="grid md:grid-cols-4 gap-12 lg:gap-16">
          {/* Brand */}
          <div className="space-y-6">
            <div className="flex items-center gap-3">
              <div className="w-12 h-12 bg-clinical-accent/20 border-2 border-clinical-accent/30 rounded-lg flex items-center justify-center">
                <span className="text-xs font-bold text-clinical-accent uppercase tracking-widest">EE</span>
              </div>
              <div>
                <h3 className="text-xl font-display font-bold uppercase text-ivory tracking-tight">
                  Entity<span className="text-clinical-accent">Ease</span>
                </h3>
                <p className="text-[9px] font-bold tracking-[0.4em] uppercase text-base-700">
                  Clinical Intelligence Platform
                </p>
              </div>
            </div>
            <p className="text-xs text-base-700 leading-relaxed max-w-md">
              Enterprise-grade AI for clinical documentation. ICD-11 mapping, async processing, 
              and medical-grade accuracy built for healthcare scale.
            </p>
          </div>

          {/* Product Links */}
          <div>
            <h4 className="text-sm font-bold uppercase tracking-wider text-ivory mb-6 flex items-center gap-2">
              <Activity className="h-4 w-4" />
              Product
            </h4>
            <ul className="space-y-3 text-xs font-bold uppercase tracking-wider text-base-600">
              <li><Link to="/login" className="hover:text-ivory transition-colors">Dashboard</Link></li>
              <li><a href="#live-preview" className="hover:text-ivory transition-colors cursor-pointer">Live Preview</a></li>
              <li><a href="#architecture" className="hover:text-ivory transition-colors cursor-pointer">Architecture</a></li>
            </ul>
          </div>

          {/* Company */}
          <div>
            <h4 className="text-sm font-bold uppercase tracking-wider text-ivory mb-6 flex items-center gap-2">
              <Database className="h-4 w-4" />
              Company
            </h4>
            <ul className="space-y-3 text-xs font-bold uppercase tracking-wider text-base-600">
              <li><a href="#" className="hover:text-ivory transition-colors">About</a></li>
              <li><a href="#" className="hover:text-ivory transition-colors">Careers</a></li>
              <li><a href="#" className="hover:text-ivory transition-colors">Security</a></li>
            </ul>
          </div>

          {/* Legal */}
          <div>
            <h4 className="text-sm font-bold uppercase tracking-wider text-ivory mb-6 flex items-center gap-2">
              <ShieldCheck className="h-4 w-4" />
              Legal
            </h4>
            <ul className="space-y-3 text-xs font-bold uppercase tracking-wider text-base-600">
              <li><Link to="/privacy" className="hover:text-ivory transition-colors">Privacy</Link></li>
              <li><Link to="/terms" className="hover:text-ivory transition-colors">Terms</Link></li>
              <li><a href="#" className="hover:text-ivory transition-colors">Compliance</a></li>
            </ul>
          </div>
        </div>

        <div className="border-t border-base-800/50 mt-16 pt-12 flex flex-col md:flex-row justify-between items-center gap-6">
          <p className="text-[10px] font-bold tracking-[0.3em] uppercase text-base-700 text-center md:text-left">
            © 2024 EntityEase. All rights reserved. Node 842-AX
          </p>
          <div className="flex items-center gap-6">
            <div className="flex gap-1">
              <div className="h-1 w-1 rounded-full bg-clinical-accent/50" />
              <div className="h-1 w-1 rounded-full bg-clinical-accent/50 animate-pulse" />
              <div className="h-1 w-1 rounded-full bg-clinical-accent/50" />
            </div>
            <a href="#" className="p-2 hover:bg-base-900 rounded-lg transition-colors group">
              <Github className="h-4 w-4 text-base-600 group-hover:text-ivory" />
            </a>
          </div>
        </div>
      </div>
    </footer>
  );
};

export const LandingFooter = Footer;
