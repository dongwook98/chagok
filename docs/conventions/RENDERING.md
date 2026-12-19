# 렌더링 규칙 (CSR · SSR · SSG)

Next 16.5 App Router 기준이에요. 코드를 쓰기 전에 `apps/web/node_modules/next/dist/docs/app/`를 읽어요. 알던 것과 다른 점(`params` Promise, `proxy.ts`, `error.tsx`의 `retry`)은 [PITFALLS](PITFALLS.md)에 있어요.

## 1. 라우트별 방식

차곡은 로그인한 사장님 한 명의 데이터만 보여주는 앱이에요. 검색 노출은 필요 없고, **첫 화면을 데이터와 함께 빨리 보여주는 것**이 목적이에요.

| 라우트                                                                | 방식                                                                                               | 이유                                          |
| --------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------- | --------------------------------------------- |
| `/login` `/signup`                                                    | 정적(SSG) + 클라이언트 폼                                                                          | 사용자별 데이터 없음                          |
| `/dashboard` `/sales` `/expenses` `/inventory` `/closing` `/settings` | **동적 SSR**: `page.tsx`가 서버에서 prefetch → `HydrationBoundary` → 클라이언트 `useSuspenseQuery` | 사용자별 데이터, 첫 화면에 숫자가 바로 보여요 |
| `/design` (개발 전용)                                                 | 동적 SSR(health prefetch 예시), 프로덕션은 `notFound()`                                            |                                               |
| `not-found`                                                           | 정적                                                                                               |                                               |

- **화면의 Suspense 쿼리는 `page.tsx`에서 모두 prefetch해요.** prefetch하지 않은 쿼리는 서버 렌더 중에 쿠키 없이 실행돼 실패하고, 그 영역은 브라우저에서 다시 그려져요 (동작은 하지만 낭비예요).
- 서버 요청은 `API_ORIGIN`(서버 전용 env) 절대 주소로 보내고 요청 쿠키를 넘겨요. 브라우저는 같은 출처 `/api/v1`을 부르고 Next `rewrites`가 `API_ORIGIN`으로 넘겨요.
- Server Action·Route Handler로 데이터를 다루지 않아요. 데이터는 API(M1 목업 서버, M2 NestJS) 한 곳에서만 와요.
- `export const revalidate`·`generateStaticParams`는 쓰지 않아요.

```tsx
// app/(app)/sales/page.tsx — 서버 컴포넌트 (실제 예: app/design/page.tsx)
export default async function SalesPage() {
  const queryClient = await getServerQueryClient(); // @/shared/server
  await queryClient.prefetchQuery(salesQueries.list(todayRange()));
  return (
    <HydrationBoundary state={dehydrate(queryClient)}>
      <SalesScreen />
    </HydrationBoundary>
  );
}
```

**쿠키 전달 방식**: `getServerQueryClient()`(`@/shared/server`, 서버 전용, 요청마다 하나)가 `cookies()`를 읽어 요청 쿠키를 QueryClient에 담아 둬요. queryFn은 `apiFetch(path, schema, { signal, headers: getForwardHeaders(client) })`로 그 쿠키를 API 서버에 넘겨요. 쿠키를 query `meta`에 넣지 않아요. `dehydrate`가 `meta`를 HTML에 그대로 실어 쿠키가 브라우저로 새요. `@/shared/server`는 클라이언트 컴포넌트에서 import하지 않아요 (`server-only`가 빌드에서 막아요).

### 1.1 목업 API 서버 (2026-12-18 결정)

M1 목업 API는 브라우저 MSW(서비스 워커)가 아니라 **별도 목업 API 서버**예요. MSW 핸들러(`shared/mocks`)를 Node HTTP 서버로 띄워요. 구현은 `shared/mocks/http-server.ts`(`createMockServer`)와 실행기 `apps/web/scripts/mock-api.ts`예요 (`pnpm dev`가 Next 3000과 목업 서버 4000을 같이 띄워요).

검토한 방법:

| 방법                               | 문제                                                                                                                  |
| ---------------------------------- | --------------------------------------------------------------------------------------------------------------------- |
| 브라우저 MSW만 (이전 방식)         | 서버에 API가 없어서 서버 prefetch·SSR을 못 해요                                                                       |
| 브라우저 MSW + 서버 MSW 둘 다      | 목업 DB가 둘로 나뉘어 브라우저에서 추가한 매출이 서버 렌더에 안 보여요. `HydrationBoundary`로도 안 풀려요             |
| 서버 MSW만 (`instrumentation.ts`)  | 서버가 **보내는** 요청만 가로채요. 브라우저가 보내는 `/api/v1` 요청은 404예요                                         |
| `@mswjs/http-middleware`           | CJS 빌드가 ESM 의존성을 `require`해서 Node 20.10에서 실패했어요 (당시 확인, Node 26 전환 후엔 다시 확인하지 않았어요) |
| **목업 서버 직접 (`getResponse`)** | 채택. 추가 의존성 없이 핸들러 재사용, DB 하나, M2와 같은 구조 (rewrites 대상만 NestJS로 바꿔요)                       |

- 핸들러 경로는 `*/api/v1/...`로 써요. Node에서는 상대 경로(`/api/v1/...`)가 매칭되지 않아요.
- 테스트는 그대로 `msw/node`(`setupServer`)로 `fetch`를 가로채요.

## 2. 서버/클라이언트 컴포넌트 경계

- `page.tsx`·`layout.tsx`는 **서버 컴포넌트**로 둬요. `"use client"`를 붙이지 않아요.
- `"use client"`는 도메인 **화면 컴포넌트(`XxxScreen`)** 와 `app/providers.tsx`에 붙여요. 화면 아래 컴포넌트들은 자동으로 클라이언트가 되니 다시 붙이지 않아요.
- 예외: 상태·이벤트가 없는 공용 UI(`Card`, `Amount`)는 `"use client"` 없이 둬서 어디서나 쓸 수 있게 해요.
- 서버 컴포넌트에 넘기는 props는 직렬화 가능한 값만 (함수·`Date`·클래스 인스턴스 금지).

- `page.tsx`가 하는 일은 prefetch + `HydrationBoundary` + 화면 컴포넌트 하나예요 ([1](#1-라우트별-방식) 예시). 그 밖의 로직·마크업은 도메인에 둬요.

## 3. 브라우저 전용 값

- `window`·`localStorage`·`matchMedia`·현재 시각은 렌더 중에 읽지 않아요 (정적 HTML과 첫 클라이언트 렌더가 달라져 hydration 오류가 나요). `useEffect`나 `useSyncExternalStore`로 읽어요.
- "오늘" 영업일은 `useBusinessDate()`로만 읽어요.
- prefetch하지 않은 Suspense 쿼리는 서버 렌더 중에 실행돼요. 브라우저 전용 쿼리(현재 시각에 따라 바뀌는 값 등)는 `page.tsx`에서 prefetch하지 말고 해당 섹션을 `next/dynamic`(`ssr: false`)으로 불러요.
- 무거운 클라이언트 모듈(Recharts)은 `next/dynamic`으로 lazy 로드하고 로딩 높이를 고정해요.

## 4. 인증 가드

| 단계  | 방식                                                                                                                                                                                      |
| ----- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| M1·M2 | `proxy.ts`(`src/`)가 `(app)` 경로의 세션 쿠키 유무를 확인해 없으면 `/login`으로. 쿠키가 만료됐으면 API가 `UNAUTHORIZED`를 주고 클라이언트가 `/login`으로. `middleware.ts`는 만들지 않아요 |

`proxy`는 렌더 코드와 분리돼 실행돼서 공유 모듈·전역 값에 기대지 않고, 정보는 쿠키·헤더·리다이렉트로 전달해요.

## 5. 메타데이터·오류 화면

- `metadata`는 루트 `layout.tsx`에 기본값(제목 "차곡"), 라우트 `page.tsx`에서는 `title`만 덮어써요. `viewport`는 따로 export해요.
- 쿼리 오류는 섹션의 `AsyncBoundary`가 `ErrorState`로 처리해요. `error.tsx`는 경계 밖에서 난 예기치 못한 렌더 오류의 안전망이고, 다시 시도는 `retry()`예요.
- `not-found.tsx`는 대시보드로 돌아가는 링크를 줘요.

## 6. 라우트 폴더

- 라우트 그룹: `(auth)` = `/login` `/signup` (사이드바 없음), `(app)` = 나머지 6개 (`AppShell`).
- 라우트 폴더에는 `page` `layout` `loading` `error` `not-found`만 둬요. 컴포넌트는 도메인에 둬요.
- `loading.tsx`는 만들지 않아요. 로딩은 섹션별 `AsyncBoundary`가 맡아요 (라우트 전체를 하나로 막지 않아요).

## 7. 환경변수·빌드

- 읽는 곳은 `shared/config` 한 곳이에요. 비밀 값에 `NEXT_PUBLIC_`을 붙이지 않아요. `NEXT_PUBLIC_*`는 빌드 시점에 고정돼요. 현재 `NEXT_PUBLIC_*` 키는 없어요 (브라우저는 항상 같은 출처 `/api/v1`).
- Turbopack이 기본이에요. webpack 전용 설정을 추가하지 않아요. `@chagok/contracts`는 소스를 직접 import해요 (`transpilePackages`).
- 폰트는 `layout.tsx`의 Pretendard CDN `<link>`(버전 고정)예요. `next/font` 전환은 별도 PR로 논의해요.
- 목업 API 서버는 개발에서만 띄워요. 서버 전용 env `API_ORIGIN`(기본 `http://localhost:4000`)이 rewrites와 서버 fetch의 대상이에요. **rewrites 목적지는 `next build` 때 굳어져서** `API_ORIGIN`을 빌드와 실행 양쪽에 똑같이 줘야 해요. 목업 서버 포트는 `MOCK_API_PORT`(기본 4000)예요. 실제 api에 붙일 땐 `pnpm dev:full`(`API_ORIGIN=http://localhost:4001`, `AUTH_REQUIRE_SESSION=1`).
