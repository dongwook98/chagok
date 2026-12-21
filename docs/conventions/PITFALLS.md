# 스택 함정

설치된 버전(next 16.5, react 19.3, @tanstack/react-query 5.108, zod 4.6, tailwind-merge 3.7, msw 2.15)에서 직접 확인한 것만 적어요. 각 항목은 **증상 / 원인 / 규칙**이에요. recharts 3.11도 첫 차트(대시보드)에서 확인했어요 (아래 10).

## 1. tailwind-merge가 커스텀 토큰을 오해해요

- **증상** `cn("text-body", "text-text-sub")`가 `text-text-sub`만 남겨요. 버튼 글자 크기나 색이 사라져요 (PR #14에서 `Button` 글자색 소실로 한 번 났어요).
- **원인** tailwind-merge는 `text-*`가 색인지 크기인지 모르고, 모르는 이름(`body`, `label`)을 색으로 봐서 같은 그룹의 다른 `text-*`를 지워요.
- **규칙** `globals.css`의 `--text-*` 타입 스케일은 `shared/lib/cn.ts`의 `FONT_SIZE_TOKENS`와 같아야 해요. `cn.test.ts`가 CSS와 배열을 비교해서 어긋나면 실패해요. 스케일을 바꾸면 둘 다 고쳐요.
- **반대 방향도 있어요.** 아직 등록하지 않은 커스텀 토큰은 _그룹에 안 묶여서_ 충돌이 해결되지 않아요. 확인: `twMerge("rounded-control rounded-card")` → 둘 다 남음, `duration-fast duration-base`, `shadow-overlay shadow-sm`도 둘 다 남음. 그래서 `Button`의 `rounded-control`을 `className="rounded-card"`로 **덮어쓸 수 없어요** (CSS 순서가 결정해요).
- **새 토큰을 `@theme`에 추가할 때** `twMerge("새토큰 기존토큰")`을 돌려서 (a) 다른 그룹의 클래스를 지우지 않는지, (b) 같은 그룹이면 서로 덮어쓰는지 확인하고, 필요하면 `extendTailwindMerge`에 등록한 뒤 `cn.test.ts`에 케이스를 더해요. 덮어쓰기에 의존하지 않는 쪽(variants 맵 + 필요한 prop)이 더 안전해요.

## 2. barrel에 무거운 모듈을 넣지 않아요

- **증상** 차트를 쓰지 않는 `/sales`의 번들에 Recharts가 포함될 수 있어요.
- **원인** `shared/ui/index.ts`는 모든 UI를 모은 barrel이에요. Next 문서(`guides/local-development.md`)는 barrel을 빌드를 느리게 하는 원인으로 꼽고, `optimizePackageImports`는 **설치된 패키지**용이라 우리 로컬 barrel에는 적용되지 않아요. 로컬 barrel이 얼마나 tree-shake되는지는 확인하지 못했어서 **예방 차원의 규칙**으로 둬요.
- **규칙** 차트·에디터처럼 무겁거나 브라우저 전용 모듈은 `shared/ui/index.ts`에서 export하지 않아요. 별도 세그먼트 `shared/chart/index.ts`로 두고 (lint가 `shared/ui/chart` 하위 경로 import를 막아요), 쓰는 컴포넌트(`domains/dashboard`의 `SalesTrendChart`)가 `next/dynamic`으로 불러와요.
- `dynamic(..., { ssr: false })`는 **Client Component 안에서만** 동작해요 (Next 문서 `lazy-loading.md`). 그 컴포넌트 파일에 `"use client"`를 붙여요.
- **확인함** (recharts 3.11, Node >=18, React 19 peer 허용, 당시 Node 20.10에서 설치·빌드·테스트 통과): 차트는 `dynamic(..., { ssr: false })`라서 서버 HTML에는 고정 높이의 로딩 자리만 있어요. `next build`는 라우트별 크기를 더 이상 출력하지 않아서, 대신 빌드 산출물로 확인했어요: Recharts 청크(약 370KB, 압축 전)는 `/dashboard`의 `react-loadable-manifest.json`에만 있고 다른 라우트의 client reference manifest에는 없어요.

## 3. `"use client"` 경계

- **증상** "Functions cannot be passed directly to Client Components" 오류, 서버 컴포넌트에서 `useQuery`·`useStore` 호출 오류.
- **규칙**
  - `"use client"`는 `app/providers.tsx`와 상호작용이 있는 **리프**(폼, 시트, 차트, 스토어를 읽는 컴포넌트)에만 붙여요. `page.tsx`·`layout.tsx`는 서버 컴포넌트로 둬요.
  - 서버 컴포넌트가 클라이언트 컴포넌트에 넘기는 props는 직렬화되는 값만이에요 (함수 금지). 콜백이 필요하면 그 컴포넌트를 통째로 클라이언트로 만들어요.
  - TanStack Query·Zustand·RHF 훅은 클라이언트 파일에서만 써요. `domains/*/api`의 `queryOptions`(순수 객체)는 어디서든 import해도 돼요.
  - 서버 컴포넌트는 `fetch`를 직접 부르지 않아요. `page.tsx`에서 `getServerQueryClient()`로 prefetch하고 `HydrationBoundary`로 넘겨요 ([RENDERING 1](RENDERING.md#1-라우트별-방식)). API는 목업 서버가 응답해서 서버에서도 닿아요.

## 4. TanStack Query 기본값은 차곡에 맞지 않아요

- **증상** 404·409 응답을 3번(1초→2초→4초 간격) 재시도해서 오류 화면이 7초 뒤에 떠요. 입력 직후 대시보드가 이전 값을 보여줘요.
- **원인** 5.108의 기본 `retry`는 브라우저에서 3, `staleTime`은 0, `gcTime`은 5분이에요 (`retryer.js`, `removable.js`로 확인). mutation의 기본은 재시도 없음이에요.
- **규칙** 기본값은 `shared/api`의 `makeQueryClient` **한 곳**(브라우저는 `app/providers.tsx`가 `getQueryClient()`로, 서버는 `getServerQueryClient()`로 사용)에서 정하고, 리소스별 예외만 `queryOptions`에 이유와 함께 적어요 (첫 화면을 구현할 때 같이 만들어요).

| 항목                                                     | 값                                                                            | 이유                                                                                                                                          |
| -------------------------------------------------------- | ----------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------- |
| `retry`                                                  | `(count, err) => !(err instanceof ApiError && err.status < 500) && count < 2` | 4xx는 다시 해도 같아요. 네트워크·5xx만 2번                                                                                                    |
| `staleTime` (기본)                                       | `30_000`                                                                      | 서버에서 hydrate한 데이터를 바로 다시 받지 않아요                                                                                             |
| mutation `retry`                                         | `0`                                                                           | 매출·지출 POST를 자동 재시도하면 **중복 저장**돼요                                                                                            |
| `['dashboard', date, …]`                                 | `staleTime: 30_000`, `refetchOnWindowFocus: true`                             | 입력·마감 mutation이 invalidate하고, 탭에 돌아오면 30초가 지났을 때 최신으로 받아요 ([DASHBOARD 3](../screens/DASHBOARD.md#3-데이터))         |
| 목록 (`sales` `expenses` `inventory-items` `activities`) | `staleTime: 30_000`                                                           | 화면 전환마다 재요청하지 않되, 입력 후엔 invalidate가 갱신                                                                                    |
| `['closings', date]`                                     | `staleTime: 5_000`                                                            | 다른 탭에서 마감했을 수 있어서 마운트마다 확인해요 ([DOMAIN 5](DOMAIN.md#5-마감한-날은-두-겹으로-막아요)). 5초는 hydrate 직후 재요청만 막아요 |
| `['expense-categories']`, `['store']`                    | `staleTime: 300_000`                                                          | 설정에서만 바뀌고, 바꾸면 invalidate해요                                                                                                      |

- invalidate는 `xxxKeys.all` prefix 단위로 해요. 어떤 mutation이 무엇을 비우는지는 [ARCHITECTURE 5.2](../architecture/ARCHITECTURE.md#52-mutation--무효화)가 기준이에요.
- **`staleTime`이 0이면 hydrate한 데이터를 클라이언트가 마운트 직후 다시 받아요.** 서버 prefetch를 쓰니 기본 `staleTime`은 0보다 커야 해요 (위 30초). 늘 최신이어야 하는 쿼리(`closings`)도 0 대신 몇 초로 둬요 (0이면 hydrate 직후 한 번 더 요청해요, #68). 화면마다 확인하는 방법은 [CONTRIBUTING](../CONTRIBUTING.md)의 "서버 prefetch 확인"이에요.
- 낙관적 업데이트는 써도 돼요 (정책은 [QUERY](QUERY.md)의 "낙관적 업데이트"). 단 서버가 계산하는 집계(대시보드 합계, 월 누적, 마감 `cashExpected`·차액)는 낙관적으로 바꾸지 않고 invalidate해요.

## 5. Next 16은 알던 것과 달라요

코드를 쓰기 전에 `apps/web/node_modules/next/dist/docs/app/`의 해당 문서를 읽어요 (`apps/web/AGENTS.md`). 확인한 차이:

| 항목                    | 16.5에서                                                                                                |
| ----------------------- | ------------------------------------------------------------------------------------------------------- |
| `params` `searchParams` | **Promise**예요. `const { slug } = await params`. 클라이언트에선 `use(params)`                          |
| `middleware.ts`         | deprecated. **`proxy.ts`** (프로젝트 루트, `export function proxy(request)`)                            |
| `error.tsx`             | 다시 시도 prop 이름이 **`retry`**예요 (`reset` 아님). `({ error, retry }) => … onClick={() => retry()}` |
| `metadata`·`viewport`   | 서버 컴포넌트에서만. 둘은 별도 export예요 (`viewport`에 `themeColor`)                                   |
| 개발 전용 라우트        | `/design`은 프로덕션에서 `notFound()`. 새로 만들 때 같은 방식, 내비게이션엔 노출하지 않아요             |

## 6. Zod 4 문법

- 포맷은 최상위 함수: `z.email()`, `z.iso.date()` (`z.string().email()`은 deprecated).
- 메시지는 `error` 파라미터: `z.string().min(1, { error: "이름을 입력해 주세요" })`. `message`는 옛 이름이에요.
- 객체: `z.strictObject({...})`. 오류 가공: `z.flattenError(err)`.
- **`z.infer`는 출력 타입이에요.** `.transform`·`coerce`가 있으면 폼 값(입력)과 제출 값(출력)이 달라요. React Hook Form은 `useForm<z.input<typeof S>, unknown, z.output<typeof S>>`로 써요 (`@hookform/resolvers` 7은 zod 4의 input/output을 구분해요). `coerce`는 입력이 `unknown`이 되어 폼 타입이 무너지니 **금액은 `parseWon`으로 경계에서 바꾸고 스키마엔 `coerce`를 쓰지 않아요.**
- `multipleOf(0.01)`의 동작은 [DOMAIN 4](DOMAIN.md#4-재고-수량은-소수-둘째-자리까지예요).

## 7. MSW

- **증상 1: 요청이 mock 없이 나가요.** 목업은 브라우저 서비스 워커가 아니라 별도 서버(`pnpm dev`가 같이 띄워요)라서 브라우저·서버 어디서 부르든 같은 응답을 받아요. 기다리는 게이트는 없어요. 목업 서버가 꺼져 있으면 `NETWORK` 오류예요.
- **핸들러 경로는 `*/api/v1/...`예요.** Node에서는 상대 경로 `/api/v1/...`가 매칭되지 않아요 (테스트의 `msw/node`도 같아요).
- **증상 2: 로딩 상태를 한 번도 못 봐요.** 즉시 응답하면 스켈레톤·`aria-busy` 버그가 가려져요. 핸들러는 항상 `await delay(300~600)` (API-SPEC). 테스트에서만 0으로 줄여요.
- **규칙** 핸들러는 contracts 스키마로 요청을 `safeParse`하고, 실패하면 API-SPEC의 오류 envelope(`{ error: { code, message, details } }`)을 400으로 돌려줘요. `DAY_CLOSED`·`INSUFFICIENT_STOCK` 같은 **도메인 규칙도 똑같이 구현**해서, MSW에서만 되는 동작이 UI에 새지 않게 해요. mock에서 편하자고 contracts에 없는 필드를 응답에 넣지 않아요.
- 목업 서버는 핸들러 없는 요청에 `NOT_FOUND` envelope(404)를 줘요. 테스트의 `setupServer`는 `onUnhandledRequest: "error"`예요.

## 8. React 19

- `ref`는 일반 prop이에요 (`ComponentProps<"button">`에 포함). `forwardRef`를 쓰지 않아요.
- `useActionState`·Server Action은 **쓰지 않아요.** 폼은 React Hook Form + TanStack Query mutation이에요. 두 방식을 한 화면에 섞지 않아요.
- 파생 값에 `useEffect`를 쓰지 않아요 (AGENTS.md). `useMemo`는 비싼 계산이 실제로 보일 때만이에요.

## 9. 환경

- Node 26(`devEngines`), Windows CRLF(Prettier `endOfLine: "auto"`)는 [CONTRIBUTING 환경 메모](../CONTRIBUTING.md#환경-메모)를 따라요. 의존성을 추가하기 전에 `engines`가 Node 26을 허용하는지 확인해요.

## 10. Recharts (3.11)

- **증상** 막대에 포커스를 두거나 호버하면 막대가 통째로 다시 그려져서 포커스가 사라져요.
- **원인** `Bar`의 `shape`·`XAxis`의 `tick`에 렌더마다 새로 만든 함수를 넘기면 Recharts가 다시 등록하면서 막대 DOM을 새로 만들어요. `data` 배열을 렌더마다 새로 만들어도 같아요.
- **규칙** `shape`·`tick` 함수는 모듈 수준에 고정하고, 바뀌는 값(활성 막대 등)은 context로 읽어요. `data`는 안정된 참조로 넘겨요 (`useDashboard`의 `select`가 구조 공유로 같은 값이면 같은 배열을 줘요). 키보드 접근은 기본 `accessibilityLayer` 대신 `shape` 안의 `<g tabIndex role="img" aria-label>`로 직접 만들어요 (0원인 날도 포커스돼요).
- **jsdom 테스트**: `ResizeObserver`와 `matchMedia`가 없어서 `ResponsiveContainer`가 그리지 못해요. 스텁으로 크기를 알려줘요 (`shared/chart/AmountBarChart.test.tsx`).
- **스트리밍**: 큰 Suspense 경계는 Next가 첫 flush에서 fallback만 보내고 본문을 같은 응답 뒤쪽에 이어 보내요(`<!--$?-->`). 내용은 같은 응답에 들어 있지만, 헤드리스 Chrome `--virtual-time-budget` 스크린샷은 실제 네트워크를 기다리지 않아서 로딩 상태가 찍힐 수 있어요. 스크린샷은 `--remote-debugging-port`로 실제 시간 동안 기다렸다가 찍어요.
