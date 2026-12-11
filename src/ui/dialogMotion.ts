export const DIALOG_MOTION_MS = 220;

export function closeDialogWithMotion(dialog: HTMLDialogElement | null, onClose: () => void) {
  if (!dialog?.open) {
    onClose();
    return;
  }
  if (dialog.dataset.motionClosing === 'true') return;

  dialog.dataset.motionClosing = 'true';
  dialog.classList.add('is-closing');
  window.setTimeout(() => {
    if (dialog.open) dialog.close();
    delete dialog.dataset.motionClosing;
    dialog.classList.remove('is-closing');
    onClose();
  }, window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 1 : DIALOG_MOTION_MS);
}
