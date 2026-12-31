import { appendFileSync } from "node:fs";

import { expect } from "vitest";

import type { ErrorCode } from "@chagok/contracts";
import { createSeedDb } from "@chagok/domain";

import type { AllowedDifference } from "./allowlist";
import { type Reply, Side } from "./http";
import { createNormalizer, type Normalizer } from "./normalize";
import { type ServerOrigins, SIDE_NAMES, type SideName } from "./origins";

export type Step = {
  method: "GET" | "POST" | "PATCH" | "DELETE";
  /** `{변수}`는 서버별로 채워요. 예: `/sales/{sale1}` */
  path: string;
  body?: unknown;
  rawBody?: string;
  /** false면 세션 쿠키 없이 보내요 */
  auth?: boolean;
  /** 응답 본문의 값을 서버별 변수로 저장해요: `{ sale1: "id" }`, 점으로 깊이 들어가요 (`items.0.id`) */
  capture?: Record<string, string>;
  /** `Set-Cookie`도 비교해요 (값은 빼고 이름·속성만) */
  cookies?: boolean;
  /** 의도된 차이. 두 서버가 각자 이 허용 목록대로 동작하는지만 확인하고 본문은 비교하지 않아요 */
  allow?: AllowedDifference;
};

export type Pair = Record<SideName, Reply>;

/** 시드에 있던 id (목업 표기). 이 밖의 id는 "새로 생긴 id"로 봐요 */
export function collectSeedIds(now: Date = new Date()): Set<string> {
  const data = createSeedDb(now);
  const groups: { id: string }[][] = [
    data.expenseCategories,
    data.fixedCosts,
    data.salesEntries,
    data.expenses,
    data.inventoryItems,
    data.stockAdjustments,
    data.activities,
    data.archived.expenseCategories,
    data.archived.inventoryItems,
    data.archived.fixedCosts,
  ];
  return new Set(groups.flat().map((entity) => entity.id));
}

function pick(value: unknown, path: string): unknown {
  let current = value;
  for (const key of path.split(".")) {
    if (current === null || typeof current !== "object") return undefined;
    current = (current as Record<string, unknown>)[key];
  }
  return current;
}

/** `Set-Cookie`에서 값만 빼요 (세션 토큰은 서버마다 달라요). 속성 순서도 맞춰요 */
function describeCookies(setCookies: string[]): string[] {
  return setCookies
    .map((raw) => {
      const [pair = "", ...attributes] = raw.split(";").map((part) => part.trim());
      const name = pair.split("=")[0] ?? "";
      // Expires는 시각이고 Max-Age와 같은 뜻이라 비교하지 않아요
      const kept = attributes.map((a) => a.toLowerCase()).filter((a) => !a.startsWith("expires="));
      return [`${name}=<value>`, ...kept.sort()].join("; ");
    })
    .sort();
}

export type UsedAllowance = { allowance: AllowedDifference; request: string };

/**
 * 같은 요청을 목업과 api에 같은 순서로 보내고 응답을 비교해요.
 * 시나리오 안에서 id는 서버마다 달라서 `capture`로 저장하고 경로에 `{변수}`로 써요.
 */
export class Parity {
  private readonly sides: Record<SideName, Side>;
  private readonly normalizers: Record<SideName, Normalizer>;
  /** 비교한 요청 쌍 수와, 허용 목록을 쓴 요청 */
  compared = 0;
  readonly allowances: UsedAllowance[] = [];

  constructor(origins: ServerOrigins, seedIds: ReadonlySet<string> = collectSeedIds()) {
    this.sides = { mock: new Side("mock", origins.mock), api: new Side("api", origins.api) };
    this.normalizers = {
      mock: createNormalizer(seedIds),
      api: createNormalizer(seedIds),
    };
  }

  /** 두 서버에 같은 요청을 보내 비교해요. 다르면 테스트가 실패해요 */
  async call(step: Step): Promise<Pair> {
    const label = `${step.method} ${step.path}`;
    const replies = {} as Pair;
    for (const name of SIDE_NAMES) {
      const side = this.sides[name];
      replies[name] = await side.send(step.method, side.resolve(step.path), {
        body: side.resolveBody(step.body),
        rawBody: step.rawBody,
        auth: step.auth,
      });
    }

    // 정규화는 둘 다 먼저 해야 해요 (새 id 번호가 요청 순서대로 붙도록)
    const normalized = {
      mock: this.normalizers.mock.normalize(replies.mock.body),
      api: this.normalizers.api.normalize(replies.api.body),
    };
    this.compared += 1;
    // PARITY_LOG=<파일>이면 요청마다 두 서버의 상태를 한 줄씩 적어요 (실행 결과를 눈으로 볼 때)
    if (process.env.PARITY_LOG) {
      const code = (name: SideName) => errorCodeOf(replies[name].body) ?? "";
      appendFileSync(
        process.env.PARITY_LOG,
        `${label} → mock ${replies.mock.status} ${code("mock")} / api ${replies.api.status} ${code("api")}\n`,
      );
    }

    if (step.allow) {
      this.checkAllowance(label, step.allow, replies);
      this.allowances.push({ allowance: step.allow, request: label });
    } else {
      const summarize = (name: SideName) => ({
        status: replies[name].status,
        body: normalized[name],
        ...(step.cookies ? { cookies: describeCookies(replies[name].setCookies) } : {}),
      });
      expect(summarize("api"), `${label} — api 응답이 목업과 달라요 (목업이 기준)`).toEqual(
        summarize("mock"),
      );
    }

    for (const name of SIDE_NAMES) {
      for (const [variable, path] of Object.entries(step.capture ?? {})) {
        const value = pick(replies[name].body, path);
        if (value === null) {
          // `nextCursor: null`처럼 "없음"이 정상인 값은 변수를 지워요
          this.sides[name].vars.delete(variable);
          continue;
        }
        if (typeof value !== "string") {
          throw new Error(
            `${label}: ${name} 응답에서 \`${path}\`를 못 찾았어요 (변수 {${variable}})`,
          );
        }
        this.sides[name].vars.set(variable, value);
      }
    }
    return replies;
  }

  private checkAllowance(label: string, allowance: AllowedDifference, replies: Pair): void {
    for (const name of SIDE_NAMES) {
      const expected = allowance.expected[name];
      const actual = {
        status: replies[name].status,
        ...(expected.errorCode ? { errorCode: errorCodeOf(replies[name].body) } : {}),
      };
      expect(actual, `${label} — 허용된 차이(${allowance.id})의 ${name} 쪽 기대와 달라요`).toEqual(
        expected,
      );
    }
  }
}

function errorCodeOf(body: unknown): ErrorCode | undefined {
  const error = pick(body, "error.code");
  return typeof error === "string" ? (error as ErrorCode) : undefined;
}
