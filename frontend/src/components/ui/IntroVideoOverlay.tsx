import { useCallback, useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { ArrowRight, Volume2, VolumeX } from 'lucide-react';

const INTRO_STORAGE_KEY = 'apex_intro_seen_v1';
const INTRO_VIDEO_SRC = '/assets/intro.mp4';

export interface IntroVideoOverlayProps {
  src?: string;
}

/**
 * Full-viewport pre-dashboard cinematic intro player.
 * Probes the configured video asset first so the dashboard never flashes or blocks
 * if no intro video has been placed yet, or when prefers-reduced-motion is enabled.
 * Append `?intro=1` to the URL to replay on demand.
 */
export function IntroVideoOverlay({ src = INTRO_VIDEO_SRC }: IntroVideoOverlayProps) {
  const prefersReduced = Boolean(useReducedMotion());
  const videoRef = useRef<HTMLVideoElement>(null);

  const [shouldShow, setShouldShow] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    const params = new URLSearchParams(window.location.search);
    if (params.get('intro') === '1') return true;
    return window.sessionStorage.getItem(INTRO_STORAGE_KEY) !== '1';
  });
  const [videoExists, setVideoExists] = useState<boolean>(false);
  const [ready, setReady] = useState<boolean>(false);
  const [muted, setMuted] = useState<boolean>(true);
  const [progress, setProgress] = useState<number>(0);

  const dismiss = useCallback(() => {
    try {
      window.sessionStorage.setItem(INTRO_STORAGE_KEY, '1');
    } catch {
      // Ignore storage restrictions
    }
    setShouldShow(false);
  }, []);

  useEffect(() => {
    if (!shouldShow || prefersReduced) {
      if (prefersReduced && shouldShow) dismiss();
      return;
    }
    let cancelled = false;
    fetch(src, { method: 'HEAD' })
      .then((res) => {
        if (cancelled) return;
        const ct = (res.headers.get('content-type') || '').toLowerCase();
        if (res.ok && ct.startsWith('video/')) {
          setVideoExists(true);
        } else {
          dismiss();
        }
      })
      .catch(() => {
        if (!cancelled) dismiss();
      });
    return () => {
      cancelled = true;
    };
  }, [src, shouldShow, prefersReduced, dismiss]);

  const active = shouldShow && videoExists;

  useEffect(() => {
    if (!active) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' || e.key === ' ' || e.key === 'Enter') {
        dismiss();
      }
    };
    window.addEventListener('keydown', onKeyDown);

    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [active, dismiss]);

  const toggleMute = () => {
    const v = videoRef.current;
    const next = !muted;
    setMuted(next);
    if (v) {
      v.muted = next;
      if (!next && v.paused) {
        void v.play().catch(() => {});
      }
    }
  };

  return (
    <AnimatePresence>
      {active && (
        <motion.div
          key="apex-intro-overlay"
          initial={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.45, ease: 'easeOut' }}
          className="fixed inset-0 z-[100] bg-[#080B10] flex items-center justify-center overflow-hidden"
          role="dialog"
          aria-modal="true"
          aria-label="APEX TYRE LAB Intro Video"
        >
          <video
            ref={videoRef}
            src={src}
            autoPlay
            muted={muted}
            playsInline
            preload="auto"
            onCanPlay={() => setReady(true)}
            onTimeUpdate={(e) => {
              const el = e.currentTarget;
              if (el.duration > 0) {
                setProgress(Math.min(100, (el.currentTime / el.duration) * 100));
              }
            }}
            onEnded={dismiss}
            onError={dismiss}
            className={`h-full w-full object-cover transition-opacity duration-300 ${
              ready ? 'opacity-100' : 'opacity-0'
            }`}
          />

          <div
            className="pointer-events-none absolute inset-0"
            style={{
              background:
                'linear-gradient(180deg, rgba(8,11,16,0.55) 0%, rgba(8,11,16,0) 22%, rgba(8,11,16,0) 74%, rgba(8,11,16,0.82) 100%)',
            }}
            aria-hidden="true"
          />

          <div className="pointer-events-none absolute top-5 left-5 sm:top-7 sm:left-7 flex items-center gap-2.5">
            <svg viewBox="0 0 48 16" className="h-3.5 w-8" aria-hidden="true">
              <path d="M2 14 L13 2 L34 2 L29 7 L16 7 L10 14 Z" fill="#E10600" />
              <path d="M27 14 L38 2 L45 2 L34 14 Z" fill="#FF3030" />
            </svg>
            <span className="font-display text-sm font-bold tracking-[0.14em] text-[#F2F4F7] uppercase">
              APEX <span className="text-[#E10600]">TYRE LAB</span>
            </span>
          </div>

          <div className="absolute bottom-6 left-5 right-5 sm:bottom-8 sm:left-8 sm:right-8 flex items-center justify-between gap-3">
            <button
              type="button"
              onClick={toggleMute}
              aria-label={muted ? 'Unmute intro audio' : 'Mute intro audio'}
              className="inline-flex items-center gap-1.5 rounded-lg border border-white/15 bg-[#101722]/85 backdrop-blur px-3 py-2 text-xs font-mono text-[#F2F4F7] hover:border-white/30 transition-colors"
            >
              {muted ? <VolumeX className="h-3.5 w-3.5 text-[#9BA5B4]" /> : <Volume2 className="h-3.5 w-3.5 text-[#E10600]" />}
              <span>{muted ? 'Unmute' : 'Sound On'}</span>
            </button>

            <button
              type="button"
              onClick={dismiss}
              className="inline-flex items-center gap-2 rounded-lg border border-[#E10600]/75 bg-[#E10600]/90 hover:bg-[#FF3030] px-4 py-2 text-xs font-display font-semibold tracking-wider uppercase text-white shadow-lg transition-colors"
            >
              <span>Skip Intro</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>

          <div className="absolute inset-x-0 bottom-0 h-[3px] bg-white/10" aria-hidden="true">
            <div
              className="h-full bg-[#E10600] transition-[width] duration-150 ease-linear"
              style={{ width: `${progress}%` }}
            />
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
