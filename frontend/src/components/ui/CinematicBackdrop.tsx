import { motion, useReducedMotion } from 'framer-motion';

const PARTICLES = [
  { id: 1, x: '12%', y: '18%', size: 2, duration: 14, delay: 0 },
  { id: 2, x: '28%', y: '64%', size: 2, duration: 18, delay: 2 },
  { id: 3, x: '44%', y: '28%', size: 1.5, duration: 16, delay: 1 },
  { id: 4, x: '61%', y: '74%', size: 2, duration: 20, delay: 3 },
  { id: 5, x: '76%', y: '22%', size: 2, duration: 15, delay: 0.5 },
  { id: 6, x: '88%', y: '56%', size: 1.5, duration: 17, delay: 2.5 },
  { id: 7, x: '19%', y: '84%', size: 1.5, duration: 19, delay: 1.2 },
  { id: 8, x: '53%', y: '48%', size: 2, duration: 16, delay: 4 },
  { id: 9, x: '69%', y: '38%', size: 1.5, duration: 21, delay: 0.8 },
  { id: 10, x: '92%', y: '82%', size: 2, duration: 15, delay: 3.2 },
];

export function CinematicBackdrop() {
  const prefersReduced = useReducedMotion();

  return (
    <div
      className="no-print pointer-events-none fixed inset-0 z-0 overflow-hidden"
      aria-hidden="true"
    >
      {/* Subtle Telemetry Technical Grid */}
      <div className="telemetry-grid absolute inset-0 opacity-65" />

      {/* Atmospheric Dark Graphite & Crimson Gradient Glow */}
      <motion.div
        animate={
          prefersReduced
            ? undefined
            : {
                x: [0, 28, -18, 0],
                y: [0, -18, 12, 0],
                opacity: [0.55, 0.78, 0.55],
              }
        }
        transition={{ duration: 22, repeat: Infinity, ease: 'easeInOut' }}
        className="absolute -top-36 right-[-8%] h-[480px] w-[620px] rounded-full blur-3xl"
        style={{
          background:
            'radial-gradient(circle, rgba(225,6,0,0.11) 0%, rgba(16,23,34,0.22) 55%, transparent 75%)',
        }}
      />

      <motion.div
        animate={
          prefersReduced
            ? undefined
            : {
                x: [0, -24, 16, 0],
                y: [0, 14, -14, 0],
                opacity: [0.35, 0.55, 0.35],
              }
        }
        transition={{ duration: 26, repeat: Infinity, ease: 'easeInOut' }}
        className="absolute -bottom-40 left-[12%] h-[420px] w-[540px] rounded-full blur-3xl"
        style={{
          background:
            'radial-gradient(circle, rgba(34,211,238,0.06) 0%, rgba(16,23,34,0.25) 55%, transparent 75%)',
        }}
      />

      {/* Low-density Floating Motorsport Particles */}
      {!prefersReduced &&
        PARTICLES.map((p) => (
          <motion.span
            key={p.id}
            style={{
              left: p.x,
              top: p.y,
              width: `${p.size}px`,
              height: `${p.size}px`,
            }}
            animate={{
              y: [-8, 10, -8],
              opacity: [0.14, 0.45, 0.14],
            }}
            transition={{
              duration: p.duration,
              delay: p.delay,
              repeat: Infinity,
              ease: 'easeInOut',
            }}
            className="absolute rounded-full bg-[#F2F4F7]"
          />
        ))}
    </div>
  );
}
