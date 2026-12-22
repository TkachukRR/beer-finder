// A dialog on top of the page. The browser keeps the focus inside, closes it
// on Escape and returns the focus afterwards.
export class Modal {
  #dialog;

  constructor(label) {
    this.#dialog = document.createElement('dialog');
    this.#dialog.className = 'backdrop';
    this.#dialog.setAttribute('aria-label', label);
    this.#dialog.innerHTML = `
      <div class="modal">
        <button type="button" class="modal__close" aria-label="Close"></button>
        <div class="modal__content">Loading…</div>
      </div>`;

    this.#dialog.addEventListener('click', (event) => {
      const isOutside = event.target === this.#dialog;
      if (isOutside || event.target.closest('.modal__close')) this.close();
    });
    this.#dialog.addEventListener('close', () => {
      document.body.style.overflow = '';
      this.#dialog.remove();
    });
  }

  show() {
    document.querySelector('#beerFinder').append(this.#dialog);
    document.body.style.overflow = 'hidden';
    this.#dialog.showModal();
  }

  close() {
    this.#dialog.close();
  }

  setContent(content) {
    const element = this.#dialog.querySelector('.modal__content');
    element.innerHTML = content;
    return element;
  }
}
