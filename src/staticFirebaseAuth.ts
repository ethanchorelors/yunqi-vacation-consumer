export function onAuthStateChanged(
  _auth: unknown,
  _callback: (user: unknown) => void
): () => void {
  return () => undefined;
}
