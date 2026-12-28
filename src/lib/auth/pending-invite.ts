// Someone who signs up from an invitation gets a personal account first, as its owner, until they
// press Accept. The token is kept on their login so that every way in (password, reset link,
// email link) leads back to the invitation instead of that empty account.
const TOKEN = /^[A-Za-z0-9_-]{16,128}$/;

export function pendingInvitePath(
  metadata: Record<string, unknown> | null | undefined,
  accountRole: string | null | undefined,
): string | null {
  const token = metadata?.invite_token;
  if (accountRole !== 'owner' || typeof token !== 'string' || !TOKEN.test(token)) return null;
  return `/join/${token}`;
}
