import { describe, expect, it } from "vitest";
import { createCreatorSessionToken, verifyCreatorSessionToken } from "./creator-session";

describe("creator session tokens", () => {
  const email = "first.last@example.com";
  const passwordHash = "scrypt-salt:derived-hash";
  const now = 1_800_000_000_000;

  it("round-trips email addresses containing dots", () => {
    const token = createCreatorSessionToken(email, passwordHash, now + 60_000);
    expect(verifyCreatorSessionToken(token, email, passwordHash, now)).toBe(true);
  });

  it("invalidates sessions when the session version changes", () => {
    const token = createCreatorSessionToken(email, passwordHash, now + 60_000, "version-two");
    expect(verifyCreatorSessionToken(token, email, passwordHash, now, "version-one")).toBe(false);
    expect(verifyCreatorSessionToken(token, email, passwordHash, now, "version-two")).toBe(true);
  });

  it("rejects expired sessions", () => {
    const token = createCreatorSessionToken(email, passwordHash, now);
    expect(verifyCreatorSessionToken(token, email, passwordHash, now)).toBe(false);
  });

  it("rejects a modified signature and a different account", () => {
    const token = createCreatorSessionToken(email, passwordHash, now + 60_000);
    const parts = token.split(".");
    parts[2] = parts[2].slice(0, -1) + (parts[2].endsWith("a") ? "b" : "a");
    expect(verifyCreatorSessionToken(parts.join("."), email, passwordHash, now)).toBe(false);
    expect(verifyCreatorSessionToken(token, "other@example.com", passwordHash, now)).toBe(false);
  });
});
