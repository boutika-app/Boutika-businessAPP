/**
 * Defines the maximum period for which a device may continue after its last
 * successful online license validation. The actual license expiry always wins.
 */
export function offlineLeaseDeadline(
  validatedAt: Date,
  licenseExpiresAt: Date | null,
  configuredGraceHours: number,
): Date {
  const hours = Number.isFinite(configuredGraceHours)
    ? Math.max(1, Math.min(168, configuredGraceHours))
    : 72;
  const graceDeadline = new Date(validatedAt.getTime() + hours * 60 * 60 * 1000);
  return licenseExpiresAt && licenseExpiresAt < graceDeadline ? licenseExpiresAt : graceDeadline;
}

export function isOfflineLeaseValid(offlineUntil: string, now = new Date()): boolean {
  const deadline = Date.parse(offlineUntil);
  return Number.isFinite(deadline) && deadline > now.getTime();
}
