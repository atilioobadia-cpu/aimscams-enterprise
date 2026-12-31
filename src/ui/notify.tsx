import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { AlertCircle, CheckCircle2, Info, TriangleAlert, X } from 'lucide-react';
import { NotifyDialog } from './NotifyDialog';
import './notify-toast.css';

export type NotifyType = 'confirm' | 'warning' | 'success' | 'error' | 'info';

export type NotifyOptions = {
  title: string;
  message: string;
  primaryLabel?: string;
  secondaryLabel?: string;
  destructive?: boolean;
  type?: NotifyType;
};

type NotifyRequest = NotifyOptions & { resolve: (value: boolean) => void };
type ToastType = Exclude<NotifyType, 'confirm'>;
type ToastRequest = Omit<NotifyOptions, 'type'> & { id: number; type: ToastType };

const NotifyContext = createContext<{ show: (options: NotifyOptions) => Promise<boolean> } | null>(null);

let globalShow: ((options: NotifyOptions) => Promise<boolean>) | null = null;
let globalToast: ((options: Omit<NotifyOptions, 'type'> & { type: ToastType }) => void) | null = null;
let nextToastId = 0;

export const notify = {
  confirm: (options: Omit<NotifyOptions, 'type'>) => (globalShow ? globalShow({ ...options, type: 'confirm' }) : Promise.resolve(false)),
  warning: (options: Omit<NotifyOptions, 'type'>) => globalToast?.({ ...options, type: 'warning' }),
  success: (options: Omit<NotifyOptions, 'type'>) => globalToast?.({ ...options, type: 'success' }),
  error: (options: Omit<NotifyOptions, 'type'>) => globalToast?.({ ...options, type: 'error' }),
  info: (options: Omit<NotifyOptions, 'type'>) => globalToast?.({ ...options, type: 'info' }),
  show: (options: NotifyOptions) => (globalShow ? globalShow(options) : Promise.resolve(false)),
};

function NotifyToast({ toast, onDismiss }: { toast: ToastRequest; onDismiss: (id: number) => void }) {
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const toastRef = useRef<HTMLDivElement>(null);
  const Icon = toast.type === 'success' ? CheckCircle2 : toast.type === 'error' ? AlertCircle : toast.type === 'warning' ? TriangleAlert : Info;

  const startTimer = useCallback(() => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => onDismiss(toast.id), 7000);
  }, [onDismiss, toast.id]);

  const stopTimer = useCallback(() => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = null;
  }, []);

  // Match Frappe's toast behavior: pause while the notice is hovered or focused.
  useEffect(() => {
    startTimer();
    const element = toastRef.current;
    if (!element) return stopTimer;
    element.addEventListener('mouseenter', stopTimer);
    element.addEventListener('mouseleave', startTimer);
    element.addEventListener('focusin', stopTimer);
    element.addEventListener('focusout', startTimer);
    return () => {
      element.removeEventListener('mouseenter', stopTimer);
      element.removeEventListener('mouseleave', startTimer);
      element.removeEventListener('focusin', stopTimer);
      element.removeEventListener('focusout', startTimer);
      stopTimer();
    };
  }, [startTimer, stopTimer]);

  return (
    <div
      ref={toastRef}
      className={`notify-toast notify-toast--${toast.type}`}
      role={toast.type === 'error' ? 'alert' : 'status'}
    >
      <Icon className="notify-toast__icon" size={16} strokeWidth={2} aria-hidden="true" />
      <div className="notify-toast__content">
        <div className="notify-toast__title">{toast.title}</div>
        <div className="notify-toast__message">{toast.message}</div>
      </div>
      <button type="button" className="notify-toast__close" aria-label="Dismiss notification" onClick={() => onDismiss(toast.id)}>
        <X size={16} aria-hidden="true" />
      </button>
    </div>
  );
}

export function useNotify() {
  const ctx = useContext(NotifyContext);
  if (!ctx) throw new Error('useNotify must be used within NotifyProvider');
  return ctx;
}

export function NotifyProvider({ children }: { children: ReactNode }) {
  const [queue, setQueue] = useState<NotifyRequest[]>([]);
  const [toasts, setToasts] = useState<ToastRequest[]>([]);
  const showRef = useRef<(options: NotifyOptions) => Promise<boolean>>(undefined);

  const show = useCallback((options: NotifyOptions) => {
    return new Promise<boolean>((resolve) => {
      setQueue((q) => [...q, { ...options, resolve }]);
    });
  }, []);

  showRef.current = show;
  globalShow = show;
  globalToast = (options) => {
    setToasts((items) => [...items, { ...options, id: ++nextToastId }]);
  };

  const dismissToast = useCallback((id: number) => {
    setToasts((items) => items.filter((item) => item.id !== id));
  }, []);

  const close = useCallback((result: boolean) => {
    setQueue((q) => {
      const [first, ...rest] = q;
      first?.resolve(result);
      return rest;
    });
  }, []);

  const current = queue[0];

  return (
    <NotifyContext.Provider value={{ show }}>
      {children}
      {current && (
        <NotifyDialog
          options={current}
          onClose={(result) => close(result)}
        />
      )}
      <section className="notify-toast-container" aria-label="Notifications">
        {toasts.map((toast) => <NotifyToast key={toast.id} toast={toast} onDismiss={dismissToast} />)}
      </section>
    </NotifyContext.Provider>
  );
}

declare global {
  interface Window {
    __notify?: typeof notify;
  }
}

if (typeof window !== 'undefined') window.__notify = notify;
