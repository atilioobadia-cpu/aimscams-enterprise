export function LoadingState({ label = 'Loading…' }: { label?: string }) {
  return (
    <div className="ui-state" role="status" aria-live="polite">
      <span className="ui-spinner ui-spinner--large" aria-label={label.replace('…', '')} />
    </div>
  );
}

export function EmptyState({ title, description }: { title: string; description?: string }) {
  return (
    <div className="ui-state">
      <strong>{title}</strong>
      {description && <p>{description}</p>}
    </div>
  );
}

export function ErrorState({ title = 'Something went wrong', message, onRetry }: {
  title?: string;
  message: string;
  onRetry?: () => void;
}) {
  return (
    <div className="ui-state ui-state--error" role="alert">
      <strong>{title}</strong>
      <p>{message}</p>
      {onRetry && <button type="button" className="button-secondary" onClick={onRetry}>Try again</button>}
    </div>
  );
}

export function ForbiddenState({ message = 'You do not have access to this page.' }: { message?: string }) {
  return (
    <div className="ui-state ui-state--forbidden" role="alert">
      <strong>Access denied</strong>
      <p>{message}</p>
    </div>
  );
}
