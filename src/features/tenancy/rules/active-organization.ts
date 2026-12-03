/**
 * Which organization a signed-in user is working in. The remembered choice (a cookie) is only a
 * preference: it counts only if the user is still a member, and is re-checked on every request.
 */
export function chooseOrganization<T extends { id: string }>(
  memberOf: readonly T[],
  preferredId: string | undefined,
): T | null {
  if (preferredId) {
    const preferred = memberOf.find((org) => org.id === preferredId);
    if (preferred) return preferred;
  }
  return memberOf.length === 1 ? memberOf[0] : null;
}
