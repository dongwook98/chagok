# 차곡 아키텍처

> 기준: [DECISIONS.md](../design/DECISIONS.md) · 제품 요구사항: [PRD](../product/PRD.md) · 데이터: [DATA-MODEL](DATA-MODEL.md) · API: [API-SPEC](../api/API-SPEC.md)
> 디자인 시스템: [DESIGN-SYSTEM](../design/DESIGN-SYSTEM.md)

## 1. 시스템 개요

```mermaid
flowchart LR
  subgraph Browser["브라우저"]
    Web["Next.js web<br/>(apps/web)"]
    MSW["MSW<br/>(M1: 브라우저 안 mock)"]
  end
  API["NestJS api<br/>(apps/api, M2)"]
  DB[("PostgreSQL<br/>Prisma")]
  C["packages/contracts<br/>Zod 스키마·타입"]

  Web -- "/api/v1" --> MSW
  Web -. "M2: /api/v1" .-> API
  API --> DB
  Web --- C
  API --- C
  MSW --- C
```

| 단계 | `/api/v1` 응답 주체                                         |
| ---- | ----------------------------------------------------------- |
| M1   | MSW 핸들러 (브라우저, 개발 전용)                            |
| M2   | NestJS + PostgreSQL. MSW 끄고 base URL만 설정, UI 변경 없음 |

## 2. 모노레포 구조

```
chagok/
├─ apps/web          Next.js(App Router) + TS + Tailwind, FSD
├─ apps/api          NestJS + Prisma (M2, 지금은 건드리지 않음)
├─ packages/contracts  공유 Zod 스키마·타입 (@chagok/contracts, 소스 직접 import)
└─ docs/             design · product · architecture · api · exec-plans
```

```mermaid
flowchart TD
  web["apps/web"] --> contracts["packages/contracts"]
  api["apps/api"] --> contracts
```

- `contracts`는 어떤 앱에도 의존하지 않아요 (외부 라이브러리는 `zod`만).
- web과 api는 서로 import하지 않아요. 계약은 contracts로만 공유해요.
- Zod 스키마는 `packages/contracts`에만 둬요.

## 3. web 구조 (FSD)

### 3.1 레이어 규칙 (ESLint가 강제)

| 레이어     | import 가능                         |
| ---------- | ----------------------------------- |
| `app`      | widgets, features, entities, shared |
| `widgets`  | features, entities, shared          |
| `features` | entities, shared                    |
| `entities` | shared                              |
| `shared`   | 없음 (외부 라이브러리만)            |

- 다른 슬라이스는 `index.ts`(공개 API)로만 가져와요. 같은 슬라이스 안은 상대 경로.
- `app/`은 라우트만 두고 얇게 유지해요. 경로 별칭 `@/*` → `apps/web/src/*`.
- 같은 레이어의 다른 슬라이스끼리는 import하지 않아요. 조합이 필요하면 위 레이어(widgets/app)에서 해요.

### 3.2 슬라이스 맵

**entities** (데이터 모델 + 조회 훅 + 표시용 UI)

| 슬라이스           | 책임                              |
| ------------------ | --------------------------------- |
| `store`            | 매장 조회, 업종 라벨              |
| `sale`             | 매출 조회 훅, 합계·결제수단 표시  |
| `expense`          | 지출 조회 훅, 행 UI               |
| `expense-category` | 카테고리 조회 훅, 선택 UI         |
| `inventory-item`   | 품목 조회 훅, 재고 부족 판정·배지 |
| `closing`          | 마감 상태·미리보기 조회 훅        |
| `activity`         | 운영 기록 조회 훅, 문구 포맷      |

**features** (사용자 행동 = mutation + 폼)

| 슬라이스                    | 행동                         | 폼/훅                        |
| --------------------------- | ---------------------------- | ---------------------------- |
| `auth-login`                | 로그인                       | RHF + `LoginInput`           |
| `auth-signup`               | 가입                         | RHF + `SignupInput`          |
| `add-sale`                  | 매출 추가                    | `CreateSalesEntryInput`      |
| `edit-sale`                 | 매출 수정·삭제               | `UpdateSalesEntryInput`      |
| `add-expense`               | 지출 추가                    | `CreateExpenseInput`         |
| `edit-expense`              | 지출 수정·삭제               | `UpdateExpenseInput`         |
| `adjust-stock`              | 재고 +/- 조정                | `CreateStockAdjustmentInput` |
| `manage-inventory-item`     | 품목 추가·수정·보관          | `InventoryItemInput`         |
| `close-day`                 | 마감                         | `CloseDayInput`              |
| `reopen-day`                | 재오픈                       | -                            |
| `manage-expense-categories` | 카테고리 추가·이름 변경·보관 | `ExpenseCategoryInput`       |
| `update-store`              | 매장 정보 수정               | `UpdateStoreInput`           |

**widgets** (화면 덩어리, features·entities 조합)

| 슬라이스                 | 내용                                               |
| ------------------------ | -------------------------------------------------- |
| `app-shell`              | 사이드바 / 하단 탭 / 헤더                          |
| `dashboard-summary`      | 오늘 매출·지출·월 누적·마감 상태                   |
| `sales-trend-chart`      | 7일/30일 매출 추이 (Recharts)                      |
| `expense-category-chart` | 카테고리별 가로 막대                               |
| `low-stock-list`         | 재고 부족 목록                                     |
| `recent-activity`        | 최근 운영 기록                                     |
| `quick-entry-sheet`      | ＋입력 바텀시트 (매출·지출·재고 선택, 숫자 키패드) |
| `sales-list`             | 매출 내역 + 필터                                   |
| `expense-list`           | 지출 내역 + 필터                                   |
| `inventory-list`         | 재고 목록 + 빠른 조정                              |
| `closing-panel`          | 합계 → 시작 시재 → 실제 현금·차액 → 메모 → 마감    |

**app 라우트 → 위젯**

| 라우트       | 그룹     | 구성                                                                                                                        |
| ------------ | -------- | --------------------------------------------------------------------------------------------------------------------------- |
| `/login`     | `(auth)` | features/auth-login                                                                                                         |
| `/signup`    | `(auth)` | features/auth-signup                                                                                                        |
| `/dashboard` | `(app)`  | app-shell, dashboard-summary, sales-trend-chart, expense-category-chart, low-stock-list, recent-activity, quick-entry-sheet |
| `/sales`     | `(app)`  | app-shell, sales-list, quick-entry-sheet                                                                                    |
| `/expenses`  | `(app)`  | app-shell, expense-list, quick-entry-sheet                                                                                  |
| `/inventory` | `(app)`  | app-shell, inventory-list                                                                                                   |
| `/closing`   | `(app)`  | app-shell, closing-panel                                                                                                    |
| `/settings`  | `(app)`  | app-shell, features/update-store, features/manage-expense-categories                                                        |

> 현재 `apps/web/src/app`에는 라우트 폴더가 그룹 없이 평평하게 있어요. 라우트 그룹 `(auth)`/`(app)`은 URL에 영향이 없으므로 4단계에서 폴더만 옮겨요.

### 3.3 shared

| 세그먼트        | 내용                                         |
| --------------- | -------------------------------------------- |
| `shared/api`    | fetch 클라이언트, `ApiError`, 쿼리 키 팩토리 |
| `shared/mocks`  | MSW 핸들러, 메모리 DB, 시드                  |
| `shared/ui`     | 차곡 토큰으로 재정의한 shadcn 기반 컴포넌트  |
| `shared/lib`    | 금액·날짜 포맷, 유틸                         |
| `shared/config` | 환경 변수, 상수                              |

## 4. 데이터 흐름

```mermaid
flowchart LR
  S["contracts<br/>Zod 스키마"] --> F["shared/api<br/>fetch 클라이언트"]
  F --> Q["entities/*/api<br/>useQuery 훅"]
  F --> M["features/*/api<br/>useMutation 훅"]
  M -- "성공 시 invalidate" --> Q
  Q --> W["widgets / app"]
  M --> W
```

- `shared/api` fetch 클라이언트
  - base URL: `NEXT_PUBLIC_API_BASE_URL`, 기본값 `/api/v1`
  - 응답을 contracts의 Zod 스키마로 `parse`해서 타입 안전하게 반환
  - 오류 응답(`{ error: { code, message, details? } }`)은 `ApiError`로 변환
- entities는 조회 훅, features는 mutation 훅을 가져요. mutation 성공 시 관련 쿼리를 invalidate해요.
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
| `['inventory-items', { lowStock }]`      | 재고                     |
| `['closings', date]`                     | 마감 상태·미리보기       |
| `['activities', { limit }]`              | 운영 기록                |
| `['store']` / `['auth', 'me']`           | 매장 / 세션              |

### 5.2 Mutation → 무효화

| Mutation                               | invalidate                                                 |
| -------------------------------------- | ---------------------------------------------------------- |
| 매출 추가·수정·삭제                    | `sales`, `dashboard`, `closings`, `activities`             |
| 지출 추가·수정·삭제                    | `expenses`, `dashboard`, `closings`, `activities`          |
| 카테고리 추가·수정·보관                | `expense-categories`, `expenses`, `dashboard`              |
| 재고 품목 추가·수정·보관               | `inventory-items`, `dashboard`, `activities`               |
| 재고 조정                              | `inventory-items`, `dashboard`, `activities`               |
| 마감·재오픈                            | `closings`, `sales`, `expenses`, `dashboard`, `activities` |
| 매장 수정 (`defaultStartingCash` 포함) | `store`, `closings`                                        |
| 가입·로그인                            | `auth` (전체 캐시 초기화)                                  |
| 로그아웃                               | 전체 캐시 초기화                                           |

## 6. MSW (M1)

| 항목    | 내용                                                              |
| ------- | ----------------------------------------------------------------- |
| 위치    | `shared/mocks` (핸들러 + 메모리 DB + 시드)                        |
| 시드    | 카페 기준 최근 약 30일 매출·지출·재고·운영 기록                   |
| 검증    | 요청을 contracts 스키마로 검증해 서버와 같은 오류 응답을 내요     |
| 활성화  | 개발 환경 전용. 프로덕션 번들에 포함하지 않아요                   |
| M2 전환 | MSW 비활성화 + `NEXT_PUBLIC_API_BASE_URL` 설정. UI 코드 변경 없음 |

구현 세부는 [API-SPEC의 M1 MSW 구현 메모](../api/API-SPEC.md#m1-msw-구현-메모)를 따라요.

## 7. api (M2)

| 모듈                 | 리소스                  |
| -------------------- | ----------------------- |
| `auth`               | 가입·로그인·로그아웃·me |
| `store`              | 매장                    |
| `sales`              | 매출                    |
| `expenses`           | 지출                    |
| `expense-categories` | 카테고리                |
| `inventory`          | 품목·재고 조정          |
| `closings`           | 일일 마감               |
| `dashboard`          | 대시보드 집계           |
| `activities`         | 운영 기록               |

- 요청 검증: contracts 스키마를 쓰는 Zod 검증 파이프
- 영속성: Prisma + PostgreSQL ([DATA-MODEL](DATA-MODEL.md))
- 오류: 예외 필터가 공통 오류 envelope(`{ error: { code, message, details? } }`)을 만들어요
- 모든 리소스는 현재 사용자의 매장으로 범위를 제한해요 (URL에 storeId 없음)

## 8. 인증

| 단계        | 방식                                                                                            |
| ----------- | ----------------------------------------------------------------------------------------------- |
| M1          | mock. 어떤 입력이든 통과, MSW가 가짜 세션을 만들고 쿠키 플래그로 로그인 상태 표시               |
| M2          | 이메일 + 비밀번호(argon2 해시), `httpOnly` `Secure` `SameSite=Lax` 세션 쿠키                    |
| 라우트 보호 | Next middleware가 `(app)` 그룹을 가드, 세션 없으면 `/login`. `(auth)` 그룹은 `/login` `/signup` |
| M3          | 카카오 로그인 추가                                                                              |

## 9. 날짜·시간

| 항목                  | 규칙                                                                               |
| --------------------- | ---------------------------------------------------------------------------------- |
| 영업일(business date) | Asia/Seoul 달력 날짜 문자열 `YYYY-MM-DD`                                           |
| 타임스탬프            | ISO-8601 UTC (`createdAt` 등)                                                      |
| "오늘"                | 서버가 KST 기준으로 결정. 클라이언트는 `date` 파라미터를 생략하면 서버 오늘을 써요 |

## 10. 테스트 전략

| 종류     | 도구          | 대상                                    |
| -------- | ------------- | --------------------------------------- |
| 단위     | vitest        | contracts 스키마, `shared/lib`          |
| 컴포넌트 | RTL           | features 폼, widgets 상태(로딩·빈·에러) |
| 훅       | MSW 기반      | entities/features 훅 + 무효화           |
| e2e (M2) | api e2e       | 엔드포인트별 정상·오류                  |
| 게이트   | `pnpm verify` | typecheck + lint + test                 |

## 11. 배포 후보 (결정은 배포 단계)

| 대상 | 후보           | 장점                              | 단점           |
| ---- | -------------- | --------------------------------- | -------------- |
| web  | AWS Amplify    | 설정 간단, Next.js 지원, 미리보기 | 세부 제어 적음 |
| web  | ECS Fargate    | api와 같은 운영 방식, 제어 큼     | 설정·비용 부담 |
| api  | ECS Fargate    | 컨테이너 표준, 확장 쉬움          | 초기 설정 복잡 |
| DB   | RDS PostgreSQL | 관리형, 백업                      | 최소 비용 존재 |

**미결정.** M3에서 비용·운영 부담을 비교해 정해요.

## 12. 결정 요약 (ADR)

| 결정                                       | 이유                                   | 대안                |
| ------------------------------------------ | -------------------------------------- | ------------------- |
| contracts를 먼저 정의하고 web을 MSW로 완성 | UI와 API를 병렬로 검증, 교체 비용 최소 | 백엔드 먼저         |
| Zod 스키마를 contracts에만                 | web·api 단일 진실 공급원               | 각자 스키마         |
| FSD + ESLint 강제                          | 의존 방향 고정, 슬라이스별 완결        | 기능별 폴더         |
| TanStack Query + Zustand 분리              | 서버/UI 상태 책임 분리                 | Redux 단일 스토어   |
| 영업일 = KST 날짜 문자열                   | 시간대 혼선 제거, 집계 단순            | UTC 타임스탬프 집계 |
| 금액은 정수 원                             | 부동소수 오차 없음                     | decimal             |
| 사용자 1명 = 매장 1개, URL에 storeId 없음  | 단순, 권한 오류 여지 감소              | 다매장 구조         |
| 지출 카테고리 삭제 = 보관                  | 과거 지출 참조 유지                    | 하드 삭제           |
| 마감 시 스냅샷 저장                        | 재오픈 전까지 값 고정                  | 매번 계산           |
| 세션 쿠키 인증                             | 단순, XSS에서 토큰 노출 없음           | JWT                 |
| `/api/v1` 동일 origin                      | CORS 불필요, MSW 교체 용이             | 별도 도메인         |
