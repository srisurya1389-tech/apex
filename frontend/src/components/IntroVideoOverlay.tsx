import { ReactNode, useCallback, useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { ArrowRight } from 'lucide-react';

const INTRO_ENABLED_KEY = 'apex_intro_enabled_v1';
const INTRO_VIDEO_SRC = '/assets/intro.mp4';

type OverlayPhase = 'checking' | 'playing' | 'exiting' | 'done';

function readIntroEnabled(): boolean {
  try {
    const raw = window.localStorage.getItem(INTRO_ENABLED_KEY);
    if (raw === null) return true;
    return raw !== 'false';
  } catch {
    return true;
  }
}

function writeIntroEnabled(enabled: boolean): void {
  try {
    window.localStorage.setItem(INTRO_ENABLED_KEY, String(enabled));
  } catch {
    // Ignore storage quota / privacy mode errors
  }
}

export interface IntroVideoOverlayProps {
  src?: string;
  children: ReactNode;
}

/**
 * Full-viewport intro wrapper rendered before dashboard routes.
 * Probes `/assets/intro.mp4` cleanly and only mounts children after the intro completes,
 * is skipped (button / Escape), is toggled Off in localStorage, or fails/blocks playback.
 */
export function IntroVideoOverlay({ src = INTRO_VIDEO_SRC, children }: IntroVideoOverlayProps) {
  const prefersReduced = Boolean(useReducedMotion());
  const videoRef = useRef<HTMLVideoElement>(null);

  const [introEnabled, setIntroEnabled] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    return readIntroEnabled();
  });

  const [phase, setPhase] = useState<OverlayPhase>(() => {
    if (typeof window === 'undefined') return 'done';
    return readIntroEnabled() ? 'checking' : 'done';
  });

  const bypassImmediately = useCallback(() => {
    setPhase('done');
  }, []);

  const triggerExit = useCallback(() => {
    if (prefersReduced) {
      setPhase('done');
    } else {
      setPhase((prev) => (prev === 'playing' ? 'exiting' : 'done'));
    }
  }, [prefersReduced]);

  // Probe the video asset first so missing files bypass straight to the dashboard
  useEffect(() => {
    if (phase !== 'checking') return;
    let cancelled = false;
    fetch(src, { method: 'HEAD' })
      .then((res) => {
        if (cancelled) return;
        const ct = (res.headers.get('content-type') || '').toLowerCase();
        if (res.ok && ct.startsWith('video/')) {
          setPhase('playing');
        } else {
          bypassImmediately();
        }
      })
      .catch(() => {
        if (!cancelled) bypassImmediately();
      });
    return () => {
      cancelled = true;
    };
  }, [phase, src, bypassImmediately]);

  // Attempt muted autoplay explicitly so autoplay rejection skips cleanly to dashboard
  useEffect(() => {
    if (phase !== 'playing') return;
    const v = videoRef.current;
    if (!v) return;
    const playPromise = v.play();
    if (playPromise && typeof playPromise.catch === 'function') {
      playPromise.catch(() => {
        bypassImmediately();
      });
    }
  }, [phase, bypassImmediately]);

  // Escape key & background scroll lock while intro overlay is active
  useEffect(() => {
    if (phase === 'done') return;

    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && phase === 'playing') {
        triggerExit();
      }
    };
    window.addEventListener('keydown', onKeyDown);

    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [phase, triggerExit]);

  const handleToggleIntro = () => {
    const next = !introEnabled;
    setIntroEnabled(next);
    writeIntroEnabled(next);
  };

  if (phase === 'done') {
    return <>{children}</>;
  }

  return (
    <div
      className="fixed inset-0 z-[100] bg-black overflow-hidden select-none"
      role="dialog"
      aria-modal="true"
      aria-label="APEX TYRE LAB Intro Video"
    >
      <AnimatePresence
        mode="wait"
        onExitComplete={() => {
          setPhase('done');
        }}
      >
        {phase === 'playing' && (
          <motion.div
            key="apex-intro-stage"
            initial={{ opacity: 1 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: prefersReduced ? 0 : 0.4, ease: 'easeInOut' }}
            className="relative h-full w-full bg-black overflow-hidden"
          >
            <video
              ref={videoRef}
              src={src}
              autoPlay
              muted
              playsInline
              preload="auto"
              onEnded={triggerExit}
              onError={bypassImmediately}
              className="h-full w-full object-cover block"
            />

            {/* TOP-RIGHT: SKIP INTRO button (16px gutter + safe-area insets) */}
            <button
              type="button"
              onClick={triggerExit}
              style={{
                top: 'max(16px, env(safe-area-inset-top))',
                right: 'max(16px, env(safe-area-inset-right))',
              }}
              className="fixed z-10 inline-flex items-center gap-2 rounded-lg border border-white/20 bg-black/70 hover:bg-[#E10600] hover:border-[#E10600] backdrop-blur-md px-3.5 py-2 text-xs font-display font-semibold tracking-wider uppercase text-[#F2F4F7] transition-colors"
            >
              <span>Skip Intro</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </button>

            {/* BOTTOM-RIGHT: Intro On/Off switch (16px gutter + safe-area insets) */}
            <button
              type="button"
              role="switch"
              aria-checked={introEnabled}
              aria-label="Toggle intro video on future visits"
              onClick={handleToggleIntro}
              style={{
                bottom: 'max(16px, env(safe-area-inset-bottom))',
                right: 'max(16px, env(safe-area-inset-right))',
              }}
              className="fixed z-10 inline-flex items-center gap-2.5 rounded-lg border border-white/15 bg-black/75 hover:border-white/30 backdrop-blur-md px-3 py-2 text-xs font-mono text-[#F2F4F7] transition-colors"
            >
              <span className="text-[#9BA5B4]">Intro:</span>
              <span className={introEnabled ? 'text-emerald-400 font-semibold' : 'text-[#9BA5B4] font-semibold'}>
                {introEnabled ? 'On' : 'Off'}
              </span>
              <span
                className={`relative inline-flex h-4 w-7 shrink-0 items-center rounded-full transition-colors ${
                  introEnabled ? 'bg-[#E10600]' : 'bg-white/20'
                }`}
                aria-hidden="true"
              >
                <span
                  className={`inline-block h-3 w-3 rounded-full bg-white transition-transform ${
                    introEnabled ? 'translate-x-3.5' : 'translate-x-0.5'
                  }`}
                />
              </span>
            </button>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
