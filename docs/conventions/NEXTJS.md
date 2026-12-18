# Next.js 결정

16.5 App Router 기준이에요. 알던 것과 다른 점(`params` Promise, `proxy.ts`, `error.tsx`의 `retry`)은 [PITFALLS 5](PITFALLS.md#5-next-16은-알던-것과-달라요)에 있어요. 코드를 쓰기 전에 `apps/web/node_modules/next/dist/docs/app/`를 읽어요.

## 1. 라우트

- `app/`에는 라우트 파일만 두고 `page.tsx`는 위젯을 배치만 해요 ([PLACEMENT](PLACEMENT.md)). 컴포넌트를 라우트 폴더에 같이 두지 않아요 (`_private` 폴더도 쓰지 않아요).
- 라우트 그룹: `(auth)` = `/login` `/signup` (사이드바 없음), `(app)` = `/dashboard` `/sales` `/expenses` `/inventory` `/closing` `/settings` (`app-shell`). 지금은 그룹 없이 평평하고, 4단계에서 폴더만 옮겨요.
- 라우트 폴더에는 `page` `layout` `loading` `error` `not-found`만 둬요.

```tsx
// app/(app)/sales/page.tsx
export default function SalesPage() {
  return (
    <AppShell title="매출">
      <SalesList />
    </AppShell>
  );
}
```

## 2. 서버/클라이언트

- `page.tsx`·`layout.tsx`는 서버 컴포넌트예요. `"use client"`는 `providers.tsx`와 상호작용 리프에만 ([PITFALLS 3](PITFALLS.md#3-use-client-경계)).
- **M1 데이터는 모두 클라이언트 Query예요.** 서버 컴포넌트는 `/api/v1`을 `fetch`하지 않고, Server Action도 쓰지 않아요. 서버 prefetch는 M2에서 정해요.
- `metadata`는 루트 `layout.tsx`에 기본값(제목 "차곡")을 두고 라우트에서는 `title`만 덮어써요. `viewport`는 따로 export해요.

## 3. 오류 화면의 역할

- 쿼리 오류는 컴포넌트 안에서 `ErrorState`로 처리해요 (`isError`). `error.tsx`는 예기치 못한 렌더 오류 안전망이고, 다시 시도는 `retry()`예요.
- `not-found.tsx`는 대시보드로 돌아가는 링크를 줘요.

## 4. 인증 가드

| 단계 | 방식                                                                                                    |
| ---- | ------------------------------------------------------------------------------------------------------- |
| M1   | MSW 세션. `(app)` 레이아웃의 클라이언트 세션 쿼리(`['auth','me']`)가 `UNAUTHORIZED`면 `/login`으로      |
| M2   | `proxy.ts`(루트, `src/`와 같은 레벨)가 `(app)` 경로의 세션 쿠키를 확인. `middleware.ts`는 만들지 않아요 |

`proxy`는 렌더 코드와 분리돼 실행돼서 공유 모듈·전역 값에 기대지 않고, 정보는 쿠키·헤더·리다이렉트로 전달해요. named export `proxy`를 쓰면 default export 예외가 필요 없어요.

## 5. 환경변수·빌드

- 읽는 곳은 `shared/config` 한 곳이에요 (`process.env.NODE_ENV` 분기 제외). 비밀 값에 `NEXT_PUBLIC_`을 붙이지 않아요. `NEXT_PUBLIC_*`는 **빌드 시점에 고정**돼요. 현재 키: `NEXT_PUBLIC_API_BASE_URL`(기본 `/api/v1`).
- Turbopack이 기본이에요. webpack 전용 설정을 추가하지 않아요. `@chagok/contracts`는 빌드 없이 소스를 직접 import해요 (`transpilePackages`).
- 폰트는 `layout.tsx`의 Pretendard CDN `<link>`(버전 고정)예요. `next/font` 전환은 별도 PR로 논의해요.
- 개발 전용 라우트(`/design`)는 프로덕션에서 `notFound()`이고 내비게이션에 노출하지 않아요. MSW도 개발에서만 켜요 (`isMockingEnabled`).
- CI에서 타입 검사만 돌릴 때는 `next typegen && tsc --noEmit`이 필요할 수 있어요.
