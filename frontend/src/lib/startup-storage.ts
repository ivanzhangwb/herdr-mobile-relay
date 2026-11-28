// Keep startup usable in browsers that deny storage access. A session with
// working storage continues to surface read and write failures as before.
function availableStorage(): Storage | null {
  try {
    const storage = localStorage;
    storage.getItem('');
    return storage;
  } catch {
    return null;
  }
}

export const startupStorage = availableStorage();

function storageUnavailable(): never {
  throw new DOMException('Local storage is unavailable.', 'SecurityError');
}

export const localStorageAccess: Pick<Storage, 'getItem' | 'setItem' | 'removeItem'> = startupStorage ?? {
  getItem: () => null,
  setItem: storageUnavailable,
  removeItem: storageUnavailable,
};
