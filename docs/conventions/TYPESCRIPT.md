# TypeScript 컨벤션

설정은 `tsconfig.base.json`을 모든 패키지가 상속해요. 검사는 `pnpm typecheck`예요.

## 1. strict 옵션

| 옵션                               | 효과                                                             |
| ---------------------------------- | ---------------------------------------------------------------- |
| `strict`                           | `strictNullChecks`, `noImplicitAny` 등 엄격 검사 묶음            |
| `noUncheckedIndexedAccess`         | 배열·객체 인덱스 접근 결과에 `undefined`가 포함돼요              |
| `noImplicitOverride`               | 상속 메서드를 덮어쓸 때 `override`를 반드시 적어요               |
| `noFallthroughCasesInSwitch`       | `switch`에서 `break` 없는 case 넘어가기 금지                     |
| `isolatedModules`                  | 파일 단독으로 변환 가능해야 해요 (타입 재export는 `export type`) |
| `forceConsistentCasingInFileNames` | Windows·Linux 사이 대소문자 import 오류 방지                     |
| `noEmit`                           | 타입 검사 전용. 빌드는 Next가 해요                               |

- 옵션을 끄거나 `// @ts-ignore`로 우회하지 않아요. 불가피하면 `// @ts-expect-error: 이유`로 이유를 적어요. (`@ts-ignore`는 **lint**가 막아요: `ban-ts-comment`)

## 2. any · as · !

- `any` 금지. 모르는 값은 `unknown`으로 받고 **좁혀요**. **(lint: `no-explicit-any`)**
- 타입 단언 `as`는 최소로 써요. 허용 예: `as const`, 테스트 코드, 브라우저 API가 타입을 못 주는 경우(이유를 주석으로). 외부 데이터는 단언 대신 **Zod `parse`** 로 검증해요.
- non-null 단언 `!` 금지. **(lint: `no-non-null-assertion`)** `if`로 좁히거나 값이 없을 때 에러를 던지는 헬퍼를 써요.

```ts
// ✅ unknown → 좁히기
function getMessage(error: unknown): string {
  return error instanceof Error ? error.message : "알 수 없는 오류예요";
}

// ✅ 외부 데이터는 스키마로 검증
const sale = SaleSchema.parse(await res.json());

// ❌
const sale = (await res.json()) as Sale;
const first = list[0]!;
```

## 3. 배열 인덱스 접근 (`noUncheckedIndexedAccess`)

`arr[0]`의 타입은 `T | undefined`예요.

```ts
// ✅
const first = list[0];
if (first) use(first);

// ✅ 없으면 안 되는 경우: 구조분해 + 가드
const [from, to] = range;
if (!from || !to) throw new Error("기간이 필요해요");

// ✅ 반복에는 for...of / map을 써서 인덱스를 피해요
for (const item of list) use(item);

// ❌
const first = list[0]!;
```

## 4. type vs interface

- 기본은 `type`이에요. `interface`는 쓰지 않아요. **(lint: `consistent-type-definitions`)**
- props, 함수 시그니처, 유니온, 교차 모두 `type`으로 써요.

## 5. enum 금지

- TS `enum`은 쓰지 않아요. **(lint: `no-restricted-syntax` `TSEnumDeclaration`)**
- 값 집합은 `as const` 배열/객체 + 유니온 타입, 서버와 공유하는 값은 **Zod enum**(contracts)이에요.

```ts
// ✅ contracts/primitives.ts
export const PAYMENT_METHODS = ["card", "cash", "transfer", "delivery"] as const;
export const PaymentMethodSchema = z.enum(PAYMENT_METHODS);
export type PaymentMethod = z.infer<typeof PaymentMethodSchema>;

// ❌
enum PaymentMethod {
  Card,
  Cash,
}
```

## 6. 타입의 출처: contracts

- 도메인 타입(매출·지출·재고 등)은 `@chagok/contracts`의 Zod 스키마에서 `z.infer`로 얻은 타입을 import 해요. **같은 모양을 web에서 다시 정의하지 않아요.**
- 폼 입력처럼 스키마 입력과 출력이 다르면 `z.input<typeof S>` / `z.output<typeof S>`를 써요 ([LIBRARIES.md](LIBRARIES.md#react-hook-form)).
- 화면에서만 쓰는 UI 전용 타입(`type SaleRowProps`)은 해당 슬라이스 안에 둬요.
- 날짜는 `IsoDate`(`YYYY-MM-DD` 문자열), 금액은 `Won`(0 이상 정수)을 써요. 날짜에 `Date`를 주고받지 않고, 금액에 `number`를 그대로 쓰기보다 의미 있는 `Won`을 적어요.

```ts
import type { IsoDate, Won } from "@chagok/contracts";

type DaySummary = { date: IsoDate; total: Won };
```

## 7. 함수

- **공개(export) 함수는 반환 타입을 명시**해요. 컴포넌트와 파일 안 작은 헬퍼는 추론에 맡겨도 돼요.
- 매개변수가 3개를 넘으면 객체 하나로 받아요.
- `satisfies`로 타입을 지키면서 좁은 추론을 유지해요.

```ts
export function formatWon(n: number): string {
  /* ... */
}

const ROUTES = {
  dashboard: "/dashboard",
  sales: "/sales",
} as const satisfies Record<string, `/${string}`>;
```

## 8. 상태는 판별 유니온으로

- `isLoading`, `isError`, `data`를 따로 두지 말고 **하나의 `status`로 구분되는 유니온**으로 표현해요. TanStack Query의 결과(`isPending`/`isError`)도 같은 방식으로 좁혀서 써요.

```ts
type SaveState =
  | { status: "idle" }
  | { status: "saving" }
  | { status: "error"; error: ApiError }
  | { status: "done"; savedAt: string };
```

- `switch`로 유니온을 다룰 때는 `default`에서 `never`를 확인해 빠진 경우를 컴파일 시점에 잡아요.

## 9. import type

- 타입만 쓰는 import는 `type`을 붙여요. **(lint: `consistent-type-imports`, 자동 수정은 인라인 `type`)**
- 정렬은 도구가 해요. 외부 패키지 → `@chagok/*` → `@/` (app, widgets, features, entities, shared 순) → 상대 경로. **(lint: `simple-import-sort`)**

```ts
import { useQuery } from "@tanstack/react-query";
import type { ReactNode } from "react";

import type { Sale } from "@chagok/contracts";

import { Card } from "@/shared/ui";

import { SaleRow } from "./SaleRow";
```

## 10. 네이밍

| 대상                     | 규칙                                | 예                                 |
| ------------------------ | ----------------------------------- | ---------------------------------- |
| 타입·컴포넌트            | `PascalCase`                        | `Sale`, `SalesList`, `ButtonProps` |
| 변수·함수·훅             | `camelCase` (훅은 `use` 접두)       | `totalAmount`, `useSales`          |
| 상수 (모듈 수준 불변 값) | `UPPER_SNAKE_CASE`                  | `PAYMENT_METHODS`, `VARIANTS`      |
| Zod 스키마               | `XxxSchema`                         | `SaleSchema`                       |
| 입력 타입                | `CreateXxxInput` / `UpdateXxxInput` | `CreateSalesEntryInput`            |
| 쿼리 팩토리              | `xxxQueries`, `xxxKeys`             | `salesQueries`, `salesKeys`        |
| boolean                  | `is`/`has`/`can` 접두               | `isLowStock`, `hasChanges`         |

- 약어도 단어처럼 써요 (`userId`, `ApiError`, `Url` 대신 `url`).
- 이름은 용어집([GLOSSARY](../GLOSSARY.md))의 코드 이름과 맞춰요.

## 11. 에러 타입

- API 오류는 `shared/api`의 `ApiError` 클래스 하나로 통일해요 (첫 슬라이스에서 추가해요) (`code`, `message`, `status`, `details`). 서버 응답 envelope `{ error: { code, message, details? } }`를 변환해서 던져요.
- `catch`의 값은 `unknown`이에요. `instanceof ApiError`로 좁혀서 `code`로 분기해요.
- 오류 코드는 [API-SPEC](../api/API-SPEC.md)의 코드를 그대로 써요. 문자열 리터럴을 흩뿌리지 말고 contracts에 두는 오류 코드 유니온을 써요 (추가 예정).

```ts
try {
  await createSale(input);
} catch (error: unknown) {
  if (error instanceof ApiError && error.code === "DAY_CLOSED") {
    // 마감된 날 안내
  } else {
    throw error;
  }
}
```
