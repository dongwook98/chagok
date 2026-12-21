import { describe, expect, it, vi } from "vitest";

import { HealthSchema } from "@chagok/contracts";

import type { PrismaService } from "../prisma/prisma.service";
import { HealthController } from "./health.controller";

function controllerWith(queryRaw: () => Promise<unknown>): HealthController {
  const prisma = { $queryRaw: vi.fn(queryRaw) } as unknown as PrismaService;
  return new HealthController(prisma);
}

describe("HealthController", () => {
  it("DB가 응답하면 ok를 줘요", async () => {
    const result = await controllerWith(() => Promise.resolve([{ "?column?": 1 }])).check();
    expect(HealthSchema.parse(result).ok).toBe(true);
  });

  it("DB에 닿지 않으면 실패해요 (감시가 장애로 잡게)", async () => {
    await expect(
      controllerWith(() => Promise.reject(new Error("connection refused"))).check(),
    ).rejects.toThrow("connection refused");
  });
});
