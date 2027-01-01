/**
 * Transient transport/authentication responses must not poison the local outbox.
 * Keep the operation pending so it can be retried after the session or network
 * is restored. Business validation and conflict responses are handled separately.
 */
export function shouldPauseOfflineSync(status: number): boolean {
  return [401, 403, 408, 425, 429].includes(status) || status >= 500;
}
