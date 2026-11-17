import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';

export type ToastTone = 'info' | 'success' | 'error';

export type ToastMessage = {
  id: number;
  text: string;
  tone: ToastTone;
};

type ToastValue = {
  show: (text: string, tone?: ToastTone) => void;
};

const ToastContext = createContext<ToastValue | null>(null);
const DISMISS_AFTER_MS = 6000;

export function ToastProvider({ children }: { children: ReactNode }) {
  const [messages, setMessages] = useState<ToastMessage[]>([]);
  const nextId = useRef(1);
  const timers = useRef(new Map<number, number>());

  const dismiss = useCallback((id: number) => {
    setMessages((current) => current.filter((message) => message.id !== id));
    const timer = timers.current.get(id);
    if (timer !== undefined) {
      window.clearTimeout(timer);
      timers.current.delete(id);
    }
  }, []);

  const show = useCallback((text: string, tone: ToastTone = 'info') => {
    const id = nextId.current;
    nextId.current += 1;
    setMessages((current) => [...current, { id, text, tone }]);
    const timer = window.setTimeout(() => dismiss(id), DISMISS_AFTER_MS);
    timers.current.set(id, timer);
  }, [dismiss]);

  useEffect(() => {
    const pending = timers.current;
    return () => {
      for (const timer of pending.values()) window.clearTimeout(timer);
      pending.clear();
    };
  }, []);

  const value = useMemo<ToastValue>(() => ({ show }), [show]);

  return (
    <ToastContext.Provider value={value}>
      {children}
      <div className="ui-toast-region" aria-live="polite" aria-atomic="false">
        {messages.map((message) => (
          <div key={message.id} className={`ui-toast ui-toast--${message.tone}`} role={message.tone === 'error' ? 'alert' : 'status'}>
            <span>{message.text}</span>
            <button type="button" aria-label="Dismiss notification" onClick={() => dismiss(message.id)}>×</button>
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast(): ToastValue {
  const value = useContext(ToastContext);
  if (!value) throw new Error('useToast must be used inside ToastProvider.');
  return value;
}
