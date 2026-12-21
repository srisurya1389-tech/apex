import { AnimatePresence, motion } from 'framer-motion';
import { AlertCircle, CheckCircle2, Info, X } from 'lucide-react';
import { createContext, ReactNode, useCallback, useContext, useState } from 'react';
import type { Toast, ToastContextValue } from '../types';

const ToastContext = createContext<ToastContextValue>({
  notify: () => {},
  dismiss: () => {},
  toasts: [],
});

export function useToast() {
  return useContext(ToastContext);
}

export function ToastProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<Toast[]>([]);

  const dismiss = useCallback((id: string) => {
    setItems((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const notify = useCallback((message: string, type: Toast['type'] = 'info') => {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
    const toast: Toast = { id, type, message, duration: 3600 };
    setItems((prev) => [...prev.slice(-3), toast]);
    window.setTimeout(() => {
      setItems((prev) => prev.filter((item) => item.id !== id));
    }, 3600);
  }, []);

  return (
    <ToastContext.Provider value={{ notify, dismiss, toasts: items }}>
      {children}
      <ToastContainer />
    </ToastContext.Provider>
  );
}

function ToastContainer() {
  const { toasts, dismiss } = useToast();

  const ICONS = {
    success: CheckCircle2,
    error: AlertCircle,
    warning: AlertCircle,
    info: Info,
  };

  const accentClasses = {
    success: 'border-emerald-500/40 text-emerald-400',
    error: 'border-[#E10600]/50 text-rose-400',
    warning: 'border-amber-500/40 text-amber-400',
    info: 'border-cyan-500/35 text-cyan-400',
  };

  return (
    <div
      aria-live="polite"
      className="no-print fixed bottom-4 right-4 z-50 flex flex-col gap-2 max-w-sm w-full pointer-events-none px-4 sm:px-0"
    >
      <AnimatePresence>
        {toasts.map((toast: Toast) => {
          const Icon = ICONS[toast.type];
          const accent = accentClasses[toast.type];

          return (
            <motion.div
              key={toast.id}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 8 }}
              transition={{ duration: 0.16 }}
              className={`pointer-events-auto flex items-center gap-2.5 rounded-lg border bg-[#101722]/95 backdrop-blur px-3.5 py-2.5 shadow-xl text-xs ${accent}`}
            >
              <Icon className="h-4 w-4 shrink-0" />
              <span className="text-[#F2F4F7] flex-1">{toast.message}</span>
              <button
                type="button"
                onClick={() => dismiss(toast.id)}
                aria-label="Dismiss notification"
                className="text-[#9BA5B4] hover:text-white"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </motion.div>
          );
        })}
      </AnimatePresence>
    </div>
  );
}