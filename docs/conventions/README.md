# 코드 컨벤션

사람과 에이전트가 같은 판단을 하기 위한 문서예요. 화면·제품 결정은 [DECISIONS.md](../design/DECISIONS.md)가 기준이고, 여기는 **코드를 쓸 때 고르는 것**을 정해요.

## 원칙

- **일반 모범 사례는 외부 스킬이 맡아요** (`.claude/skills/`). 여기는 차곡에서 정한 것과 스킬과 다르게 하는 것만 적어요.
- **도구가 잡는 건 표 한 줄로 끝내요.** 문서에는 도구가 못 잡는 판단만 적어요.
- 규칙은 실제 경로·이름·숫자로 써요. "적절히", "가급적"은 쓰지 않아요.
- 규칙이 틀렸거나 불편하면 우회하지 말고 PR로 문서와 도구를 같이 고쳐요.

## 주제별 규칙

| 주제           | 문서                        | 정하는 것                                                       |
| -------------- | --------------------------- | --------------------------------------------------------------- |
| 구조           | [STRUCTURE](STRUCTURE.md)   | 파일을 어느 도메인·세그먼트에 둘지, 도메인끼리 필요할 때        |
| 컴포넌트 분리  | [COMPONENTS](COMPONENTS.md) | 컴포넌트 종류, 나누는 기준(줄 수·분기·쿼리 수), props, 상태 4종 |
| 상태 분리      | [STATE](STATE.md)           | 값마다 Query·URL·폼·Zustand·useState 중 어디에 둘지             |
| 커스텀 훅      | [HOOKS](HOOKS.md)           | 훅으로 뺄 때·빼지 않을 때, 위치·이름·반환 모양                  |
| 타입           | [TYPESCRIPT](TYPESCRIPT.md) | 타입 출처, 값에서 타입 뽑기, 판별 유니온, 단언 금지, 이름       |
| TanStack Query | [QUERY](QUERY.md)           | 키·`queryOptions` 위치, 무효화, **낙관적 업데이트 정책**        |
| CSR·SSR·SSG    | [RENDERING](RENDERING.md)   | 라우트별 렌더링 방식, `"use client"` 경계, 인증 가드            |
| 라이브러리     | [LIBRARIES](LIBRARIES.md)   | 무엇을 쓰고 무엇을 안 쓰는지, 추가 절차, RHF·Zod·MSW·shadcn     |

## 차곡 고유 규칙

| 문서                                  | 언제 읽나                                    |
| ------------------------------------- | -------------------------------------------- |
| [DOMAIN](DOMAIN.md)                   | 날짜·금액·수량·마감을 만지는 코드를 쓰기 전  |
| [PITFALLS](PITFALLS.md)               | Tailwind·Query·Next·Zod·MSW를 처음 건드릴 때 |
| [INPUT-UX](INPUT-UX.md)               | 폼·시트·키패드를 만들 때                     |
| [TESTING](TESTING.md)                 | 테스트를 쓸 때                               |
| [BACKEND](BACKEND.md)                 | M2 NestJS 작업 전                            |
| [AGENT-CHECKLIST](AGENT-CHECKLIST.md) | PR 올리기 전 (자주 하는 실수 + 셀프 체크)    |

## 외부 스킬

`.claude/skills/`에 있고 출처·커밋은 [SOURCES.md](../../.claude/skills/SOURCES.md)에 있어요.

| 스킬                          | 언제                                       |
| ----------------------------- | ------------------------------------------ |
| `vercel-composition-patterns` | 컴포넌트 API 설계, 합성, compound 컴포넌트 |
| `vercel-react-best-practices` | 렌더링 성능, 리렌더, 번들 크기             |
| `react-query`                 | TanStack Query 키·옵션·mutation 패턴       |

Next.js는 스킬 대신 `apps/web/node_modules/next/dist/docs/`와 `apps/web/AGENTS.md`를 봐요.

### 외부 스킬과 다르게 하는 것

스킬과 이 문서가 다르면 **이 문서가 우선**이에요.

| 스킬이 말하는 것                          | 차곡은                                                       | 이유                                                  |
| ----------------------------------------- | ------------------------------------------------------------ | ----------------------------------------------------- |
| barrel(`index.ts`) import를 피해요        | 다른 도메인·shared는 **`index.ts`로만** 가져와요 (lint 강제) | 경계 강제가 우선. 무거운 모듈만 별도 세그먼트로 빼요  |
| 데이터 패칭에 SWR 예시                    | TanStack Query만 써요                                        | 무효화·낙관적 업데이트를 한 도구로                    |
| 상태 확인 순서 data → error → loading     | `isPending → isError → 빈 → 정상`                            | 상태 4종을 화면마다 같은 순서로 그려요                |
| Suspense·`useSuspenseQuery`, RSC prefetch | M1에서는 쓰지 않아요. 클라이언트 `useQuery`만                | MSW가 브라우저에만 있어요 ([RENDERING](RENDERING.md)) |
| Server Action·`React.cache` 서버 패턴     | M1에서는 쓰지 않아요                                         | 같은 이유. M2에서 다시 정해요                         |

## 도구가 강제하는 것

위반하면 `pnpm lint` / `pnpm typecheck` / `pnpm format:check`(커밋 전 `pnpm check`)가 실패해요.

| 규칙                                                             | 도구                                       | 위반 예                                    |
| ---------------------------------------------------------------- | ------------------------------------------ | ------------------------------------------ |
| `app → domains → shared` 방향, 도메인 간 허용 방향만             | `eslint-plugin-boundaries`                 | `sales`에서 `@/domains/dashboard` import   |
| 다른 도메인·shared 세그먼트는 `index.ts`로만                     | 같은 규칙 (경로를 해석해서 판정)           | `@/domains/sales/components/SaleRow`       |
| 도메인 순환 import 금지                                          | `import/no-cycle`                          | `sales` ↔ `closing`                        |
| `any` 금지, `!` 금지                                             | `no-explicit-any`, `no-non-null-assertion` | `data!.items`                              |
| `enum` 금지                                                      | `no-restricted-syntax`                     | `enum Unit { Kg }` → `as const` + `z.enum` |
| `type`만 사용 (`interface` 금지)                                 | `consistent-type-definitions`              | `interface Props {}`                       |
| 타입 import는 `import { type X }`                                | `consistent-type-imports`                  | 값 import에 타입 섞기                      |
| import 순서 (외부 → `@chagok/*` → `@/app·domains·shared` → 상대) | `simple-import-sort`                       | 상대 경로를 위에 둠                        |
| default export 금지 (Next 파일 규약·설정 파일 제외)              | `no-restricted-exports`                    | `export default function Button`           |
| 배열 인덱스 접근은 `undefined` 포함                              | `tsc` (`noUncheckedIndexedAccess`)         | `items[0].name`                            |
| Tailwind 클래스 순서, 큰따옴표, 줄 너비 100                      | Prettier (+ `prettier-plugin-tailwindcss`) | 클래스를 손으로 정렬                       |
| 훅 규칙, `next/image`·`next/link`, 접근성 기본 규칙              | `eslint-config-next`                       | `<a href="/sales">`                        |

도구 설정: Prettier는 루트 `.prettierrc.json`, ESLint는 `apps/web/eslint.config.mjs`와 `packages/contracts/eslint.config.mjs`(컨벤션 블록을 같게 유지), TypeScript는 `tsconfig.base.json`, 커밋 전 검사는 `lint-staged.config.mjs`.

## 우선순위

1. [AGENTS.md](../../AGENTS.md) 불변 규칙
2. [DECISIONS.md](../design/DECISIONS.md) (제품·디자인), [API-SPEC](../api/API-SPEC.md) · [DATA-MODEL](../architecture/DATA-MODEL.md) (계약)
3. 이 `docs/conventions/`
4. `.claude/skills/` 외부 스킬
5. 파일 하나 안의 기존 스타일 (위와 충돌하지 않을 때만)

## 규칙 바꾸기

- 문서와 도구 설정을 **같은 PR**에서 바꿔요.
- 새 규칙은 먼저 도구로 강제할 수 있는지 봐요. 가능하면 위 표에 한 줄을 더해요.
- `eslint-disable`이 불가피하면 이유를 한 줄 주석으로 남겨요.
