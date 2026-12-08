type ModalHeaderProps = {
  title: string;
  onClose?: () => void;
  className?: string;
};

export function ModalHeader({ title, onClose, className }: ModalHeaderProps) {
  return (
    <div className={`client-preview-header ${className ?? ''}`.trim()}>
      <h2 title={title.length > 40 ? title : undefined}>{title}</h2>
      <button type="button" className="client-preview-close" onClick={onClose} aria-label="Close" title="Close">&times;</button>
    </div>
  );
}
