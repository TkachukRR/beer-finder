// localStorage can be full, switched off or hold something unexpected.
// The app works without it, only the memory between visits is lost. Reading the
// global can throw too, so it stays inside the try blocks.

export function loadList(key, storage) {
  try {
    const value = JSON.parse((storage ?? localStorage).getItem(key));
    return Array.isArray(value) ? value : [];
  } catch (error) {
    console.warn(`Could not read "${key}".`, error);
    return [];
  }
}

export function saveList(key, list, storage) {
  try {
    (storage ?? localStorage).setItem(key, JSON.stringify(list));
  } catch (error) {
    console.warn(`Could not save "${key}".`, error);
  }
}
