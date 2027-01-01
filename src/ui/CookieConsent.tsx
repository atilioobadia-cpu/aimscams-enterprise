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
        padding: '12px 16px',
        background: 'var(--surface, #ffffff)',
        borderTop: '1px solid var(--border, #e5e7eb)',
        boxShadow: '0 -2px 8px rgba(0,0,0,0.1)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: '12px',
        flexWrap: 'wrap',
        zIndex: 9999,
        fontSize: '13px',
      }}
    >
      <span style={{ flex: 1, minWidth: 200 }}>
        This site uses essential cookies for authentication and session management.
        No tracking or advertising cookies are used.
      </span>
      <div style={{ display: 'flex', gap: '8px' }}>
        <button type="button" onClick={decline} style={{ padding: '6px 12px', border: '1px solid var(--border, #e5e7eb)', background: 'transparent', cursor: 'pointer', borderRadius: '4px' }}>
          Decline
        </button>
        <button type="button" onClick={accept} style={{ padding: '6px 12px', border: 'none', background: 'var(--primary, #2563eb)', color: '#fff', cursor: 'pointer', borderRadius: '4px' }}>
          Accept
        </button>
      </div>
    </div>
  );
}