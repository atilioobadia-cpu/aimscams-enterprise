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
          <span>Mafanikio</span>
        </header>
        <div className="operation-progress-content">
          <h2 id="operation-progress-title">{label}</h2>
          <p id="operation-progress-status" role="status" aria-live="polite">Please wait</p>
          <div className="operation-progress-track">
            <div
              className="ui-loading-bar operation-progress-loading-bar"
              role="progressbar"
              aria-label={label.replace('…', '')}
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuetext="In progress"
            />
          </div>
        </div>
      </section>
    </dialog>,
    document.body,
  );
}
