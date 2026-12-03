import React, { useMemo } from 'react';
import { motion } from 'motion/react';

const BLOB_CONFIG = [
  { size: 500, left: '-10%', top: '-10%', color: 'rgba(167,139,250,0.25)', duration: 18 },
  { size: 400, right: '-5%', top: '20%', color: 'rgba(99,102,241,0.18)', duration: 22 },
  { size: 350, left: '15%', bottom: '-10%', color: 'rgba(45,212,191,0.15)', duration: 20 },
  { size: 280, right: '20%', bottom: '5%', color: 'rgba(167,139,250,0.12)', duration: 25 },
];

export const AnimatedBackground: React.FC = () => {
  const blobs = useMemo(
    () =>
      BLOB_CONFIG.map((b, i) => (
        <motion.div
          key={i}
          className="absolute rounded-full pointer-events-none"
          style={{
            width: b.size,
            height: b.size,
            left: b.left,
            top: b.top,
            right: b.right,
            bottom: b.bottom,
            background: `radial-gradient(circle, ${b.color} 0%, transparent 70%)`,
            filter: 'blur(60px)',
          }}
          animate={{
            x: [0, 40, -30, 20, 0],
            y: [0, -30, 40, -20, 0],
            scale: [1, 1.1, 0.95, 1.05, 1],
          }}
          transition={{
            duration: b.duration,
            repeat: Infinity,
            ease: 'easeInOut',
          }}
        />
      )),
    []
  );

  return (
    <div className="absolute inset-0 overflow-hidden pointer-events-none">
      {/* Animated gradient mesh */}
      <div
        className="absolute inset-0 opacity-40"
        style={{
          background:
            'linear-gradient(135deg, rgba(15,23,42,1) 0%, rgba(30,27,75,0.9) 40%, rgba(15,23,42,1) 70%, rgba(49,46,129,0.8) 100%)',
        }}
      />
      <motion.div
        className="absolute inset-0 opacity-20"
        animate={{
          background: [
            'radial-gradient(circle at 20% 30%, rgba(167,139,250,0.3), transparent 50%)',
            'radial-gradient(circle at 80% 70%, rgba(99,102,241,0.3), transparent 50%)',
            'radial-gradient(circle at 50% 50%, rgba(45,212,191,0.3), transparent 50%)',
            'radial-gradient(circle at 20% 30%, rgba(167,139,250,0.3), transparent 50%)',
          ],
        }}
        transition={{ duration: 12, repeat: Infinity, ease: 'easeInOut' }}
      />
      {/* Floating blobs */}
      {blobs}
      {/* Noise overlay */}
      <div
        className="absolute inset-0 opacity-[0.03]"
        style={{
          backgroundImage: `url("data:image/svg+xml,%3Csvg viewBox='0 0 256 256' xmlns='http://www.w3.org/2000/svg'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.65' numOctaves='3' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)' opacity='1'/%3E%3C/svg%3E")`,
          backgroundRepeat: 'repeat',
          backgroundSize: '128px 128px',
        }}
      />
    </div>
  );
};

