import { dehydrate } from "@tanstack/react-query";
import { describe, expect, it, vi } from "vitest";

import { ApiError } from "./ApiError";
import {
  beginSignOut,
  endSignOut,
  getForwardHeaders,
  makeQueryClient,
  shouldRetryQuery,
} from "./queryClient";

const apiError = (status: number) => new ApiError({ code: "INTERNAL", message: "x", status });

describe("makeQueryClient", () => {
  it("4xx는 재시도하지 않고, 5xx·네트워크 오류는 최대 2번 재시도해요", () => {
    expect(shouldRetryQuery(0, apiError(404))).toBe(false);
    expect(shouldRetryQuery(0, apiError(409))).toBe(false);
    expect(shouldRetryQuery(0, apiError(500))).toBe(true);
    expect(shouldRetryQuery(1, apiError(500))).toBe(true);
    expect(shouldRetryQuery(2, apiError(500))).toBe(false);
    expect(shouldRetryQuery(0, new ApiError({ code: "NETWORK", message: "x", status: 0 }))).toBe(
      true,
    );
    expect(shouldRetryQuery(0, new Error("x"))).toBe(true);
  });

  it("기본값: staleTime 30초, mutation 재시도 없음", () => {
    const options = makeQueryClient().getDefaultOptions();
    expect(options.queries?.staleTime).toBe(30_000);
    expect(options.queries?.retry).toBe(shouldRetryQuery);
    expect(options.mutations?.retry).toBe(0);
  });

  it("forwardHeaders는 queryFn의 ctx.client로 읽혀요", async () => {
    const client = makeQueryClient({ forwardHeaders: { cookie: "sid=1" } });
    const headers = await client.fetchQuery({
      queryKey: ["h"],
      queryFn: (ctx) => getForwardHeaders(ctx.client) ?? null,
    });
    expect(headers).toEqual({ cookie: "sid=1" });
    expect(
      await makeQueryClient().fetchQuery({
        queryKey: ["h"],
        queryFn: (ctx) => getForwardHeaders(ctx.client) ?? null,
      }),
    ).toBeNull();
  });

  it("forwardHeaders는 dehydrate 결과(HTML에 실리는 값)에 들어가지 않아요", async () => {
    const client = makeQueryClient({ forwardHeaders: { cookie: "sid=SECRET" } });
    await client.prefetchQuery({ queryKey: ["h"], queryFn: () => 1 });
    expect(JSON.stringify(dehydrate(client))).not.toContain("SECRET");
  });

  it("조회가 UNAUTHORIZED로 실패하면 onUnauthorized를 불러요 (다른 오류는 아니에요)", async () => {
    const onUnauthorized = vi.fn();
    const client = makeQueryClient({ onUnauthorized });
    client.setDefaultOptions({ queries: { retry: false } });
    const fail = (code: "UNAUTHORIZED" | "NOT_FOUND", status: number) =>
      client
        .fetchQuery({
          queryKey: [code],
          queryFn: () => Promise.reject(new ApiError({ code, message: "x", status })),
        })
        .catch(() => undefined);
    await fail("NOT_FOUND", 404);
    expect(onUnauthorized).not.toHaveBeenCalled();
    await fail("UNAUTHORIZED", 401);
    expect(onUnauthorized).toHaveBeenCalledWith(client);
  });

  it("직접 로그아웃하는 동안의 UNAUTHORIZED는 미뤄요 (#72)", async () => {
    const onUnauthorized = vi.fn();
    const client = makeQueryClient({ onUnauthorized });
    client.setDefaultOptions({ queries: { retry: false } });
    const fail401 = (key: string) =>
      client
        .fetchQuery({
          queryKey: [key],
          queryFn: () =>
            Promise.reject(new ApiError({ code: "UNAUTHORIZED", message: "x", status: 401 })),
        })
        .catch(() => undefined);

    // 로그아웃 중 401: 부르지 않아요
    beginSignOut(client);
    await fail401("a");
    expect(onUnauthorized).not.toHaveBeenCalled();
    // 로그아웃이 실패하면 미뤄 둔 만료 처리를 해요
    endSignOut(client);
    expect(onUnauthorized).toHaveBeenCalledTimes(1);

    // 401 없이 실패하면 부르지 않고, 그 뒤 401은 바로 처리해요
    onUnauthorized.mockClear();
    beginSignOut(client);
    endSignOut(client);
    expect(onUnauthorized).not.toHaveBeenCalled();
    await fail401("b");
    expect(onUnauthorized).toHaveBeenCalledTimes(1);
  });

  it("로그아웃 상태는 client마다 따로예요", async () => {
    const onA = vi.fn();
    const onB = vi.fn();
    const a = makeQueryClient({ onUnauthorized: onA });
    const b = makeQueryClient({ onUnauthorized: onB });
    b.setDefaultOptions({ queries: { retry: false } });
    beginSignOut(a);
    await b
      .fetchQuery({
        queryKey: ["x"],
        queryFn: () =>
          Promise.reject(new ApiError({ code: "UNAUTHORIZED", message: "x", status: 401 })),
      })
      .catch(() => undefined);
    expect(onB).toHaveBeenCalledTimes(1);
    expect(onA).not.toHaveBeenCalled();
    endSignOut(a);
  });

  it("저장이 UNAUTHORIZED여도 부르고, meta.authRedirect=false(로그인)면 부르지 않아요", async () => {
    const onUnauthorized = vi.fn();
    const client = makeQueryClient({ onUnauthorized });
    const unauthorized = () =>
      Promise.reject(new ApiError({ code: "UNAUTHORIZED", message: "x", status: 401 }));
    const run = (meta?: Record<string, unknown>) =>
      client
        .getMutationCache()
        .build(client, { mutationFn: unauthorized, meta })
        .execute(undefined)
        .catch(() => undefined);
    await run({ authRedirect: false });
    expect(onUnauthorized).not.toHaveBeenCalled();
    await run();
    expect(onUnauthorized).toHaveBeenCalledTimes(1);
  });
});
