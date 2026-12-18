// @vitest-environment node
import type { AddressInfo } from "node:net";

import { http, HttpResponse } from "msw";
import { afterEach, describe, expect, it } from "vitest";

import { HealthSchema } from "@chagok/contracts";

import { handlers } from "./handlers";
import { createMockServer } from "./http-server";

const servers: ReturnType<typeof createMockServer>[] = [];

async function start(extra: Parameters<typeof createMockServer>[0] = []) {
  const server = createMockServer([...handlers, ...extra]);
  servers.push(server);
  await new Promise<void>((resolve) => server.listen(0, resolve));
  return `http://localhost:${(server.address() as AddressInfo).port}`;
}

afterEach(async () => {
  await Promise.all(
    servers.splice(0).map((s) => new Promise<void>((resolve) => s.close(() => resolve()))),
  );
});

describe("createMockServer", () => {
  it("GET /api/v1/health가 200과 유효한 본문을 줘요", async () => {
    const origin = await start();
    const res = await fetch(`${origin}/api/v1/health`);
    expect(res.status).toBe(200);
    expect(HealthSchema.safeParse(await res.json()).success).toBe(true);
  });

  it("없는 경로는 NOT_FOUND envelope로 404예요", async () => {
    const origin = await start();
    const res = await fetch(`${origin}/api/v1/nope`);
    expect(res.status).toBe(404);
    expect(await res.json()).toMatchObject({ error: { code: "NOT_FOUND" } });
  });

  it("POST 본문·요청 쿠키를 받고 Set-Cookie를 돌려줘요", async () => {
    const origin = await start([
      http.post("*/api/v1/echo", async ({ request, cookies }) => {
        const body = await request.json();
        return HttpResponse.json(
          { body, sid: cookies.sid },
          { status: 201, headers: { "set-cookie": "chagok_session=1; Path=/; HttpOnly" } },
        );
      }),
    ]);
    const res = await fetch(`${origin}/api/v1/echo`, {
      method: "POST",
      headers: { "content-type": "application/json", cookie: "sid=abc" },
      body: JSON.stringify({ amount: 3000 }),
    });
    expect(res.status).toBe(201);
    expect(await res.json()).toEqual({ body: { amount: 3000 }, sid: "abc" });
    expect(res.headers.getSetCookie()).toEqual(["chagok_session=1; Path=/; HttpOnly"]);
  });
});
