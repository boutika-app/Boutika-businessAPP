import { describe, expect, it } from "vitest";
import { isOfflineLeaseValid, offlineLeaseDeadline } from "./offline-lease";

describe("offline license lease", () => {
  const now = new Date("2027-01-01T12:00:00.000Z");
  it("allows the configured offline grace period after online validation", () => {
    expect(offlineLeaseDeadline(now, null, 72).toISOString()).toBe("2027-01-04T12:00:00.000Z");
  });
  it("never extends beyond the actual license expiry", () => {
    const expiry = new Date("2027-01-02T00:00:00.000Z");
    expect(offlineLeaseDeadline(now, expiry, 72)).toBe(expiry);
  });
  it("bounds a misconfigured grace period to seven days", () => {
    expect(offlineLeaseDeadline(now, null, 999).toISOString()).toBe("2027-01-08T12:00:00.000Z");
  });
  it("rejects invalid and expired leases", () => {
    expect(isOfflineLeaseValid("not-a-date", now)).toBe(false);
    expect(isOfflineLeaseValid("2027-01-01T11:59:59.000Z", now)).toBe(false);
    expect(isOfflineLeaseValid("2027-01-01T12:00:01.000Z", now)).toBe(true);
  });
});
