import { describe, expect, it } from "vitest";
import { resolveLicenseSetupStage } from "./setup-stage";

describe("resolveLicenseSetupStage", () => {
  it("keeps an activated license in company setup until the profile is saved", () => {
    expect(resolveLicenseSetupStage({
      companySetupCompletedAt: null,
      setupCompletedAt: null,
      hasAdministrator: false,
    })).toBe("COMPANY_PENDING");
  });

  it("resumes at administrator creation after the company profile was saved", () => {
    expect(resolveLicenseSetupStage({
      companySetupCompletedAt: new Date("2026-12-26T10:00:00.000Z"),
      setupCompletedAt: null,
      hasAdministrator: false,
    })).toBe("ADMIN_PENDING");
  });

  it("marks the license complete only after administrator creation", () => {
    expect(resolveLicenseSetupStage({
      companySetupCompletedAt: new Date("2026-12-26T10:00:00.000Z"),
      setupCompletedAt: new Date("2026-12-26T10:05:00.000Z"),
      hasAdministrator: true,
    })).toBe("COMPLETE");
  });

  it("recognizes legacy organizations that already have an administrator", () => {
    expect(resolveLicenseSetupStage({
      companySetupCompletedAt: null,
      setupCompletedAt: null,
      hasAdministrator: true,
    })).toBe("COMPLETE");
  });
});
