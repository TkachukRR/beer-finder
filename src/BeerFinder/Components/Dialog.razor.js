// Blazor cannot call methods of an element by itself.
export const open = (dialog) => dialog.showModal();
export const close = (dialog) => dialog.close();
