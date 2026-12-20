export function preference<T extends object>(key: string, defaults: T): T {
  try {
    const stored = JSON.parse(localStorage.getItem(key) ?? "null");
    if (Array.isArray(defaults))
      return Array.isArray(stored) && stored.every((v) => typeof v === "string")
        ? (stored as T)
        : defaults;
    const merged = { ...defaults };
    for (const k in defaults)
      if (
        typeof stored?.[k] === typeof defaults[k] &&
        (typeof stored[k] !== "number" || Number.isFinite(stored[k]))
      )
        merged[k] = stored[k];
    return merged;
  } catch {
    return defaults;
  }
}
