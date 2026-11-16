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
    events.forEach((e) => window.addEventListener(e, markActivity, { passive: true }));

    const timer = window.setInterval(() => {
      const idle = Date.now() - lastActivity;
      if (idle >= REAUTH_AFTER_MS) {
        setState('ReauthenticationRequired');
      } else if (idle >= LOCK_AFTER_MS) {
        setState('Locked');
      } else {
        setState('Active');
      }
    }, 1000);

    return () => {
      events.forEach((e) => window.removeEventListener(e, markActivity));
      window.clearInterval(timer);
    };
  }, [lastActivity]);

  return { state, resetActivity: () => setLastActivity(Date.now()) };
}
