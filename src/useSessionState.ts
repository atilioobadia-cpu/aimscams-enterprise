import { useEffect, useState } from 'react';

export type SessionState = 'Active' | 'Locked' | 'ReauthenticationRequired';

const LOCK_AFTER_MS = 3 * 60 * 1000;
const REAUTH_AFTER_MS = 10 * 60 * 1000;

export function useSessionState() {
  const [state, setState] = useState<SessionState>('Active');
  const [lastActivity, setLastActivity] = useState<number>(() => Date.now());

  useEffect(() => {
    function markActivity() {
      setLastActivity(Date.now());
      setState('Active');
    }
    const events = ['mousemove', 'keydown', 'click', 'scroll', 'touchstart'];
    events.forEach((event) => {
      window.addEventListener(event, markActivity, { passive: true });
    });

    const timer = window.setInterval(() => {
      const idle = Date.now() - lastActivity;
      if (idle >= REAUTH_AFTER_MS) {
        setState('ReauthenticationRequired');
      } else if (idle >= LOCK_AFTER_MS) {
        setState('Locked');
      }
    }, 1000);

    return () => {
      events.forEach((event) => {
        window.removeEventListener(event, markActivity);
      });
      window.clearInterval(timer);
    };
  }, [lastActivity]);

  return { state, resetActivity: () => setLastActivity(Date.now()) };
}
