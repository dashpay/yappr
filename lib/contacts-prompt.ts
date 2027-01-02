import { readScoped, writeScoped } from '@/lib/storage-scope'

/**
 * Whether this browser already offered an identity its Dash Pay contacts after
 * a sign-in. It survives sign-out, so the offer is made once; Settings still
 * opens the same list on request.
 */
const promptKey = (identityId: string) => `yappr_contacts_prompted:${identityId}`

export function hasSeenContactsPrompt(identityId: string): boolean {
  return readScoped(promptKey(identityId)) === '1'
}

/** False when storage is blocked: the offer would then come back on every visit. */
export function rememberContactsPrompt(identityId: string): boolean {
  return writeScoped(promptKey(identityId), '1')
}
