# 렌더링 규칙 (CSR · SSR · SSG)

Next 16.5 App Router 기준이에요. 코드를 쓰기 전에 `apps/web/node_modules/next/dist/docs/app/`를 읽어요. 알던 것과 다른 점(`params` Promise, `proxy.ts`, `error.tsx`의 `retry`)은 [PITFALLS](PITFALLS.md)에 있어요.

## 1. 라우트별 방식

차곡은 로그인한 사장님 한 명의 데이터만 보여주는 앱이에요. 검색 노출이 필요한 페이지가 없어서 **앱 화면은 CSR**이 기본이에요.

| 라우트                                                                | 방식                                 | 이유                                                       |
| --------------------------------------------------------------------- | ------------------------------------ | ---------------------------------------------------------- |
| `/login` `/signup`                                                    | 정적 셸(SSG) + 클라이언트 폼         | 사용자별 데이터 없음                                       |
| `/dashboard` `/sales` `/expenses` `/inventory` `/closing` `/settings` | 정적 셸 + **클라이언트 Query (CSR)** | 사용자별 데이터, 입력 즉시 갱신, M1은 MSW(브라우저)만 있음 |
| `/design` (개발 전용)                                                 | 정적, 프로덕션은 `notFound()`        |                                                            |
| `not-found`                                                           | 정적                                 |                                                            |

- **M1에서는 SSR 데이터 패칭을 하지 않아요.** 서버 컴포넌트가 `/api/v1`을 `fetch`하지 않고, Server Action·Route Handler도 쓰지 않아요. MSW가 브라우저에만 있어서 서버에서 부르면 실제 서버가 없어요.
- `export const dynamic`·`revalidate`·`generateStaticParams`를 쓰지 않아요. 라우트에 동적 데이터가 없어서 Next가 알아서 정적으로 만들어요.
- **M2 이후 다시 정해요.** 실제 API가 생기면 대시보드 첫 화면만 서버 prefetch(`HydrationBoundary`)를 검토해요. 그때 이 표를 먼저 고쳐요.

### 1.1 왜 M1은 서버에서 데이터를 부르지 않나 (2026-12-18 결정)

"MSW를 서버(Node)에서도 켜면 Suspense 쿼리를 서버에서 불러도 되지 않나"를 검토했고, M1에서는 하지 않기로 했어요.

| 문제                    | 내용                                                                                                                           | `HydrationBoundary`로 풀리나   |
| ----------------------- | ------------------------------------------------------------------------------------------------------------------------------ | ------------------------------ |
| 목업 DB가 둘로 나뉨     | 브라우저 MSW와 서버 MSW가 각자 메모리 DB를 가져요. 브라우저에서 추가한 매출이 서버 DB에는 없어서, 새로고침하면 숫자가 달라져요 | 아니요                         |
| 서버 데이터가 안 넘어감 | 서버가 불러온 값이 브라우저 캐시로 넘어가지 않으면 다시 요청하고, 값이 다르면 hydration 불일치가 나요                          | **예** (dehydrate → 캐시 주입) |
| 서버 요청 준비          | 서버에서는 상대 주소(`/api/v1`)를 못 써서 절대 주소가 필요하고, 로그인 쿠키를 요청마다 넘겨야 해요 (라우트가 동적이 돼요)      | 아니요                         |
| Next 서버 + MSW 연동    | `instrumentation.ts`에서 켜야 하고, 개발 중 다시 불러올 때 핸들러 중복 등 손볼 곳이 생겨요                                     | 아니요                         |

- **M1 결정**: MSW는 브라우저에서만 켜요. Suspense 쿼리는 세션 확인 뒤에만 그려서 서버에서 실행되지 않게 해요 ([4](#4-인증-가드)).
- **SSR을 미리 해 보고 싶다면**: MSW 대신 Next 라우트 핸들러(`app/api/v1/...`)로 가짜 백엔드를 만들어 DB를 하나로 둬요. 그 위에 서버 prefetch + `HydrationBoundary`를 얹으면 위 표의 1·2번이 풀려요 (3번 쿠키 전달은 남아요).
- **M2**: 실제 API가 생기면 DB가 하나라 1번이 사라져요. 인증은 `proxy.ts`가 맡고, 대시보드처럼 첫 화면이 중요한 곳부터 prefetch + `HydrationBoundary`를 도입해요.

## 2. 서버/클라이언트 컴포넌트 경계

- `page.tsx`·`layout.tsx`는 **서버 컴포넌트**로 둬요. `"use client"`를 붙이지 않아요.
- `"use client"`는 도메인 **화면 컴포넌트(`XxxScreen`)** 와 `app/providers.tsx`에 붙여요. 화면 아래 컴포넌트들은 자동으로 클라이언트가 되니 다시 붙이지 않아요.
- 예외: 상태·이벤트가 없는 공용 UI(`Card`, `Amount`)는 `"use client"` 없이 둬서 어디서나 쓸 수 있게 해요.
- 서버 컴포넌트에 넘기는 props는 직렬화 가능한 값만 (함수·`Date`·클래스 인스턴스 금지).

```tsx
// app/(app)/sales/page.tsx — 서버 컴포넌트
import { SalesScreen } from "@/domains/sales";

export const metadata = { title: "매출" };

export default function SalesPage() {
  return <SalesScreen />;
}
```

## 3. 브라우저 전용 값

- `window`·`localStorage`·`matchMedia`·현재 시각은 렌더 중에 읽지 않아요 (정적 HTML과 첫 클라이언트 렌더가 달라져 hydration 오류가 나요). `useEffect`나 `useSyncExternalStore`로 읽어요.
- "오늘" 영업일은 `useBusinessDate()`로만 읽어요.
- **Suspense 쿼리는 서버에서 실행되면 안 돼요.** 클라이언트 컴포넌트도 서버에서 한 번 렌더되는데, 그때 `useSuspenseQuery`가 `/api/v1`을 부르면 MSW가 없어 실패해요. 그래서 `(app)` 레이아웃의 세션 가드가 `useQuery`(Suspense 아님)로 세션을 확인하고, **세션이 확인된 뒤에만** 화면(children)을 그려요. 서버에서는 세션이 pending이라 화면이 그려지지 않아요.
- 무거운 클라이언트 모듈(Recharts)은 `next/dynamic`으로 lazy 로드하고 로딩 높이를 고정해요.

## 4. 인증 가드

| 단계 | 방식                                                                                               |
| ---- | -------------------------------------------------------------------------------------------------- |
| M1   | MSW 세션. `(app)` 레이아웃의 클라이언트 세션 쿼리(`['auth','me']`)가 `UNAUTHORIZED`면 `/login`으로 |
| M2   | `proxy.ts`(`src/`)가 `(app)` 경로의 세션 쿠키를 확인. `middleware.ts`는 만들지 않아요              |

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

- 읽는 곳은 `shared/config` 한 곳이에요. 비밀 값에 `NEXT_PUBLIC_`을 붙이지 않아요. `NEXT_PUBLIC_*`는 빌드 시점에 고정돼요. 현재 키: `NEXT_PUBLIC_API_BASE_URL`(기본 `/api/v1`).
- Turbopack이 기본이에요. webpack 전용 설정을 추가하지 않아요. `@chagok/contracts`는 소스를 직접 import해요 (`transpilePackages`).
- 폰트는 `layout.tsx`의 Pretendard CDN `<link>`(버전 고정)예요. `next/font` 전환은 별도 PR로 논의해요.
- MSW는 개발에서만 켜요 (`isMockingEnabled`).
