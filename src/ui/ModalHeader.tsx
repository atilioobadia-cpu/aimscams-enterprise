import type { ReactNode } from 'react';

type ModalHeaderProps = {
  title: string;
  onClose?: () => void;
  className?: string;
  actions?: ReactNode;
};

export function ModalHeader({ title, onClose, className, actions }: ModalHeaderProps) {
  const long = title.length > 40;
  return (
    <div className={`client-preview-header ${className ?? ''}`.trim()}>
      <h2 title={long ? title : undefined}>{title}</h2>
      {actions}
      <div className="client-preview-header-logo" aria-hidden="true" />
      {onClose && (
        <button type="button" className="client-preview-close" onClick={onClose} aria-label="Close" title="Close">
          &times;
        </button>
      )}
    </div>
  );
}
