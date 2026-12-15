import { createContext, useCallback, useContext, useMemo, useRef, useState } from 'react';
import { CheckCircleIcon, CloseIcon } from '../components/Icons';

const ToastContext = createContext(null);

export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([]);
  const nextIdRef = useRef(1);

  const dismissToast = useCallback((id) => {
    setToasts((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const addToast = useCallback(
    (type, message) => {
      if (!message) return;
      const id = nextIdRef.current++;
      setToasts((prev) => [...prev, { id, type, message }]);
      window.setTimeout(() => {
        dismissToast(id);
      }, 4000);
    },
    [dismissToast]
  );

  const toast = useMemo(
    () => ({
      success: (message) => addToast('success', message),
      error: (message) => addToast('error', message),
      info: (message) => addToast('info', message),
    }),
    [addToast]
  );

  return (
    <ToastContext.Provider value={toast}>
      {children}

      {/* Non-intrusive accessible toast viewport */}
      <div
        aria-live="polite"
        aria-atomic="true"
        className="fixed bottom-4 right-4 z-50 flex flex-col gap-2.5 w-full max-w-sm pointer-events-none px-4 sm:px-0"
      >
        {toasts.map((item) => {
          const isError = item.type === 'error';
          const isSuccess = item.type === 'success';
          return (
            <div
              key={item.id}
              role="status"
              className={`pointer-events-auto animate-toast-in flex items-start gap-3 rounded-xl border bg-white/95 dark:bg-slate-900/95 backdrop-blur-md p-3.5 shadow-lg ${
                isError
                  ? 'border-rose-200 dark:border-rose-500/30'
                  : isSuccess
                    ? 'border-emerald-200 dark:border-emerald-500/30'
                    : 'border-slate-200 dark:border-slate-700'
              }`}
            >
              <div
                className={`mt-0.5 shrink-0 ${
                  isError
                    ? 'text-rose-600 dark:text-rose-400'
                    : isSuccess
                      ? 'text-emerald-600 dark:text-emerald-400'
                      : 'text-indigo-600 dark:text-indigo-400'
                }`}
              >
                {isError ? (
                  <CloseIcon className="w-4 h-4" />
                ) : (
                  <CheckCircleIcon className="w-4 h-4" />
                )}
              </div>
              <p className="text-xs sm:text-sm font-medium text-slate-800 dark:text-slate-100 flex-1 leading-snug">
                {item.message}
              </p>
              <button
                type="button"
                aria-label="Dismiss notification"
                onClick={() => dismissToast(item.id)}
                className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 transition-colors cursor-pointer"
              >
                <CloseIcon className="w-4 h-4" />
              </button>
            </div>
          );
        })}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast() {
  const ctx = useContext(ToastContext);
  if (!ctx) {
    throw new Error('useToast must be used within a ToastProvider');
  }
  return ctx;
}
