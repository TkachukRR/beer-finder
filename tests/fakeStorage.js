export function createStorage(items = {}) {
  const values = new Map(Object.entries(items));
  return {
    getItem: (key) => values.get(key) ?? null,
    setItem: (key, value) => values.set(key, String(value)),
  };
}

export const brokenStorage = {
  getItem() {
    throw new Error('Access denied');
  },
  setItem() {
    throw new Error('Quota exceeded');
  },
};
