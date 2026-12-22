import { html } from './html.js';

// Opens a modal dialog and returns it with a way to set its content. The
// browser keeps the focus inside, closes it on Escape and gives the focus back.
export function openDialog(title) {
  const dialog = document.createElement('dialog');
  dialog.className = 'dialog';
  dialog.setAttribute('aria-labelledby', 'dialog-title');
  dialog.innerHTML = html`<div class="dialog__panel">
    <h2 class="dialog__title" id="dialog-title">${title}</h2>
    <button class="dialog__close" type="button" aria-label="Close" data-close></button>
    <div data-content><p>Pouring…</p></div>
  </div>`;

  dialog.addEventListener('click', (event) => {
    // The panel covers the whole dialog, so a click on the dialog is outside.
    if (event.target === dialog || event.target.closest('[data-close]')) dialog.close();
  });
  dialog.addEventListener('close', () => dialog.remove());

  document.body.append(dialog);
  dialog.showModal();

  return {
    element: dialog,
    setContent(content) {
      dialog.querySelector('[data-content]').innerHTML = content;
    },
  };
}
