import { ChevronLeft, ChevronRight } from 'lucide-react';
import { DialogShell } from './DialogShell';
import type { ReactNode } from 'react';

type WizardShellProps = {
  open: boolean;
  title: ReactNode;
  steps: readonly string[];
  currentStep: number;
  onStepChange?: (step: number) => void;
  onClose: () => void;
  children: ReactNode;
  footer?: ReactNode;
  className?: string;
};

export function WizardShell({ open, title, steps, currentStep, onStepChange, onClose, children, footer, className }: WizardShellProps) {
  return (
    <DialogShell open={open} title={title} onClose={onClose} variant="wizard" size="full" className={`ui-wizard-modal${className ? ` ${className}` : ''}`} footer={footer}>
      <div className="ui-wizard-shell">
        <nav className="ui-wizard-steps" aria-label="Wizard steps">
          {steps.map((step, index) => {
            const active = index === currentStep;
            const completed = index < currentStep;
            return (
              <button
                key={step}
                type="button"
                className={`ui-wizard-step${active ? ' is-active' : ''}${completed ? ' is-completed' : ''}`}
                onClick={() => onStepChange?.(index)}
                aria-current={active ? 'step' : undefined}
                disabled={!onStepChange || index > currentStep}
              >
                <span className="ui-wizard-step-index">{index + 1}</span>
                <span className="ui-wizard-step-label">{step}</span>
              </button>
            );
          })}
        </nav>
        <div className="ui-wizard-body">{children}</div>
      </div>
    </DialogShell>
  );
}

export function WizardFooter({ onBack, onNext, onSubmit, backLabel = 'Back', nextLabel = 'Next', submitLabel = 'Save', canBack = true, canNext = true, submitting = false }: {
  onBack?: () => void;
  onNext?: () => void;
  onSubmit?: () => void;
  backLabel?: string;
  nextLabel?: string;
  submitLabel?: string;
  canBack?: boolean;
  canNext?: boolean;
  submitting?: boolean;
}) {
  const isLast = !onNext;
  return (
    <div className="ui-wizard-footer">
      {onBack && <button type="button" className="button-secondary" onClick={onBack} disabled={!canBack || submitting}><ChevronLeft size={15} aria-hidden="true" />{backLabel}</button>}
      <div className="ui-wizard-footer-spacer" />
      {isLast ? (
        <button type="button" className="button-primary" onClick={onSubmit} disabled={!onSubmit || !canNext || submitting}>{submitting ? 'Saving...' : submitLabel}</button>
      ) : (
        <button type="button" className="button-primary" onClick={onNext} disabled={!canNext || submitting}>{nextLabel}<ChevronRight size={15} aria-hidden="true" /></button>
      )}
    </div>
  );
}

