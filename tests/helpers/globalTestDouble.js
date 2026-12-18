function restoreGlobalProperty(name, originalDescriptor) {
  if (originalDescriptor === undefined) {
    delete globalThis[name];
    return;
  }
  Object.defineProperty(globalThis, name, originalDescriptor);
}

export function withGlobalTestDouble(name, value, assertionBlock) {
  const originalDescriptor = Object.getOwnPropertyDescriptor(globalThis, name);
  Object.defineProperty(globalThis, name, {
    value,
    writable: true,
    enumerable: true,
    configurable: true,
  });
  const restore = () => restoreGlobalProperty(name, originalDescriptor);

  try {
    const result = assertionBlock(value);
    if (result && typeof result.then === 'function') {
      return result.then(
        resolvedValue => {
          restore();
          return resolvedValue;
        },
        error => {
          restore();
          throw error;
        }
      );
    }

    restore();
    return result;
  } catch (error) {
    restore();
    throw error;
  }
}
