import React, { useState, useEffect } from 'react';
import {LandingNavbar} from '../components/layout/LandingNavbar';
import {LandingFooter} from '../components/layout/LandingFooter';
// Landing sections - will be created next
import {
  HeroSection,
  HowItWorks,
  FeaturesSection,
  LivePreview,
  WhyEnticlinx,
  SecuritySection,
  ArchitectureHighlight,
  TestimonialSection,
  FinalCTA
} from '../components/landing';
import '../index.css'; // Ensure styles

const LandingPage: React.FC = () => {
  const [scrollProgress, setScrollProgress] = useState(0);

  useEffect(() => {
    const handleScroll = () => {
      const scrolled = document.documentElement.scrollTop;
      const total = document.documentElement.scrollHeight - document.documentElement.clientHeight;
      setScrollProgress(scrolled / total);
    };
    window.addEventListener('scroll', handleScroll);
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  return (
    <div className="min-h-screen bg-light-cyan text-text-primary overflow-x-hidden transition-colors duration-500">
      {/* Scroll progress bar */}
      <div className="fixed top-0 left-0 w-full h-1 bg-gradient-to-r from-blue-slate via-jet-black to-blue-slate z-50 origin-left" style={{ transform: `scaleX(${scrollProgress})` }} />
      
      <LandingNavbar />
      
      <main className="pt-0">
        <HeroSection />
        <HowItWorks />
        <FeaturesSection />
        <LivePreview />
        <WhyEnticlinx />
        <SecuritySection />
        <ArchitectureHighlight />
        <TestimonialSection />
        <FinalCTA />
      </main>
      
      <LandingFooter />
    </div>
  );
};

export { LandingPage };

