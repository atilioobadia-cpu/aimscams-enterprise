import { useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { startOperationProgress, useOperationProgress } from './operationProgress';
import './operation-progress.css';

export function OperationProgressFallback() {
  useEffect(() => startOperationProgress('Loading…', 0), []);
  return null;
}

export function OperationProgressLayer() {
  const { active, label } = useOperationProgress();
  const dialogRef = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog || !active || dialog.open) return;

    const previousOverflow = document.body.style.overflow;
    dialog.showModal();
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = previousOverflow;
    };
  }, [active]);

  if (!active) return null;

  return createPortal(
    <dialog
      ref={dialogRef}
      className="operation-progress-dialog"
      aria-labelledby="operation-progress-title"
      aria-describedby="operation-progress-status"
      aria-busy="true"
      onCancel={(event) => event.preventDefault()}
    >
      <section className="operation-progress-window">
        <header className="operation-progress-titlebar">
          <span id="operation-progress-title">Mafanikio</span>
        </header>
        <div id="operation-progress-status" className="operation-progress-content" role="status" aria-live="polite">
          <span className="ui-spinner ui-spinner--large" aria-hidden="true" />
          <span className="visually-hidden">{label.replace('…', '')}</span>
        </div>
      </section>
    </dialog>,
    document.body,
  );
}
