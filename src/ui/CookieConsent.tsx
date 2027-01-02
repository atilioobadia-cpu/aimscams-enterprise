import { useEffect, useState } from 'react';
import { apiSend } from '../api/client';
import { useAuth } from '../session/AuthProvider';

const COOKIE_CONSENT_KEY = 'aimscams-cookie-consent';
const COOKIE_CONSENT_SYNCED_KEY = 'aimscams-cookie-consent-synced';

function recordServerCookieConsent() {
  void apiSend('POST', '/api/consent/grant', {
    consentType: 'cookies-essential',
    version: '1.0',
  })
    .then(() => {
      try {
        window.sessionStorage.setItem(COOKIE_CONSENT_SYNCED_KEY, '1');
      } catch {
        // Ignore session storage quota/privacy restrictions.
      }
    })
    .catch(() => {
      // Non-blocking: local banner preference remains saved.
    });
}

export function CookieConsent({ showBanner = false }: { showBanner?: boolean } = {}) {
  const { status } = useAuth();
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    if (!showBanner) {
      setVisible(false);
      return;
    }
    try {
      const consent = localStorage.getItem(COOKIE_CONSENT_KEY);
      if (!consent) {
        setVisible(true);
      }
    } catch {
      // Ignore storage access restrictions.
    }
  }, [showBanner]);

  useEffect(() => {
    if (status !== 'authenticated') return;
    let consent: string | null = null;
    try {
      consent = localStorage.getItem(COOKIE_CONSENT_KEY);
      if (window.sessionStorage.getItem(COOKIE_CONSENT_SYNCED_KEY) === '1') return;
    } catch {
      return;
    }
    if (showBanner ? consent !== 'accepted' : consent === 'declined') return;
    recordServerCookieConsent();
  }, [showBanner, status]);

  const accept = () => {
    localStorage.setItem(COOKIE_CONSENT_KEY, 'accepted');
    setVisible(false);
    if (status === 'authenticated') {
      recordServerCookieConsent();
    }
  };

  const decline = () => {
    localStorage.setItem(COOKIE_CONSENT_KEY, 'declined');
    setVisible(false);
  };

  if (!showBanner || !visible) return null;

  return (
    <div
      role="dialog"
      aria-label="Cookie consent"
      aria-live="polite"
      style={{
        position: 'fixed',
        bottom: 0,
        left: 0,
        right: 0,
        padding: '12px 20px',
        background: '#ffffff',
        color: '#1e293b',
        borderTop: '1px solid #e2e8f0',
        boxShadow: '0 -4px 16px rgba(15, 23, 42, 0.08)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: '12px',
        flexWrap: 'wrap',
        zIndex: 9999,
        fontSize: '13.5px',
      }}
    >
      <span style={{ flex: 1, minWidth: 200 }}>
        This site uses essential cookies for authentication and session management.
        No tracking or advertising cookies are used.
      </span>
      <div style={{ display: 'flex', gap: '8px' }}>
        <button
          type="button"
          onClick={decline}
          style={{
            height: '34px',
            padding: '0 14px',
            border: '1px solid #cbd5e1',
            background: '#ffffff',
            color: '#334155',
            cursor: 'pointer',
            borderRadius: '8px',
            fontSize: '13px',
            fontWeight: 500,
          }}
        >
          Decline
        </button>
        <button
          type="button"
          onClick={accept}
          style={{
            height: '34px',
            padding: '0 16px',
            border: 'none',
            background: '#087bb5',
            color: '#ffffff',
            cursor: 'pointer',
            borderRadius: '8px',
            fontSize: '13px',
            fontWeight: 600,
          }}
        >
          Accept
        </button>
      </div>
    </div>
  );
}