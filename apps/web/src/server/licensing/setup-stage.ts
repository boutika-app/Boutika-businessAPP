export type LicenseSetupStage = "COMPANY_PENDING" | "ADMIN_PENDING" | "COMPLETE";

export function resolveLicenseSetupStage(input: {
  companySetupCompletedAt: Date | null;
  setupCompletedAt: Date | null;
  hasAdministrator: boolean;
}): LicenseSetupStage {
  if (input.setupCompletedAt || input.hasAdministrator) return "COMPLETE";
  if (input.companySetupCompletedAt) return "ADMIN_PENDING";
  return "COMPANY_PENDING";
}
