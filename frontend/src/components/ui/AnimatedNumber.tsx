import { useEffect, useRef, useState } from 'react';
import { useReducedMotion } from 'framer-motion';

interface AnimatedNumberProps {
  value: string | number;
  durationMs?: number;
}

const NUMERIC_TOKEN = /^([+-]?)(\d+(?:\.\d+)?)(.*)$/;

export function AnimatedNumber({ value, durationMs = 420 }: AnimatedNumberProps) {
  const prefersReduced = useReducedMotion();
  const str = String(value);
  const match = NUMERIC_TOKEN.exec(str.trim());
  const prevTargetRef = useRef<number | null>(null);
  const [rendered, setRendered] = useState<string>(str);

  useEffect(() => {
    if (prefersReduced || !match) {
      setRendered(str);
      prevTargetRef.current = match ? Number(match[1] + match[2]) : null;
      return;
    }

    const sign = match[1];
    const numStr = match[2];
    const suffix = match[3] || '';
    const target = Number(sign + numStr);
    if (!Number.isFinite(target)) {
      setRendered(str);
      return;
    }

    const decimals = numStr.includes('.') ? numStr.split('.')[1].length : 0;
    const startVal = prevTargetRef.current ?? target * 0.85;
    prevTargetRef.current = target;

    if (Math.abs(target - startVal) < 1e-9) {
      setRendered(str);
      return;
    }

    let rafId = 0;
    const t0 = performance.now();
    const tick = (now: number) => {
      const p = Math.min(1, (now - t0) / durationMs);
      const eased = 1 - Math.pow(1 - p, 3);
      const curr = startVal + (target - startVal) * eased;
      const prefix = sign === '+' && curr >= 0 ? '+' : '';
      setRendered(`${prefix}${curr.toFixed(decimals)}${suffix}`);
      if (p < 1) {
        rafId = requestAnimationFrame(tick);
      } else {
        setRendered(str);
      }
    };
    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [str, durationMs, prefersReduced]);

  return <>{rendered}</>;
}
