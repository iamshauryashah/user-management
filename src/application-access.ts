/** Common login capability for applications reached through a private service binding.
 * Only user-management validates login sessions. Applications receive the stable user ID,
 * never passwords, session cookies, or bearer credentials. The receiving entrypoint must
 * not be exposed through its public HTTP handler.
 */
export type PlatformSession = { user: { id: string; avatarName?: string | null } } | null;
export async function applicationIdentity(getSession: () => Promise<PlatformSession>): Promise<Headers | null> {
  const session=await getSession();
  if(!session?.user?.id)return null;
  const headers=new Headers();
  headers.set('X-Shaurya-User-Id',session.user.id);
  // Encode profile text for transport as an HTTP header; it is not a credential.
  headers.set('X-Shaurya-Avatar',encodeURIComponent(session.user.avatarName||''));
  return headers;
}
