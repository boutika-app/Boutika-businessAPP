import { describe, expect, it } from "vitest";
import { shouldPauseOfflineSync } from "./sync-policy";

describe("offline synchronization retry policy", () => {
  it.each([401, 403, 408, 425, 429, 500, 502, 503])(
    "preserves queued operations for transient HTTP %i responses",
    status => expect(shouldPauseOfflineSync(status)).toBe(true),
  );

  it.each([400, 404, 409, 422])(
    "treats HTTP %i as a business validation or conflict response",
    status => expect(shouldPauseOfflineSync(status)).toBe(false),
  );
});
