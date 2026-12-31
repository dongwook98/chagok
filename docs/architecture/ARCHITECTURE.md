# 차곡 아키텍처

> 기준: [DECISIONS.md](../design/DECISIONS.md) · 제품 요구사항: [PRD](../product/PRD.md) · 데이터: [DATA-MODEL](DATA-MODEL.md) · API: [API-SPEC](../api/API-SPEC.md)
> 디자인 시스템: [DESIGN-SYSTEM](../design/DESIGN-SYSTEM.md)

## 1. 시스템 개요

```mermaid
flowchart LR
  subgraph Browser["브라우저"]
    Web["Next.js web<br/>(apps/web)"]
    MSW["목업 API 서버<br/>(M1: MSW 핸들러, Node)"]
  end
  API["NestJS api<br/>(apps/api, M2)"]
  DB[("PostgreSQL<br/>Prisma")]
  C["packages/contracts<br/>Zod 스키마·타입"]
  D["packages/domain<br/>비즈니스 규칙·집계·시드"]

  Web -- "/api/v1" --> MSW
  Web -. "M2: /api/v1" .-> API
  API --> DB
  Web --- C
  API --- C
  MSW --- C
  MSW --- D
  API --- D
```

| 단계 | `/api/v1` 응답 주체                                                               |
| ---- | --------------------------------------------------------------------------------- |
| M1   | 목업 API 서버 (MSW 핸들러를 Node HTTP로, 개발 전용)                               |
| M2   | NestJS + PostgreSQL. rewrites 대상(`API_ORIGIN`)만 바꿔요. 로컬은 `pnpm dev:full` |

## 2. 모노레포 구조

```
chagok/
├─ apps/web          Next.js(App Router) + TS + Tailwind, 도메인 폴더
├─ apps/api          NestJS + Prisma (M2, 업무 엔드포인트 전부 구현)
├─ packages/contracts  공유 Zod 스키마·타입 (@chagok/contracts, 소스 직접 import)
├─ packages/domain     저장소와 무관한 비즈니스 규칙 (@chagok/domain, contracts만 의존)
└─ docs/             design · product · architecture · api · exec-plans
```

```mermaid
flowchart TD
  web["apps/web"] --> domain["packages/domain"]
  api["apps/api"] --> domain
  domain --> contracts["packages/contracts"]
  web --> contracts
  api --> contracts
```

- `contracts`는 어떤 앱에도 의존하지 않아요 (외부 라이브러리는 `zod`만).
- `domain`은 `contracts`에만 의존해요 (런타임 의존성 없음). web·api를 import하지 않아요.
- `domain`에는 마감 계산·재고 조정·카테고리 중복 같은 규칙, 날짜·금액·수량 함수, 집계 참조 구현, 시드 데이터, 서버 오류 문구가 있어요. 저장소(메모리·Prisma)는 몰라요. 목업 `operations`와 api 서비스는 저장소에서 읽고 → domain 규칙을 부르고 → 저장하는 얇은 어댑터예요.
- web과 api는 서로 import하지 않아요. 계약은 contracts로, 규칙은 domain으로만 공유해요.
- Zod 스키마는 `packages/contracts`에만 둬요.

## 3. web 구조 (도메인 폴더)

```
apps/web/src/
  app/       라우트만 (얇게). providers.tsx · layout · globals.css도 여기
  domains/   도메인별 폴더 (아래 3.2). 필요한 도메인만 만들어요
  shared/    ui · lib · api · config · mocks (도메인 지식 없음)
```

### 3.1 import 규칙 (ESLint가 강제)

`apps/web/eslint.config.mjs`가 eslint-plugin-boundaries로 import 경로를 실제 파일로 해석해 판정해요. `@/…`·`./…`·`../…`·`./../..` 같은 표기 차이로 우회할 수 없어요.

1. 방향은 `app` → `domains` → `shared`. `shared`는 `domains`·`app`을, `domains`는 `app`을 import하지 않아요.
2. 다른 도메인(`@/domains/<x>`)과 shared 세그먼트(`@/shared/ui` 등)는 `index.ts`(공개 API)로만 가져와요. 같은 도메인·같은 세그먼트 안에서는 어느 파일이든 가능해요.
3. 도메인끼리는 아래 3.3 그래프의 방향만 허용해요. 그래프에 없는 도메인 간 import는 에러예요. `import/no-cycle`은 순환을 막는 보조 안전망이에요.
4. `app/` 라우트는 `@/domains/<x>`와 `@/shared/<세그먼트>`만 가져와요(도메인 내부로 가는 상대 경로도 금지). 예외: `app/<라우트>/_components`(Next 비공개 폴더)는 그 라우트의 파일에서만 상대 경로로 가져와요. 개발 전용 `/design`이 `app/design/_components`를 쓰는 경우예요.

- 도메인 안 세그먼트는 필요할 때만 만들어요: `components/` `hooks/` `api/`(queryOptions·키 팩토리·mutation 훅) `model/`(zustand 스토어·순수 함수) + `index.ts`. 빈 폴더는 만들지 않아요.
- 경로 별칭 `@/*` → `apps/web/src/*`.
- 여러 도메인을 묶는 화면(`dashboard`, `app-shell`)만 다른 도메인을 import해요. 일반 도메인끼리는 꼭 필요한 경우(아래 의존 그래프)만 가져와요.
- 개발 전용 `/design` 화면은 도메인이 아니라 `app/design/_components`에 둬요.

### 3.2 도메인 맵

현재 코드가 있는 도메인은 `app`, `shared`뿐이고, 아래 도메인은 해당 수직 슬라이스를 구현할 때 만들어요.

| 도메인      | 책임                                        | 주요 컴포넌트 / 훅 / 쿼리                                                                                                                           | 사용하는 다른 도메인                                                                             |
| ----------- | ------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------ |
| `auth`      | 로그인·가입 (M1 mock)                       | `LoginScreen` `SignupScreen` `LoginForm` `SignupForm` `AccountCard`, `useLogin` `useSignup` `useLogout`, `['auth','me']`                            | -                                                                                                |
| `store`     | 매장 정보·설정 (`defaultStartingCash` 포함) | `SettingsScreen` (계정 카드는 `auth`의 `AccountCard`를 라우트가 슬롯으로 넘겨요), `useUpdateStore`, `storeQueries`, `['store']`                     | expenses (카테고리 관리 UI)                                                                      |
| `sales`     | 매출 조회·입력·수정·삭제                    | `SalesScreen` `SalesList` `AddSaleForm` `EditSaleForm`, `useSales` `useAddSale`, `['sales', …]`                                                     | closing (마감 여부 확인)                                                                         |
| `expenses`  | 지출·지출 카테고리                          | `ExpensesScreen` `ExpenseList` `AddExpenseForm` `ExpenseCategoryManager`, `useExpenses` `useAddExpense`, `['expenses', …]` `['expense-categories']` | closing (마감 여부 확인)                                                                         |
| `inventory` | 품목·재고 조정·재고 부족 판정               | `InventoryScreen` `InventoryList` `LowStockList` `AdjustStockForm`, `useInventoryItems` `useAdjustStock`, `['inventory-items', …]`                  | -                                                                                                |
| `closing`   | 일일 마감·재오픈, 마감 상태                 | `ClosingScreen` `ClosingPanel`, `useClosing` `useCloseDay` `useReopenDay`, `['closings', date]`                                                     | -                                                                                                |
| `activity`  | 최근 운영 기록                              | `RecentActivity`, `useActivities`, `['activities', …]`                                                                                              | -                                                                                                |
| `dashboard` | 대시보드 조합 화면                          | `DashboardScreen` `DashboardSummary` `SalesTrendChart` `ExpenseCategoryChart`, `useDashboard`, `['dashboard', …]`                                   | sales, expenses, inventory, closing, activity, app-shell (＋입력 시트 열기 `useQuickEntryStore`) |
| `app-shell` | 사이드바·하단 탭·헤더, ＋입력 바텀시트      | `AppShell` `QuickEntrySheet`, `useQuickEntryStore` (zustand)                                                                                        | sales, expenses, inventory, store                                                                |

### 3.3 도메인 의존 그래프

```mermaid
flowchart TD
  dashboard --> sales
  dashboard --> expenses
  dashboard --> inventory
  dashboard --> closing
  dashboard --> activity
  dashboard --> app-shell
  app-shell --> sales
  app-shell --> expenses
  app-shell --> inventory
  app-shell --> store
  store --> expenses
  sales --> closing
  expenses --> closing
```

화살표 방향으로만 import하고 순환은 없어요. 이 그래프가 ESLint 허용 목록이에요(`apps/web/eslint.config.mjs`의 `DOMAIN_EDGES`). 새 의존이 필요하면 그래프·도메인 맵·`DOMAIN_EDGES`·AGENTS.md 표를 같이 고쳐요.

### 3.4 app 라우트 → 도메인 화면

| 라우트                | 그룹     | 화면 컴포넌트                                |
| --------------------- | -------- | -------------------------------------------- |
| `/login`              | `(auth)` | `LoginScreen` from `@/domains/auth`          |
| `/signup`             | `(auth)` | `SignupScreen` from `@/domains/auth`         |
| `/dashboard`          | `(app)`  | `DashboardScreen` from `@/domains/dashboard` |
| `/sales`              | `(app)`  | `SalesScreen` from `@/domains/sales`         |
| `/expenses`           | `(app)`  | `ExpensesScreen` from `@/domains/expenses`   |
| `/inventory`          | `(app)`  | `InventoryScreen` from `@/domains/inventory` |
| `/closing`            | `(app)`  | `ClosingScreen` from `@/domains/closing`     |
| `/settings`           | `(app)`  | `SettingsScreen` from `@/domains/store`      |
| `/design` (개발 전용) | -        | `app/design/_components/DesignShowcase`      |

- `(app)` 그룹의 `layout.tsx`가 `@/domains/app-shell`의 `AppShell`로 사이드바·하단 탭·헤더·＋입력 시트를 감싸요.
- 현재 `apps/web/src/app`에는 라우트 폴더가 그룹 없이 평평하게 있어요. 라우트 그룹 `(auth)`/`(app)`은 URL에 영향이 없으므로 4단계에서 폴더만 옮겨요.

### 3.5 shared

| 세그먼트        | 내용                                        |
| --------------- | ------------------------------------------- |
| `shared/api`    | fetch 클라이언트, `ApiError`                |
| `shared/mocks`  | MSW 핸들러, 목업 서버, 메모리 DB, 시드      |
| `shared/server` | 서버 전용 helper (`getServerQueryClient`)   |
| `shared/ui`     | 차곡 토큰으로 재정의한 shadcn 기반 컴포넌트 |
| `shared/lib`    | 금액·날짜 포맷, 유틸                        |
| `shared/config` | 환경 변수, 상수, 디자인 토큰                |

## 4. 데이터 흐름

```mermaid
flowchart LR
  S["contracts<br/>Zod 스키마"] --> F["shared/api<br/>fetch 클라이언트"]
  F --> Q["domains/*/api<br/>queryOptions · useQuery 훅"]
  F --> M["domains/*/api<br/>useMutation 훅"]
  M -- "성공 시 invalidate" --> Q
  Q --> W["domains/*/components"]
  M --> W
```

- `shared/api` fetch 클라이언트
  - URL: 브라우저는 같은 출처 `/api/v1`(Next rewrites), 서버는 `API_ORIGIN`(서버 전용 env) 절대 주소
  - 응답을 contracts의 Zod 스키마로 `parse`해서 타입 안전하게 반환
  - 오류 응답(`{ error: { code, message, details? } }`)은 `ApiError`로 변환
- 각 도메인의 `api/`가 조회 훅(queryOptions·키 팩토리)과 mutation 훅을 가져요. mutation 성공 시 관련 쿼리를 invalidate해요. 다른 도메인의 쿼리를 무효화해야 하면 그 도메인의 공개 API(키 팩토리)를 써요.
- 폼은 React Hook Form + `zodResolver`에 contracts 스키마를 그대로 써요. 서버와 같은 규칙으로 검증해요.

## 5. 상태 관리

| 종류        | 도구                     | 예                                                      |
| ----------- | ------------------------ | ------------------------------------------------------- |
| 서버 데이터 | TanStack Query           | 매출, 지출, 재고, 대시보드                              |
| UI 상태     | Zustand                  | 입력 시트 열림·타입, 사이드바 접힘, 선택 날짜·범위 필터 |
| 폼 상태     | React Hook Form          | 입력 중인 값·오류                                       |
| 파생 값     | 렌더 중 계산 / `useMemo` | 합계, 재고 부족 여부 (`useEffect` 금지)                 |

### 5.1 쿼리 키 규칙

| 키                                       | 대상                     |
| ---------------------------------------- | ------------------------ |
| `['dashboard', date, { range }]`         | 대시보드 (`range` 7\|30) |
| `['sales', { from, to }]`                | 매출 목록                |
| `['sales', 'summary', date]`             | 하루 결제수단별 합계     |
| `['expenses', { from, to, categoryId }]` | 지출 목록                |
| `['expense-categories']`                 | 카테고리                 |
| `['fixed-costs']`                        | 월 고정비 (설정)         |
| `['inventory-items', { lowStock }]`      | 재고                     |
| `['closings', date]`                     | 마감 상태·미리보기       |
| `['activities', { limit }]`              | 운영 기록                |
| `['store']` / `['auth', 'me']`           | 매장 / 세션              |

### 5.2 Mutation → 무효화

| Mutation                                         | invalidate                                                                          |
| ------------------------------------------------ | ----------------------------------------------------------------------------------- |
| 매출 추가·수정·삭제                              | `sales`, `dashboard`, `closings`, `activities`                                      |
| 지출 추가·수정·삭제                              | `expenses`, `dashboard`, `closings`, `activities`                                   |
| 카테고리 추가·수정·보관                          | `expense-categories`, `expenses`, `dashboard`                                       |
| 재고 품목 추가·수정·보관                         | `inventory-items`, `dashboard`, `activities`                                        |
| 재고 조정                                        | `inventory-items`, `dashboard`, `activities`                                        |
| 마감·재오픈                                      | `closings`, `sales`, `expenses`, `dashboard`, `activities`                          |
| 월 고정비 추가·수정·삭제                         | `fixed-costs` (지출·대시보드와 무관해서 그것만 해요)                                |
| 카테고리 "부가세 공제 대상" 스위치               | `expense-categories` (아직 대시보드가 쓰지 않아서 `expenses`·`dashboard`는 안 해요) |
| 매장 수정 (`taxType`·`defaultStartingCash` 포함) | `store`, `closings`                                                                 |
| 가입·로그인                                      | `auth` (전체 캐시 초기화)                                                           |
| 로그아웃                                         | 전체 캐시 초기화                                                                    |

낙관적 업데이트 정책은 [docs/conventions/QUERY.md](../conventions/QUERY.md)를 따라요. 서버가 계산하는 집계 쿼리(`dashboard`, `closings`)는 항상 invalidate해요.

## 6. MSW (M1)

| 항목    | 내용                                                                                                                                                          |
| ------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 위치    | `shared/mocks` (핸들러 + 목업 서버 + 메모리 DB). 규칙은 `@chagok/domain`                                                                                      |
| 규칙    | 마감·재고 조정·카테고리 등 비즈니스 규칙은 `@chagok/domain`에 있어요. `operations/*`는 메모리 DB를 읽고 쓰는 저장소 어댑터예요                                |
| 시드    | 카페 기준 최근 약 30일 매출·지출·재고·운영 기록 (domain `seed.ts`, 고정 난수 시드). 어제 매출과 최근 마감 차액은 시드한 날 "오늘의 한 줄"이 두 개 보이게 고정 |
| 집계    | 대시보드 같은 집계는 domain의 순수 함수(`aggregate.ts`)로 배열에서 계산해요                                                                                   |
| 검증    | 요청을 contracts 스키마로 검증해 서버와 같은 오류 응답을 내요                                                                                                 |
| 실행    | 별도 Node 서버 (`pnpm dev`가 같이 띄움). 개발 전용이에요                                                                                                      |
| M2 전환 | rewrites 대상 `API_ORIGIN`을 NestJS로. UI 코드 변경 없음                                                                                                      |

구현 세부는 [API-SPEC의 M1 MSW 구현 메모](../api/API-SPEC.md#m1-msw-구현-메모)를 따라요.

## 7. api (M2)

| 모듈                 | 리소스                  |
| -------------------- | ----------------------- |
| `auth`               | 가입·로그인·로그아웃·me |
| `store`              | 매장                    |
| `sales`              | 매출                    |
| `expenses`           | 지출                    |
| `expense-categories` | 카테고리                |
| `fixed-costs`        | 월 고정비               |
| `inventory`          | 품목·재고 조정          |
| `closings`           | 일일 마감               |
| `dashboard`          | 대시보드 집계           |
| `activities`         | 운영 기록               |

- 요청 검증: contracts 스키마를 쓰는 `ZodValidationPipe`. 실패 문구·`details`는 목업과 같은 `@chagok/domain`의 `validationErrorBody`로 만들어요
- 영속성: Prisma 7 + PostgreSQL ([DATA-MODEL](DATA-MODEL.md)), pg 드라이버 어댑터
- 오류: 서비스가 `DomainError(code)`를 던지고, 전역 예외 필터가 공통 오류 envelope(`{ error: { code, message, details? } }`)과 HTTP 상태(`ERROR_STATUS`)로 바꿔요. 오류 코드별 상태·기본 문구는 `@chagok/domain`에 한 벌만 있고 목업도 같은 걸 써요
- 전역 접두사 `/api/v1`, 포트 `API_PORT`(기본 4001; 목업 API 4000, web 3000)
- 빌드: webpack + SWC(데코레이터 메타데이터). `@chagok/*`는 번들하고 나머지 의존성은 외부로 둬요 (이유는 [apps/api/README.md](../../apps/api/README.md))
- 모든 리소스는 현재 사용자의 매장으로 범위를 제한해요 (URL에 storeId 없음)
- 개발 시드: `pnpm db:seed`가 데모 계정(`demo@chagok.app`)과 `@chagok/domain`의 `createSeedDb`(목업과 같은 약 30일치 카페)를 DB에 넣어요. 데모 계정만 지우고 다시 만들어서 여러 번 실행해도 안전해요. 대시보드가 목업 시드와 같은 값인지 e2e가 확인해요
- 로컬 전환: `pnpm dev:full`이 api(4001)와 web(3000)을 같이 띄우고 web에는 `API_ORIGIN=http://localhost:4001`, `AUTH_REQUIRE_SESSION=1`만 줘요 (UI 코드 변경 없음). 목업 서버는 `pnpm dev`와 화면 테스트·스크린샷 시나리오에 그대로 써요

## 8. 인증

| 단계        | 방식                                                                                                                                                                                                                                                                                                                                                                                                                          |
| ----------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| M1          | mock. 어떤 입력이든 통과, MSW가 가짜 세션을 만들고 쿠키 플래그로 로그인 상태 표시. 개발·테스트는 쿠키가 없으면 로그인된 상태(데모 매장), 프로덕션 빌드는 로그인 필요(fail-closed, 데모 배포는 `AUTH_DEMO_SESSION=1`). 로그아웃은 `signed-out` 쿠키 (`shared/config/auth.ts` `isSignedIn`)                                                                                                                                     |
| M2          | 이메일 + 비밀번호(`node:crypto` scrypt 해시), 세션 쿠키 `chagok_session` (`httpOnly` `SameSite=Lax`, 프로덕션에서 `Secure`, 30일 슬라이딩). 쿠키가 있어야 로그인된 것으로 봐요: 실제 api에 붙일 때는 `AUTH_REQUIRE_SESSION=1`(`pnpm dev:full`이 설정)로 "쿠키 없으면 데모 로그인"을 꺼요. `Set-Cookie`는 Next rewrites를 그대로 지나가요. 로그인·가입 시도 횟수 제한(IP·이메일, `429 TOO_MANY_REQUESTS`, API-SPEC 3)이 있어요 |
| 라우트 보호 | Next `proxy`(`src/proxy.ts`)가 `(app)` 그룹을 가드, 세션 없으면 `/login`. `(auth)` 그룹(`/login` `/signup`)은 세션 있으면 `/dashboard`                                                                                                                                                                                                                                                                                        |
| M3          | 카카오 로그인 추가                                                                                                                                                                                                                                                                                                                                                                                                            |

## 9. 날짜·시간

| 항목                  | 규칙                                                                               |
| --------------------- | ---------------------------------------------------------------------------------- |
| 영업일(business date) | Asia/Seoul 달력 날짜 문자열 `YYYY-MM-DD`                                           |
| 타임스탬프            | ISO-8601 UTC (`createdAt` 등)                                                      |
| "오늘"                | 서버가 KST 기준으로 결정. 클라이언트는 `date` 파라미터를 생략하면 서버 오늘을 써요 |

## 10. 테스트 전략

| 종류     | 도구          | 대상                              |
| -------- | ------------- | --------------------------------- |
| 단위     | vitest        | contracts 스키마, `shared/lib`    |
| 컴포넌트 | RTL           | 도메인 폼·화면 상태(로딩·빈·에러) |
| 훅       | MSW 기반      | 도메인 `api/` 훅 + 무효화         |
| e2e (M2) | api e2e       | 엔드포인트별 정상·오류            |
| 게이트   | `pnpm verify` | typecheck + lint + test           |

## 11. 배포 (2026-12-21 결정)

EC2 한 대 + docker compose + Cloudflare예요. 이유와 RDS·ECS로 옮기는 기준은 [003 배포 계획](../exec-plans/active/003-deploy.md)에 있어요. 운영 방법은 [RUNBOOK](../ops/RUNBOOK.md)이에요.

```mermaid
flowchart LR
  U["브라우저"] -- HTTPS --> CF["Cloudflare<br/>DNS · HTTPS"]
  CF -- Tunnel --> CFD
  subgraph EC2["EC2 t4g.small (서울, Ubuntu 24.04 arm64)"]
    CFD["cloudflared"] --> WEB["web :3000"]
    WEB -- "/api/v1 rewrites" --> API["api :4001"]
    API --> DB[("db PG17<br/>볼륨 pgdata")]
    MIG["migrate<br/>(한 번 돌고 끝)"] --> DB
    BK["backup"] --> DB
  end
  BK -- "pg_dump -Fc" --> R2[("R2")]
```

| 부분         | 구성                                                                                                                               | 문서                                   |
| ------------ | ---------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------- |
| 이미지       | web(Next `standalone`)·api·backup, ARM64. main 머지 때 GitHub Actions가 빌드해 GHCR에 커밋 SHA 태그로 올려요                       | [DOCKER](../ops/DOCKER.md)             |
| 서버         | EC2 `t4g.small` 한 대, compose 서비스 db·migrate·api·web·cloudflared·backup. 보안 그룹 인바운드 0개, 접속은 SSM                    | [SERVER-SETUP](../ops/SERVER-SETUP.md) |
| 앞단         | Cloudflare DNS·HTTPS·Tunnel. web만 터널에 연결하고 api는 compose 네트워크 안에서만 보여요 (`/api/v1`은 web rewrites로 같은 origin) |                                        |
| 배포         | Images 성공 → Deploy(GitHub OIDC → SSM `send-command`) → `deploy/deploy.sh <SHA>`. 실패하면 직전 버전으로 자동 복귀                | [DEPLOY](../ops/DEPLOY.md)             |
| 마이그레이션 | `migrate` 서비스가 `prisma migrate deploy`를 돌고 끝나야 api가 떠요. 되돌리지 않으니 이전 코드와 맞게(추가 먼저, 삭제는 다음)      | [DEPLOY](../ops/DEPLOY.md)             |
| 백업         | 매일 04:00 KST `pg_dump` → R2(30일 보관), 분기마다 복원 리허설                                                                     | [BACKUP](../ops/BACKUP.md)             |
| 감시         | UptimeRobot이 `/login`과 `/api/v1/health`(api → DB `SELECT 1`)를 5분마다, Healthchecks.io가 백업 하트비트를 봐요                   | [RUNBOOK](../ops/RUNBOOK.md)           |
| 데모         | `POST /auth/demo`, 쓰기는 api 가드가 막고 매일 04:30 KST 시드로 초기화 (`DEMO_ENABLED=1`)                                          | [API-SPEC](../api/API-SPEC.md)         |

검토했지만 고르지 않은 후보: Amplify·Vercel(web), ECS Fargate(api), RDS(DB). 사용자 수가 적은 지금은 비용과 설정이 커서예요. 003의 "전환 기준"에 닿으면 DB부터 RDS로 옮겨요 (`DATABASE_URL`만 바뀌어요).

## 12. 결정 요약 (ADR)

| 결정                                                                               | 이유                                                                                                                                  | 대안                                                                              |
| ---------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------- |
| contracts를 먼저 정의하고 web을 MSW로 완성                                         | UI와 API를 병렬로 검증, 교체 비용 최소                                                                                                | 백엔드 먼저                                                                       |
| Zod 스키마를 contracts에만                                                         | web·api 단일 진실 공급원                                                                                                              | 각자 스키마                                                                       |
| 도메인 폴더 + ESLint 강제                                                          | 의존 방향·공개 API·순환 금지를 규칙으로 고정, 규모에 맞는 단순함                                                                      | 기능별 폴더                                                                       |
| FSD → 도메인 폴더 (2026-12-18)                                                     | 규모 대비 형식 과다, features/widgets 경계 모호, FSD 공식 v2.1과도 불일치                                                             | FSD v2.1 공식 구조                                                                |
| M1 목업 API를 별도 서버로, 화면은 서버 prefetch + `HydrationBoundary` (2026-12-18) | 브라우저·서버가 같은 목업 DB를 봐요. M2와 같은 구조라 rewrites 대상만 바꾸면 돼요 ([RENDERING 1.1](../conventions/RENDERING.md), #17) | 브라우저 MSW만, 브라우저+서버 MSW, `@mswjs/http-middleware`(당시 Node 20.10 불가) |
| TanStack Query + Zustand 분리                                                      | 서버/UI 상태 책임 분리                                                                                                                | Redux 단일 스토어                                                                 |
| 영업일 = KST 날짜 문자열                                                           | 시간대 혼선 제거, 집계 단순                                                                                                           | UTC 타임스탬프 집계                                                               |
| 금액은 정수 원                                                                     | 부동소수 오차 없음                                                                                                                    | decimal                                                                           |
| 사용자 1명 = 매장 1개, URL에 storeId 없음                                          | 단순, 권한 오류 여지 감소                                                                                                             | 다매장 구조                                                                       |
| 지출 카테고리 삭제 = 보관                                                          | 과거 지출 참조 유지                                                                                                                   | 하드 삭제                                                                         |
| 마감 시 스냅샷 저장                                                                | 재오픈 전까지 값 고정                                                                                                                 | 매번 계산                                                                         |
| 세션 쿠키 인증                                                                     | 단순, XSS에서 토큰 노출 없음                                                                                                          | JWT                                                                               |
| `/api/v1` 동일 origin                                                              | CORS 불필요, MSW 교체 용이                                                                                                            | 별도 도메인                                                                       |
