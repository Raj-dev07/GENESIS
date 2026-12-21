// Immutable compressed buffers can share a content ID across snapshots.
const identifiers = new WeakMap<Uint8Array, string>();
export async function pageId(bytes: Uint8Array) {
  let id = identifiers.get(bytes);
  if (!id) {
    const digest = await crypto.subtle.digest("SHA-256", bytes.slice());
    id = Array.from(new Uint8Array(digest), (b) =>
      b.toString(16).padStart(2, "0"),
    ).join("");
    identifiers.set(bytes, id);
  }
  return id;
}
