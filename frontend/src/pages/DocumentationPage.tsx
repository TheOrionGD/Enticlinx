import React, { useEffect } from 'react';
import { motion } from 'motion/react';
import { LandingNavbar } from '../components/layout/LandingNavbar';
import { LandingFooter } from '../components/layout/LandingFooter';
import { Card } from '../components/ui/Card';
import { Shield, ShieldCheck, Lock, Gavel, FileText, Info, Briefcase, Building2, ChevronRight, Globe, LockKeyhole, Search } from 'lucide-react';
import { cn } from '../lib/utils';

interface SectionProps {
  id: string;
  title: string;
  icon: React.ReactNode;
  children: React.ReactNode;
  className?: string;
}

const Section: React.FC<SectionProps> = ({ id, title, icon, children, className }) => (
  <motion.section
    id={id}
    initial={{ opacity: 0, y: 30 }}
    whileInView={{ opacity: 1, y: 0 }}
    viewport={{ once: true, margin: "-100px" }}
    transition={{ duration: 0.6, ease: "easeOut" }}
    className={cn("py-16 border-b border-cool-steel/50 last:border-0", className)}
  >
    <div className="flex items-center gap-4 mb-8">
      <div className="w-12 h-12 bg-blue-slate/10 border border-blue-slate/20 flex items-center justify-center text-jet-black">
        {icon}
      </div>
      <div>
        <h2 className="text-2xl font-display font-black uppercase tracking-tight text-text-primary">
          {title}
        </h2>
        <div className="h-1 w-12 bg-blue-slate mt-1" />
      </div>
    </div>
    <div className="prose prose-silver max-w-none text-text-secondary font-medium leading-relaxed">
      {children}
    </div>
  </motion.section>
);

const DocumentationPage: React.FC = () => {
  useEffect(() => {
    window.scrollTo(0, 0);
  }, []);

  return (
    <div className="min-h-screen bg-light-cyan text-text-primary overflow-x-hidden">
      <LandingNavbar />

      {/* Hero Header */}
      <header className="pt-32 pb-20 bg-white border-b border-cool-steel">
        <div className="max-w-7xl mx-auto px-6 lg:px-8 text-center">
          <motion.div
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            className="inline-block px-4 py-1.5 bg-blue-slate/10 border border-blue-slate/20 mb-6"
          >
            <span className="text-[10px] font-black uppercase tracking-[0.3em] text-jet-black">
              Resources & Compliance
            </span>
          </motion.div>
          <motion.h1 
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            className="text-5xl lg:text-7xl font-display font-black uppercase tracking-tighter text-text-primary mb-6"
          >
            Documentation<span className="text-jet-black">.</span>
          </motion.h1>
          <motion.p 
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.1 }}
            className="text-lg text-text-secondary max-w-2xl mx-auto font-medium"
          >
            A comprehensive guide to our company mission, security practices, and legal framework. 
            Built for healthcare transparency and medical-grade trust.
          </motion.p>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-6 lg:px-8 py-12">
        <div className="grid lg:grid-cols-[250px_1fr] gap-16">
          {/* Sticky Sidebar Navigation */}
          <aside className="hidden lg:block">
            <div className="sticky top-32 space-y-2">
              {[
                { name: 'Company', id: 'company' },
                { name: 'About', id: 'about' },
                { name: 'Careers', id: 'careers' },
                { name: 'Security', id: 'security' },
                { name: 'Legal', id: 'legal' },
                { name: 'Privacy', id: 'privacy' },
                { name: 'Terms', id: 'terms' },
                { name: 'Compliance', id: 'compliance' },
              ].map((item) => (
                <a
                  key={item.id}
                  href={`#${item.id}`}
                  className="block px-4 py-3 text-[10px] font-black uppercase tracking-widest text-text-secondary hover:text-jet-black hover:bg-blue-slate/5 border-l-2 border-transparent hover:border-blue-slate transition-all"
                  onClick={(e) => {
                    e.preventDefault();
                    document.getElementById(item.id)?.scrollIntoView({ behavior: 'smooth' });
                  }}
                >
                  {item.name}
                </a>
              ))}
            </div>
          </aside>

          {/* Content Sections */}
          <div className="space-y-4">
            <Section id="company" title="Company" icon={<Building2 size={24} />}>
              <div className="space-y-6">
                <div>
                  <h3 className="text-lg font-bold text-text-primary mb-3 uppercase tracking-wide">Overview</h3>
                  <p>
                    Enticlinx is a next-generation Clinical Intelligence Platform designed to bridge the gap between 
                    raw medical data and actionable clinical insights. Founded by a team of medical practitioners 
                    and AI researchers, we focus on the complex nuances of healthcare documentation.
                  </p>
                </div>
                <div className="grid md:grid-cols-2 gap-8 mt-8">
                  <Card className="p-8 border-blue-slate/10 bg-white hover:border-blue-slate/30 transition-all">
                    <h4 className="text-xs font-black uppercase tracking-widest text-jet-black mb-4">Mission</h4>
                    <p className="text-sm italic">
                      "To empower clinical decisions by transforming unstructured medical narratives into 
                      high-fidelity, compliant, and structured clinical intelligence."
                    </p>
                  </Card>
                  <Card className="p-8 border-blue-slate/10 bg-white hover:border-blue-slate/30 transition-all">
                    <h4 className="text-xs font-black uppercase tracking-widest text-jet-black mb-4">Vision</h4>
                    <p className="text-sm italic">
                      "A future where healthcare providers spend zero time on documentation and 100% of their 
                      attention on patient outcomes, enabled by invisible, intelligent clinical assistance."
                    </p>
                  </Card>
                </div>
              </div>
            </Section>

            <Section id="about" title="About" icon={<Info size={24} />}>
              <div className="space-y-6">
                <p>
                  Enticlinx leverages state-of-the-art Large Language Models (LLMs) specifically fine-tuned for 
                  clinical terminology. Our platform automates the extraction of entities like diagnoses, 
                  medications, procedures, and social determinants from unstructured clinical notes.
                </p>
                <div className="grid md:grid-cols-3 gap-4 py-4">
                  {[
                    { label: 'Target Users', value: 'Clinicians, Medical Auditors, Health Systems' },
                    { label: 'Platform Purpose', value: 'Documentation Accuracy & Revenue Cycle Efficiency' },
                    { label: 'Core Engine', value: 'Clinical LLM + ICD-11 Semantic Mapping' }
                  ].map((stat) => (
                    <div key={stat.label} className="p-4 bg-white border border-cool-steel">
                      <p className="text-[9px] font-black uppercase tracking-widest text-jet-black mb-1">{stat.label}</p>
                      <p className="text-sm font-bold text-text-primary uppercase tracking-tight">{stat.value}</p>
                    </div>
                  ))}
                </div>
              </div>
            </Section>

            <Section id="careers" title="Careers" icon={<Briefcase size={24} />}>
              <div className="bg-white border border-cool-steel p-12 text-center">
                <h3 className="text-xl font-bold text-text-primary mb-4 uppercase tracking-tight">Join the Revolution</h3>
                <p className="text-text-secondary max-w-xl mx-auto mb-8">
                  We are building the future of intelligent clinical entity extraction. If you are passionate 
                  about healthcare technology and AI, we want to hear from you.
                </p>
                <div className="inline-flex items-center gap-2 px-6 py-3 bg-text-primary text-white text-xs font-black uppercase tracking-widest cursor-pointer hover:bg-jet-black transition-colors">
                  View Openings <ChevronRight size={14} />
                </div>
              </div>
            </Section>

            <Section id="security" title="Security" icon={<Shield size={24} />}>
              <div className="space-y-8">
                <p>
                  Security is not a feature at Enticlinx; it is our foundation. We implement multi-layered 
                  defense mechanisms to ensure patient data remains confidential and integrity is never compromised.
                </p>
                <div className="grid md:grid-cols-2 gap-6">
                  {[
                    { 
                      title: "Data Protection", 
                      desc: "End-to-end encryption for all data at rest and in transit using AES-256 and TLS 1.3.",
                      icon: <LockKeyhole size={18} />
                    },
                    { 
                      title: "Access Control", 
                      desc: "Strict Role-Based Access Control (RBAC) ensuring users only access data necessary for their role.",
                      icon: <ShieldCheck size={18} />
                    },
                    { 
                      title: "Audit Logging", 
                      desc: "Immutable logs for every system action, providing a transparent trail for compliance reviews.",
                      icon: <Search size={18} />
                    },
                    { 
                      title: "Authentication", 
                      desc: "Secure session-based authentication with cryptographically signed cookies and MFA support.",
                      icon: <Lock size={18} />
                    }
                  ].map((item) => (
                    <Card key={item.title} className="p-6 bg-white border-cool-steel/50">
                      <div className="flex gap-4">
                        <div className="text-jet-black shrink-0">{item.icon}</div>
                        <div>
                          <h4 className="text-sm font-bold uppercase tracking-tight text-text-primary mb-2">{item.title}</h4>
                          <p className="text-xs leading-relaxed">{item.desc}</p>
                        </div>
                      </div>
                    </Card>
                  ))}
                </div>
              </div>
            </Section>

            <Section id="legal" title="Legal" icon={<Gavel size={24} />}>
              <div className="space-y-6">
                <h3 className="text-lg font-bold text-text-primary uppercase tracking-wide">Regulatory Framework</h3>
                <p>
                  Enticlinx operates under a strict legal framework designed for global healthcare standards. 
                  We maintain compliance with major data protection regulations and local healthcare laws.
                </p>
                <div className="p-6 bg-blue-slate/5 border-l-4 border-blue-slate italic">
                  <p className="text-sm">
                    <strong>Disclaimer:</strong> While Enticlinx provides medical-grade entity extraction, 
                    the final clinical responsibility rests with the licensed medical professional reviewing 
                    the extraction results. The platform is a Decision Support System (DSS).
                  </p>
                </div>
              </div>
            </Section>

            <Section id="privacy" title="Privacy" icon={<Globe size={24} />}>
              <div className="space-y-6">
                <p>
                  Your privacy—and the privacy of your patients—is our highest priority. We follow the 
                  principle of data minimization and purpose-driven processing.
                </p>
                <ul className="grid gap-4">
                  {[
                    "Zero-retention policies for non-essential clinical narratives.",
                    "Anonymized processing for AI model performance monitoring.",
                    "Complete transparency on data sub-processors and storage locations.",
                    "Right to access and right to be forgotten for all registered platform users."
                  ].map((text, i) => (
                    <li key={i} className="flex gap-3 items-start text-sm">
                      <div className="w-1.5 h-1.5 rounded-full bg-blue-slate mt-1.5 shrink-0" />
                      <span>{text}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </Section>

            <Section id="terms" title="Terms" icon={<FileText size={24} />}>
              <div className="space-y-4">
                <p>
                  By accessing the Enticlinx platform, users agree to the Terms of Service. These terms 
                  govern professional conduct, access restrictions, and the scope of platform usage.
                </p>
                <div className="bg-white border border-cool-steel p-6 space-y-4">
                  <h4 className="text-xs font-black uppercase tracking-widest text-jet-black">Key Conditions:</h4>
                  <div className="grid gap-2 text-xs font-bold uppercase tracking-tighter">
                    <p className="flex justify-between border-b border-light-cyan py-2">
                      <span>Access Condition</span>
                      <span className="text-text-primary">Authorized Professional Only</span>
                    </p>
                    <p className="flex justify-between border-b border-light-cyan py-2">
                      <span>Usage Scope</span>
                      <span className="text-text-primary">Clinical Documentation Review</span>
                    </p>
                    <p className="flex justify-between border-b border-light-cyan py-2">
                      <span>Prohibited Use</span>
                      <span className="text-text-primary">Automated Bulk Scraping</span>
                    </p>
                  </div>
                </div>
              </div>
            </Section>

            <Section id="compliance" title="Compliance" icon={<ShieldCheck size={24} />}>
              <div className="space-y-6">
                <p>
                  Enticlinx is built with healthcare workflow compliance readiness at its core. 
                  Our systems are designed to exceed typical data governance standards.
                </p>
                <div className="flex flex-wrap gap-3">
                  {['Auditability', 'Data Governance', 'Workflow Integrity', 'Standard Mapping', 'Clinical Accuracy'].map((tag) => (
                    <span key={tag} className="px-4 py-2 bg-white border border-blue-slate/20 text-[9px] font-black uppercase tracking-[0.2em] text-jet-black">
                      {tag}
                    </span>
                  ))}
                </div>
                <p className="text-sm font-medium mt-4">
                  Our platform supports full audit trails for clinical decision-making, ensuring that every 
                  extraction reviewed by a clinician is documented for compliance reviews and clinical audits.
                </p>
              </div>
            </Section>
          </div>
        </div>
      </main>

      <LandingFooter />
    </div>
  );
};

export default DocumentationPage;
