type AttemptRef = { current: { key: string; body: string } | null };
const unresolved = new Set<AttemptRef>();

export function retainSubmission(ref: AttemptRef) { unresolved.add(ref); }
export function releaseSubmission(ref: AttemptRef) { unresolved.delete(ref); }
export function hasUnresolvedSubmission() { return [...unresolved].some(ref => ref.current !== null); }
export function abandonUnresolvedSubmissions() {
  for (const ref of unresolved) ref.current = null;
  unresolved.clear();
}
