import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("../../../server/infrastructure/prisma", () => ({
  prisma: { $queryRaw: vi.fn() },
  withDatabaseRetry: (operation: () => Promise<unknown>) => operation(),
}));

import { prisma } from "../../../server/infrastructure/prisma";
import { GET } from "./route";

describe("GET /api/health", () => {
  beforeEach(() => vi.clearAllMocks());

  it("reports application and database readiness when PostgreSQL responds", async () => {
    vi.mocked(prisma.$queryRaw).mockResolvedValue([{ "?column?": 1 }] as never);
    const response = await GET();
    const payload = await response.json();

    expect(response.status).toBe(200);
    expect(payload.status).toBe("ok");
    expect(payload.application).toBe("BOUTIKä");
    expect(payload.database).toBe("ok");
    expect(typeof payload.timestamp).toBe("string");
  });

  it("reports degraded readiness when PostgreSQL is unavailable", async () => {
    vi.mocked(prisma.$queryRaw).mockRejectedValue(new Error("database unavailable"));
    const response = await GET();
    const payload = await response.json();

    expect(response.status).toBe(503);
    expect(payload.status).toBe("degraded");
    expect(payload.database).toBe("unavailable");
  });
});
