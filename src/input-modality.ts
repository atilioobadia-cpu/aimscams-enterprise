export function trackPointerFieldFocus() {
  let pointerField: HTMLElement | null = null;

  function clearPointerField() {
    pointerField?.removeAttribute('data-pointer-focus');
    pointerField = null;
  }

  document.addEventListener('pointerdown', (event) => {
    clearPointerField();
    const target = event.target;
    const label = target instanceof Element ? target.closest('label') : null;
    const field = target instanceof HTMLInputElement || target instanceof HTMLSelectElement || target instanceof HTMLTextAreaElement
      ? target
      : label?.control;
    if (!(field instanceof HTMLInputElement || field instanceof HTMLSelectElement || field instanceof HTMLTextAreaElement)) return;
    if (field.classList.contains('otp-box')) return;
    if (field instanceof HTMLInputElement && ['checkbox', 'radio', 'button', 'submit', 'reset', 'file'].includes(field.type)) return;
    pointerField = field;
    field.setAttribute('data-pointer-focus', '');
  }, true);

  document.addEventListener('focusout', (event) => {
    if (event.target === pointerField) clearPointerField();
  }, true);
  document.addEventListener('keydown', clearPointerField, true);
  document.addEventListener('pointercancel', clearPointerField, true);
  document.addEventListener('pointerup', () => {
    if (document.activeElement !== pointerField) clearPointerField();
  }, true);
}
