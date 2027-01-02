import { useEffect, useRef } from 'react';

const INACTIVITY_TIMEOUT_MS = 24 * 60 * 60 * 1000;
const ACTIVITY_THROTTLE_MS = 15_000;
const ACTIVITY_EVENTS = ['mousemove', 'keydown', 'click', 'scroll', 'touchstart'] as const;

export function useSessionState(onIdleTimeout: () => void) {
  const callbackRef = useRef(onIdleTimeout);

  useEffect(() => {
    callbackRef.current = onIdleTimeout;
  }, [onIdleTimeout]);

  useEffect(() => {
    let timeout: number | undefined;
    let lastArmedAt = 0;

    function armInactivityTimer() {
      const now = Date.now();
      if (timeout !== undefined && now - lastArmedAt < ACTIVITY_THROTTLE_MS) {
        return;
      }
      lastArmedAt = now;
      if (timeout !== undefined) {
        window.clearTimeout(timeout);
      }
      timeout = window.setTimeout(() => {
        callbackRef.current();
      }, INACTIVITY_TIMEOUT_MS);
    }

    for (const event of ACTIVITY_EVENTS) {
      window.addEventListener(event, armInactivityTimer, { passive: true });
    }
    armInactivityTimer();

    return () => {
      for (const event of ACTIVITY_EVENTS) {
        window.removeEventListener(event, armInactivityTimer);
      }
      if (timeout !== undefined) {
        window.clearTimeout(timeout);
      }
    };
  }, []);
}
