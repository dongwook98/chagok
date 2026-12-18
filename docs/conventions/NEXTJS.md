# Next.js 컨벤션

Next.js **16.5** App Router 기준이에요. 이 버전은 기존 지식과 다른 점이 있어서, 코드를 쓰기 전에 `apps/web/node_modules/next/dist/docs/`의 해당 문서를 읽어요 ([apps/web/AGENTS.md](../../apps/web/AGENTS.md)). 이 문서의 내용은 그 문서로 확인한 거예요.

## 1. 라우트 구조

- 라우트 파일은 `apps/web/src/app/`에만 둬요. **`app/`은 얇게**: `page.tsx`는 widgets/features를 조합하는 것만 해요. 로직·UI는 아래 레이어에 둬요. (AGENTS.md)
- 라우트 그룹 `(auth)` `(app)`을 써요 ([ARCHITECTURE 3.2](../architecture/ARCHITECTURE.md)). 그룹 폴더는 URL에 영향이 없고, 레이아웃·가드를 나누는 용도예요.
  - `(auth)`: `/login`, `/signup` (사이드바 없는 단순 레이아웃)
  - `(app)`: `/dashboard` `/sales` `/expenses` `/inventory` `/closing` `/settings` (app-shell 레이아웃)
- 폴더 이름은 `kebab-case`, URL은 소문자·영어예요.
- 라우트 폴더에는 `page.tsx`, 필요하면 `layout.tsx`, `loading.tsx`, `error.tsx`, `not-found.tsx`만 둬요. 컴포넌트를 라우트 폴더에 같이 두지 않아요 (private 폴더 `_x`도 쓰지 않고 widgets로 보내요).

```tsx
// ✅ app/(app)/sales/page.tsx
import { AppShell } from "@/widgets/app-shell";
import { SalesList } from "@/widgets/sales-list";

export default function SalesPage() {
  return (
    <AppShell title="매출">
      <SalesList />
    </AppShell>
  );
}
```

## 2. 서버 컴포넌트와 `"use client"`

- 기본은 서버 컴포넌트예요. `"use client"`는 **최소 경계**에만 붙여요.
  - `app/providers.tsx` (QueryClientProvider 등)
  - 상태·이벤트·브라우저 API가 있는 leaf 컴포넌트 (폼, 시트, 차트)
- `page.tsx`/`layout.tsx`에는 `"use client"`를 붙이지 않아요. 클라이언트가 필요하면 그 부분만 widgets/features 컴포넌트로 빼요.
- `"use client"`는 파일 맨 위 첫 줄이에요 (import보다 위).
- 서버 → 클라이언트로 넘기는 props는 직렬화 가능한 값만이에요.
- 상세: [COMPONENTS.md 5절](COMPONENTS.md#5-서버클라이언트-경계)

## 3. params · searchParams는 비동기 (Next 16)

- `params`와 `searchParams`는 **Promise**예요. 서버 컴포넌트에서는 `await`, 클라이언트 컴포넌트에서는 `React.use()`로 읽어요. 동기 접근은 쓰지 않아요.
- `PageProps<'/경로'>` / `LayoutProps<'/경로'>`는 전역 타입 헬퍼예요 (import 불필요, 타입 생성 후 사용). 경로에 라우트 그룹 폴더는 쓰지 않아요.
- `searchParams`를 읽으면 그 페이지는 요청 시점 렌더링이 돼요. 필터 같은 클라이언트 상태는 서버에서 읽지 않고 Zustand/클라이언트 훅으로 다뤄요 (M1).

```tsx
// ✅
export default async function Page(props: PageProps<"/sales/[id]">) {
  const { id } = await props.params;
  return <SaleDetail id={id} />;
}

// ❌ 동기 접근
export default function Page({ params }: { params: { id: string } }) {
  return <SaleDetail id={params.id} />;
}
```

## 4. metadata · viewport

- 정적이면 `export const metadata: Metadata`, 값이 동적이면 `generateMetadata`를 써요. `viewport`/`themeColor`는 `export const viewport: Viewport`로 따로 내보내요.
- 루트 `layout.tsx`에 사이트 기본값(제목 "차곡", 설명)을 두고, 라우트별로는 `title`만 덮어써요.
- `metadata`·`generateMetadata`는 서버 컴포넌트에서만 가능해요 (`"use client"` 파일 불가).
- 매니페스트·아이콘은 파일 규약을 써요 (`app/manifest.ts`, `icon.svg`, `apple-icon.png`, `favicon.ico`).

## 5. loading · error · not-found

| 파일               | 규칙                                                                                                                                                                                  |
| ------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `loading.tsx`      | 라우트 로딩 UI. `LoadingState`를 써요. 영역 높이를 고정해요                                                                                                                           |
| `error.tsx`        | `"use client"` 필수. `ErrorState`를 쓰고 "다시 시도"는 **`retry()`** (Next 16.5: 다시 가져오고 렌더). `reset()`은 다시 가져오지 않고 에러 상태만 비워요. 특별한 이유가 없으면 `retry` |
| `not-found.tsx`    | 없는 경로·`notFound()` 호출 시. 대시보드로 돌아가는 링크를 줘요                                                                                                                       |
| `global-error.tsx` | 루트 레이아웃 오류용. `<html>`·`<body>`를 직접 그려요                                                                                                                                 |

- `error` prop은 `unknown`이에요. 메시지를 쓰려면 `instanceof Error`로 좁혀요. 프로덕션에서는 서버 오류 메시지가 가려져요 (`digest`로 서버 로그와 대응).
- 쿼리 오류는 `error.tsx`까지 올리지 않고 **컴포넌트 안에서 `ErrorState`로** 처리해요 (TanStack Query `isError`). `error.tsx`는 예기치 못한 렌더 오류용 안전망이에요.

## 6. 인증 가드

| 단계 | 방식                                                                                                                                                      |
| ---- | --------------------------------------------------------------------------------------------------------------------------------------------------------- |
| M1   | MSW mock 세션. 쿠키 플래그로 로그인 상태를 표시하고, 가드는 클라이언트(`(app)` 레이아웃의 세션 쿼리)에서 해요                                             |
| M2   | **`proxy.ts`** (Next 16에서 `middleware.ts`를 대체해요). 프로젝트 루트(`src/`와 같은 레벨)에 두고 `(app)` 경로에서 세션 쿠키가 없으면 `/login`으로 보내요 |

- `middleware.ts`는 만들지 않아요 (deprecated, `proxy`로 이름이 바뀌었어요).
- `proxy.ts`는 `export function proxy(request)` (이름 있는 export 또는 default)와 선택적 `config.matcher`를 내보내요. `matcher`로 `_next/static`, `_next/image`, 정적 파일을 제외해요.
- `proxy.ts`는 파일 규약 파일이라 default export가 필요하면 `DEFAULT_EXPORT_ALLOWED`에 추가해요 (named `proxy`를 쓰면 필요 없어요).
- 프록시는 렌더 코드와 분리돼 실행돼요. 공유 모듈·전역 값에 의존하지 않고, 정보 전달은 쿠키·헤더·리다이렉트로 해요.

## 7. 데이터 패칭

- **M1**: 브라우저의 MSW가 `/api/v1`을 가로채므로 데이터는 **클라이언트에서 TanStack Query**로 가져와요. 서버 컴포넌트에서 `fetch`로 `/api/v1`을 부르지 않아요 (서버에는 MSW가 없어요).
- **M2**: 서버 패칭·prefetch(서버에서 미리 가져와 hydrate)를 쓸지는 M2에서 결정해요. 그때까지 서버 컴포넌트는 데이터 패칭을 하지 않아요.
- 변경(mutation)은 `useMutation`이에요. Server Action은 M1에서 쓰지 않아요.
- 쿼리·mutation 작성법은 [LIBRARIES.md](LIBRARIES.md#tanstack-query).

## 8. 내비게이션

- 내부 이동은 `next/link`의 `Link`, 클라이언트에서 코드로 이동할 때는 `next/navigation`의 `useRouter`를 써요. `<a href>`로 내부 경로를 가리키지 않아요.
- 서버에서 리다이렉트는 `redirect()`, 404는 `notFound()` (둘 다 `next/navigation`).
- 현재 경로 확인은 `usePathname()` (클라이언트). 메뉴의 현재 항목에 `aria-current="page"`를 달아요.
- `next/router`(pages router)는 쓰지 않아요.

## 9. 이미지 · 폰트 · 아이콘

- 이미지는 `next/image`의 `Image`를 써요. 크기(`width`/`height`) 또는 `fill`과 `alt`를 항상 지정해요. 장식이면 `alt=""`.
- 브랜드 파일은 `apps/web/public/brand/`에 있어요 (원본 수정 금지, `scripts/generate-brand.mjs`로 생성).
- **폰트**: 현재는 `app/layout.tsx`의 `<link>`로 **Pretendard CDN**(jsDelivr, 버전 고정)을 불러와요. `next/font`로 바꾸는 것은 별도 PR로 논의해요. 폰트 패밀리는 토큰(`globals.css`)만 참조해요.
- 아이콘은 Lucide 선 아이콘만 써요 ([LIBRARIES.md](LIBRARIES.md#lucide)).

## 10. 환경변수

- 브라우저에 노출해도 되는 값만 `NEXT_PUBLIC_` 접두를 붙여요. 비밀 값(DB URL, 세션 키)은 절대 붙이지 않아요.
- 읽는 곳은 `shared/config` 한 곳이에요. 컴포넌트에서 `process.env.X`를 직접 읽지 않아요. (예외: `process.env.NODE_ENV` 분기)
- `NEXT_PUBLIC_*`는 **빌드 시점에 값이 박혀요**. 배포 후 바꾸려면 다시 빌드해야 해요.
- `.env*`는 커밋하지 않아요. 필요한 키는 `.env.example`에 값 없이 적어요.
- 현재 키: `NEXT_PUBLIC_API_BASE_URL` (기본 `/api/v1`).

## 11. 개발 전용 라우트

- `/design`(디자인 쇼케이스)은 개발 전용이에요. 페이지에서 `process.env.NODE_ENV === "production"`이면 `notFound()`를 호출해요.
- 개발 전용 라우트를 새로 만들 때도 같은 방식으로 프로덕션에서 막고, 내비게이션에는 노출하지 않아요.
- MSW도 개발 환경에서만 켜요 (`shared/mocks`의 `isMockingEnabled`).

## 12. 빌드 · 번들러

- 개발·빌드 모두 **Turbopack**이 기본이에요 (`next dev`, `next build`). webpack 전용 설정을 추가하지 않아요.
- `@chagok/contracts`는 빌드 없이 소스를 직접 import 해요 (`next.config.ts`의 `transpilePackages`).
- 타입 생성(`PageProps` 등)은 `next dev`/`next build`가 해요. CI에서 타입 검사만 돌릴 때는 `next typegen && tsc --noEmit`이 필요할 수 있어요.
