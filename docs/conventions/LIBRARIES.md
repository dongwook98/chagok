# 라이브러리 규칙

버전은 `apps/web/package.json` 기준이에요. TanStack Query는 [QUERY](QUERY.md), 상태 배치는 [STATE](STATE.md), 함정은 [PITFALLS](PITFALLS.md)에 있어요.

## 1. 무엇을 쓰나

| 필요        | 쓰는 것                                         | 쓰지 않는 것                              |
| ----------- | ----------------------------------------------- | ----------------------------------------- |
| 서버 데이터 | TanStack Query 5                                | SWR, `useEffect` + `fetch`, Server Action |
| UI 상태     | Zustand 5                                       | Redux, Context로 만든 전역 스토어         |
| 폼          | React Hook Form 7 + `zodResolver`               | 직접 만든 `useState` 폼, Formik           |
| 검증·타입   | Zod 4 (`packages/contracts`에만)                | Yup, 수동 `typeof` 검증                   |
| 스타일      | Tailwind 4 + `cn()`                             | CSS 모듈, styled-components, `@apply`     |
| UI 부품     | shadcn/ui (필요할 때 한 개씩 복사)              | MUI, Chakra 등 통째로 설치하는 UI 키트    |
| 아이콘      | lucide-react                                    | 다른 아이콘 세트, 이모지                  |
| 차트        | Recharts (shadcn `chart`)                       | Chart.js, D3 직접                         |
| 날짜        | `Intl` + `shared/lib/date`                      | dayjs, date-fns, moment                   |
| API 모킹    | MSW 2                                           | json-server, 하드코딩 목업                |
| 테스트      | Vitest + Testing Library + MSW                  | Jest, Enzyme                              |
| 에러 경계   | react-error-boundary (`AsyncBoundary` 안에서만) | 직접 만든 클래스 ErrorBoundary            |

## 2. 새 라이브러리 추가

- 위 표로 안 되는 이유를 PR에 적어요. 표에 한 줄을 추가해요.
- `engines`가 Node 20.10에서 돌아가는지 확인해요 (설치 후 `pnpm verify:full`).
- 번들 영향이 크면(50KB gzip 이상) `next/dynamic` lazy 로드 계획을 같이 적어요.
- 기능 하나를 위해 큰 라이브러리를 넣지 않아요. 20줄 이하로 직접 쓸 수 있으면 `shared/lib`에 써요.

## 3. Zustand

- 규칙은 [STATE 4](STATE.md#4-zustand). `create<State>()(…)` 커리 형태, selector 구독, `persist` 금지.

## 4. React Hook Form

- 검증은 `zodResolver` + contracts 스키마. 문구는 스키마 `error`에 UX-WRITING `VAL.*`를 넣어요.
- 타입: `useForm<z.input<typeof S>, unknown, z.output<typeof S>>` — 필드 값은 input, `onSubmit` 값은 output.
- 일반 입력은 `register`, 커스텀 입력(`NumberKeypad`, 세그먼트)에만 `Controller`. 금액은 폼 상태에 `number`로 ([DOMAIN](DOMAIN.md)).
- 서버 `VALIDATION_ERROR.details`는 `setError`로 필드에 연결해요 ([INPUT-UX](INPUT-UX.md)).
- 폼 값에서 나오는 표시는 `useWatch`로 렌더 중 계산해요.
- 제출 중 버튼은 mutation `isPending`으로 막아요 (`formState.isSubmitting`과 섞지 않아요).

## 5. Zod

- 스키마는 `packages/contracts`에만. 응답 파싱은 `shared/api`에서. 오류 메시지는 해요체. 문법은 [PITFALLS](PITFALLS.md).
- 한도는 contracts에서 한 번만 정해요 (`WonSchema`: 0 이상 정수, ≤ 9,999,999,999).

## 6. MSW

| 무엇               | 위치                                                                         |
| ------------------ | ---------------------------------------------------------------------------- |
| 핸들러             | `shared/mocks/handlers/<resource>.ts`                                        |
| 메모리 DB·시드     | `shared/mocks/db.ts`, `seed.ts` (약 30일치 카페)                             |
| 목업 API 서버      | `http-server.ts` (`createMockServer`), 실행기 `apps/web/scripts/mock-api.ts` |
| 테스트 서버        | 테스트 파일에서 `setupServer` (`msw/node`)                                   |
| 테스트 데이터 빌더 | `shared/mocks/builders.ts` (`buildSale({ cash: 30000 })`)                    |

- `http` + `HttpResponse`, 요청은 contracts로 `safeParse`, 응답은 API-SPEC envelope, 지연 300~600ms, 오류 시뮬레이션은 `?__error=<CODE>` ([API-SPEC](../api/API-SPEC.md#m1-msw-구현-메모)).
- 서비스 워커(`setupWorker`)와 `public/mockServiceWorker.js`는 쓰지 않아요 ([RENDERING 1.1](RENDERING.md#11-목업-api-서버-2026-12-18-결정)).

## 7. Tailwind · shadcn · Lucide · Recharts

- 임의값 금지, `@apply` 금지, 모바일 우선(`md:` `lg:`로 확장). 토큰은 `globals.css` 기준 ([COLOR-TYPOGRAPHY](../design/COLOR-TYPOGRAPHY.md)).
- **shadcn은 처음 필요할 때 한 컴포넌트씩**: `pnpm --filter @chagok/web dlx shadcn@latest add <name>` → PascalCase 파일 → 차곡 토큰으로 재정의 → named export, `forwardRef`는 ref prop으로 → `shared/ui/index.ts`와 [COMPONENT-GUIDE](../design/COMPONENT-GUIDE.md) 갱신 → 접근성 확인·테스트.
- Lucide는 개별 named import (`import { Plus } from "lucide-react"`).
- Recharts는 첫 차트를 만들 때 shadcn `chart`로 추가해요. 색은 토큰 CSS 변수만, 값은 텍스트로도 제공해요. `shared/ui`에 섞지 않고 별도 세그먼트 `shared/chart`(`index.ts`)로 둬요. lint가 `shared/ui/chart` 같은 하위 경로 import를 막아요.
