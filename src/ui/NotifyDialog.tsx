import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { X, AlertTriangle, AlertCircle, CheckCircle2, HelpCircle } from 'lucide-react';
import './notify.css';

export type NotifyType = 'confirm' | 'warning' | 'success' | 'error' | 'info';

export type NotifyDialogProps = {
  options: {
    title: string;
    message: string;
    primaryLabel?: string;
    secondaryLabel?: string;
    destructive?: boolean;
    type?: NotifyType;
  };
  onClose: (result: boolean) => void;
};

const TYPE_COLORS: Record<NotifyType, string> = {
  confirm: 'var(--color-primary-dark, #006da3)',
  warning: 'var(--color-warning, #a85c00)',
  success: 'var(--color-success, #2e7d32)',
  error: 'var(--color-danger, #b42318)',
  info: 'var(--color-blue, #087bb5)',
};

export function NotifyDialog({ options, onClose }: NotifyDialogProps) {
  const { title, message, type = 'confirm', destructive = false, primaryLabel, secondaryLabel } = options;
  const color = destructive ? 'var(--color-danger, #b42318)' : TYPE_COLORS[type];
  const primaryBtnColor = destructive ? 'var(--color-danger, #b42318)' : 'var(--color-primary-dark, #006da3)';
  const dialogRef = useRef<HTMLDialogElement>(null);
  const primaryRef = useRef<HTMLButtonElement>(null);
  const secondaryRef = useRef<HTMLButtonElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const [loading, setLoading] = useState(false);

  const isDestructive = destructive;
  const hideSecondary = type === 'success' || (type === 'warning' && !secondaryLabel);

  const defaultPrimary = type === 'error' ? 'Try again' : type === 'success' ? 'OK' : 'Yes';
  const defaultSecondary = 'No';
  const pLabel = primaryLabel ?? defaultPrimary;
  const sLabel = secondaryLabel ?? defaultSecondary;

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (!dialog.open) dialog.showModal();
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    if (isDestructive) secondaryRef.current?.focus();
    else primaryRef.current?.focus();

    return () => {
      document.body.style.overflow = prev;
    };
  }, [isDestructive]);

  function handlePrimary() {
    if (loading) return;
    setLoading(true);
    onClose(true);
  }

  const Icon = type === 'success' ? CheckCircle2 : type === 'error' ? AlertCircle : type === 'warning' ? AlertTriangle : HelpCircle;

  return createPortal(
    <dialog
      ref={dialogRef}
      className="notify-dialog"
      aria-labelledby="notify-title"
      aria-describedby="notify-desc"
      onCancel={(event) => {
        event.preventDefault();
        onClose(false);
      }}
    >
      <div className="notify-card-inner">
        <div className="notify-bar" style={{ background: color }} />
        <button type="button" ref={closeRef} className="notify-close" aria-label="Close" onClick={() => onClose(false)}><X size={16} /></button>
        <div className="notify-icon" style={{ color }}>
          <Icon size={40} strokeWidth={1.5} />
        </div>
        <h2 id="notify-title" className="notify-title">{title}</h2>
        <p id="notify-desc" className="notify-desc">{message}</p>
        <button
          ref={primaryRef}
          type="button"
          className="notify-primary"
          style={{ background: primaryBtnColor }}
          disabled={loading}
          onClick={handlePrimary}
        >
          {loading ? '…' : pLabel}
        </button>
        {!hideSecondary && (
          <button ref={secondaryRef} type="button" className="notify-secondary" onClick={() => onClose(false)}>
            {sLabel}
          </button>
        )}
      </div>
    </dialog>,
    document.body
  );
}
