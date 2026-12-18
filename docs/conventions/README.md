# 코드 컨벤션

사람과 에이전트가 같은 판단을 하기 위한 문서예요. 화면·제품 결정은 [DECISIONS.md](../design/DECISIONS.md)가 기준이고, 여기는 **코드에서 틀리기 쉬운 것**과 **사람마다 다르게 고를 수 있는 선택**만 적어요.

## 원칙

- **도구가 잡는 건 문서에 길게 쓰지 않아요.** 아래 표 한 줄이면 충분해요.
- **문서에는 도구가 못 잡는 것만** 적어요. 차곡의 도메인 규칙, 레이어 안의 배치, 라이브러리 함정, 입력 UX.
- 규칙은 실제 경로·이름·숫자로 써요. "적절히", "가급적" 같은 말은 쓰지 않아요.
- 규칙이 틀렸거나 불편하면 우회하지 말고 PR로 문서와 도구를 같이 고쳐요.

## 읽는 순서

| 순서 | 문서                                                                                                                                                        | 언제 읽나                                            |
| ---- | ----------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------- |
| 1    | [DOMAIN.md](DOMAIN.md)                                                                                                                                      | 날짜·금액·수량·마감을 만지는 코드를 쓰기 전          |
| 2    | [PLACEMENT.md](PLACEMENT.md)                                                                                                                                | 새 파일을 만들기 전 ("이 코드 어디에 둬요?")         |
| 3    | [PITFALLS.md](PITFALLS.md)                                                                                                                                  | Tailwind·Query·Next·Zod·MSW를 처음 건드릴 때         |
| 4    | [INPUT-UX.md](INPUT-UX.md)                                                                                                                                  | 폼·시트·키패드를 만들 때                             |
| 5    | [AGENT-CHECKLIST.md](AGENT-CHECKLIST.md)                                                                                                                    | PR 올리기 전 (에이전트가 자주 하는 실수 + 셀프 체크) |
| 참고 | [COMPONENTS](COMPONENTS.md) · [TYPESCRIPT](TYPESCRIPT.md) · [NEXTJS](NEXTJS.md) · [LIBRARIES](LIBRARIES.md) · [TESTING](TESTING.md) · [BACKEND](BACKEND.md) | 해당 영역의 프로젝트 결정만 짧게 정리                |

## 도구가 강제하는 것

위반하면 `pnpm lint` / `pnpm typecheck` / `pnpm format:check`(커밋 전 `pnpm check`)가 실패해요. 이 규칙들은 다시 설명하지 않아요.

| 규칙                                                       | 도구                                       | 위반 예                                    |
| ---------------------------------------------------------- | ------------------------------------------ | ------------------------------------------ |
| FSD 단방향 import (`app→widgets→features→entities→shared`) | ESLint `no-restricted-imports`             | `entities`에서 `@/features/...` import     |
| 다른 슬라이스는 `index.ts`로만                             | 같은 규칙의 deep import 패턴               | `@/features/add-sale/ui/AddSaleForm`       |
| `any` 금지, `!` 금지                                       | `no-explicit-any`, `no-non-null-assertion` | `data!.items`                              |
| `enum` 금지                                                | `no-restricted-syntax`                     | `enum Unit { Kg }` → `as const` + `z.enum` |
| `type`만 사용 (`interface` 금지)                           | `consistent-type-definitions`              | `interface Props {}`                       |
| 타입 import는 `import { type X }`                          | `consistent-type-imports`                  | 값 import에 타입 섞기                      |
| import 순서 (외부 → `@chagok/*` → `@/레이어` → 상대)       | `simple-import-sort`                       | 상대 경로를 위에 둠                        |
| default export 금지 (Next 파일 규약·설정 파일 제외)        | `no-restricted-exports`                    | `export default function Button`           |
| 배열 인덱스 접근은 `undefined` 포함                        | `tsc` (`noUncheckedIndexedAccess`)         | `items[0].name`                            |
| Tailwind 클래스 순서, 큰따옴표, 세미콜론, 줄 너비 100      | Prettier (+ `prettier-plugin-tailwindcss`) | 클래스를 손으로 정렬                       |
| 훅 규칙, `next/image`·`next/link` 사용, 접근성 기본 규칙   | `eslint-config-next`                       | `<a href="/sales">`                        |

도구 설정 위치: Prettier는 루트 `.prettierrc.json`, ESLint는 `apps/web/eslint.config.mjs`와 `packages/contracts/eslint.config.mjs`(컨벤션 규칙 블록을 같게 유지), TypeScript는 `tsconfig.base.json`, 커밋 전 검사는 `lint-staged.config.mjs`.

## 도구가 못 잡는 것 (이 문서들이 맡아요)

- 영업일이 UTC로 계산되는지, 금액에 소수가 섞이는지 → [DOMAIN](DOMAIN.md)
- `Button`을 또 만드는지, 서버 데이터를 Zustand에 복사하는지 → [AGENT-CHECKLIST](AGENT-CHECKLIST.md)
- 코드가 `entities`인지 `features`인지 `widgets`인지 → [PLACEMENT](PLACEMENT.md)
- 로딩·빈·에러·마감 상태를 빠뜨렸는지 → [AGENT-CHECKLIST](AGENT-CHECKLIST.md)

## 우선순위

1. [AGENTS.md](../../AGENTS.md) 불변 규칙
2. [DECISIONS.md](../design/DECISIONS.md) (제품·디자인), [API-SPEC](../api/API-SPEC.md) · [DATA-MODEL](../architecture/DATA-MODEL.md) (계약)
3. 이 `docs/conventions/`
4. 파일 하나 안의 기존 스타일 (위와 충돌하지 않을 때만)

## 규칙 바꾸기

- 문서와 도구 설정(ESLint·Prettier)을 **같은 PR**에서 바꿔요.
- 새 규칙은 먼저 도구로 강제할 수 있는지 봐요. 가능하면 위 표에 한 줄을 더하고 문서에는 길게 쓰지 않아요.
- `eslint-disable`이 불가피하면 이유를 한 줄 주석으로 남겨요.
