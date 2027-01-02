import { useEffect, useState } from 'react';

const COOKIE_CONSENT_KEY = 'aimscams-cookie-consent';

export function CookieConsent() {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const consent = localStorage.getItem(COOKIE_CONSENT_KEY);
    if (!consent) {
      setVisible(true);
    }
  }, []);

  const accept = () => {
    localStorage.setItem(COOKIE_CONSENT_KEY, 'accepted');
    setVisible(false);
  };

  const decline = () => {
    localStorage.setItem(COOKIE_CONSENT_KEY, 'declined');
    setVisible(false);
  };

  if (!visible) return null;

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