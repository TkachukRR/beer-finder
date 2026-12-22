const ENTITIES = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };

class Markup {
  #text;

  constructor(text) {
    this.#text = text;
  }

  toString() {
    return this.#text;
  }
}

const toMarkup = (value) => {
  if (value instanceof Markup) return value;
  if (Array.isArray(value)) return value.map(toMarkup).join('');
  if (value === null || value === undefined || value === false) return '';
  return String(value).replace(/[&<>"']/g, (char) => ENTITIES[char]);
};

// Template tag that escapes every value, except the markup made by the tag
// itself. Texts from the API and from the visitor cannot become HTML.
export const html = (strings, ...values) =>
  new Markup(String.raw({ raw: strings }, ...values.map(toMarkup)));
