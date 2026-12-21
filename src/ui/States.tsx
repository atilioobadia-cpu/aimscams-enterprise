import { AlertCircle, Inbox, ShieldX } from 'lucide-react';

type StateAction = { label: string; onClick: () => void };

export function LoadingState({ label = 'Loading...' }: { label?: string }) {
  return (
    <div className="ui-state ui-state--loading" role="status" aria-live="polite" aria-busy="true">
      <span className="ui-spinner ui-spinner--large" aria-hidden="true" />
      <span className="ui-state-label">{label}</span>
    </div>
  );
}

export function EmptyState({ title, description, action }: { title: string; description?: string; action?: StateAction }) {
  return (
    <div className="ui-state ui-state--empty" role="status" aria-live="polite">
      <span className="ui-state-icon" aria-hidden="true"><Inbox size={20} /></span>
      <strong>{title}</strong>
      {description && <p>{description}</p>}
      {action && <button type="button" className="button-secondary ui-state-action" onClick={action.onClick}>{action.label}</button>}
    </div>
  );
}

export function ErrorState({ title = 'Something went wrong', message, onRetry, retryLabel = 'Try again' }: {
  title?: string;
  message: string;
  onRetry?: () => void;
  retryLabel?: string;
}) {
  return (
    <div className="ui-state ui-state--error" role="alert" aria-live="assertive">
      <span className="ui-state-icon is-error" aria-hidden="true"><AlertCircle size={20} /></span>
      <strong>{title}</strong>
      <p>{message}</p>
      {onRetry && <button type="button" className="button-secondary ui-state-action" onClick={onRetry}>{retryLabel}</button>}
    </div>
  );
}

export function ForbiddenState({ message = 'You do not have access to this page.', title = 'Access denied' }: { message?: string; title?: string }) {
  return (
    <div className="ui-state ui-state--forbidden" role="alert" aria-live="assertive">
      <span className="ui-state-icon is-error" aria-hidden="true"><ShieldX size={20} /></span>
      <strong>{title}</strong>
      <p>{message}</p>
    </div>
  );
}
