import { inject } from "vitest";

/** 비교할 두 서버의 주소 (global-setup이 띄우고 테스트에 `inject("origins")`로 넘겨요) */
export type ServerOrigins = { mock: string; api: string };
export type SideName = keyof ServerOrigins;
export const SIDE_NAMES = ["mock", "api"] as const satisfies readonly SideName[];

/** global-setup이 `provide`로 넘긴 서버 주소. (vitest 5는 `ProvidedContext`를 모듈 보강으로 넓힐 수 없어서 값을 직접 확인해요) */
export function injectOrigins(): ServerOrigins {
  return readOrigins("origins");
}

/** 목업 + `DEMO_ENABLED=1`로 띄운 api (둘러보기 시나리오 전용. 같은 DB를 써요) */
export function injectDemoOrigins(): ServerOrigins {
  return readOrigins("demoOrigins");
}

function readOrigins(key: "origins" | "demoOrigins"): ServerOrigins {
  const value: unknown = (inject as (key: string) => unknown)(key);
  if (
    typeof value === "object" &&
    value !== null &&
    "mock" in value &&
    "api" in value &&
    typeof value.mock === "string" &&
    typeof value.api === "string"
  ) {
    return { mock: value.mock, api: value.api };
  }
  throw new Error(
    "서버 주소를 못 받았어요. `pnpm test:parity`로 돌려 주세요 (global-setup이 서버를 띄워요).",
  );
}
