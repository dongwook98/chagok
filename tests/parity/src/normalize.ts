// 두 서버의 응답을 같은 모양으로 맞춰요. 값 자체(금액·수량·날짜·문구)는 건드리지 않고,
// 서버마다 달라질 수밖에 없는 것(id, 시각, 커서)만 자리표시자로 바꿔요.

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;
const ISO_TIMESTAMP = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}/;

/** 키가 id인 값: `id`, `categoryId`, `itemId`, `refId`처럼 `Id`로 끝나는 키 */
function isIdKey(key: string): boolean {
  return key === "id" || /Id$/.test(key);
}

/** 시각 값: `createdAt`, `updatedAt`, `closedAt`, `reopenedAt` … */
function isTimestampKey(key: string): boolean {
  return /At$/.test(key);
}

/**
 * 시드 id를 두 서버가 같은 값으로 보이게 해요.
 * - api 시드는 목업 id에 `demo_`를 붙여요 (`demo_sl_1` ↔ `sl_1`)
 * - api 운영 기록 id는 정렬을 위해 자릿수를 맞춰요 (`demo_a_00012` ↔ `a_12`)
 */
export function canonicalSeedId(id: string): string {
  const stripped = id.startsWith("demo_") ? id.slice("demo_".length) : id;
  return stripped.replace(/^a_0+(\d)/, "a_$1");
}

export type Normalizer = {
  /** 응답 본문(JSON)을 비교 가능한 모양으로 바꿔요 */
  normalize: (value: unknown) => unknown;
  /** 지금까지 새 id로 본 값 개수 (테스트용) */
  readonly freshCount: number;
};

/**
 * 서버 하나당 하나씩 만들어서 시나리오 내내 써요.
 * - 시드에 있던 id(`seedIds`, 목업 표기 기준)는 그대로 둬요
 * - 시드에 없는 id(새로 만든 것, 사용자·매장 id)는 처음 나온 순서대로 `<id:1>`, `<id:2>` … 로 바꿔요.
 *   두 서버가 같은 순서로 같은 요청을 받으면 같은 번호가 붙고, 엉뚱한 id를 돌려주면 번호가 달라져서 드러나요
 * - 시각은 `<timestamp>`, `nextCursor`는 있으면 `<cursor>`/없으면 `null`
 * - 객체 키는 정렬해서 걸어요 (등장 순서가 키 순서에 안 흔들리게)
 */
export function createNormalizer(seedIds: ReadonlySet<string>): Normalizer {
  const fresh = new Map<string, string>();

  const normalizeId = (raw: string): string => {
    const id = canonicalSeedId(raw);
    if (seedIds.has(id)) return id;
    const known = fresh.get(raw);
    if (known !== undefined) return known;
    const placeholder = `<id:${fresh.size + 1}>`;
    fresh.set(raw, placeholder);
    return placeholder;
  };

  const walk = (value: unknown): unknown => {
    if (Array.isArray(value)) return value.map(walk);
    if (value === null || typeof value !== "object") return value;
    const result: Record<string, unknown> = {};
    for (const key of Object.keys(value).sort()) {
      const child = (value as Record<string, unknown>)[key];
      if (key === "nextCursor") {
        result[key] = child === null ? null : "<cursor>";
      } else if (typeof child === "string" && isTimestampKey(key) && ISO_TIMESTAMP.test(child)) {
        result[key] = "<timestamp>";
      } else if (typeof child === "string" && isIdKey(key) && !ISO_DATE.test(child)) {
        result[key] = normalizeId(child);
      } else {
        result[key] = walk(child);
      }
    }
    return result;
  };

  return {
    normalize: walk,
    get freshCount() {
      return fresh.size;
    },
  };
}
