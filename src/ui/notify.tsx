import { createContext, useCallback, useContext, useRef, useState, type ReactNode } from 'react';
import { NotifyDialog } from './NotifyDialog';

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

const NotifyContext = createContext<{ show: (options: NotifyOptions) => Promise<boolean> } | null>(null);

let globalShow: ((options: NotifyOptions) => Promise<boolean>) | null = null;

export const notify = {
  confirm: (options: Omit<NotifyOptions, 'type'>) => (globalShow ? globalShow({ ...options, type: 'confirm' }) : Promise.resolve(false)),
  warning: (options: Omit<NotifyOptions, 'type'>) => (globalShow ? globalShow({ ...options, type: 'warning' }) : Promise.resolve(false)),
  success: (options: Omit<NotifyOptions, 'type'>) => (globalShow ? globalShow({ ...options, type: 'success' }) : Promise.resolve(false)),
  error: (options: Omit<NotifyOptions, 'type'>) => (globalShow ? globalShow({ ...options, type: 'error' }) : Promise.resolve(false)),
  info: (options: Omit<NotifyOptions, 'type'>) => (globalShow ? globalShow({ ...options, type: 'info' }) : Promise.resolve(false)),
  show: (options: NotifyOptions) => (globalShow ? globalShow(options) : Promise.resolve(false)),
};

export function useNotify() {
  const ctx = useContext(NotifyContext);
  if (!ctx) throw new Error('useNotify must be used within NotifyProvider');
  return ctx;
}

export function NotifyProvider({ children }: { children: ReactNode }) {
  const [queue, setQueue] = useState<NotifyRequest[]>([]);
  const showRef = useRef<(options: NotifyOptions) => Promise<boolean>>(undefined);

  const show = useCallback((options: NotifyOptions) => {
    return new Promise<boolean>((resolve) => {
      setQueue((q) => [...q, { ...options, resolve }]);
    });
  }, []);

  showRef.current = show;
  globalShow = show;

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
    </NotifyContext.Provider>
  );
}

declare global {
  interface Window {
    __notify?: typeof notify;
  }
}

if (typeof window !== 'undefined') window.__notify = notify;
