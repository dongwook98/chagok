# 차곡 API 명세

> 기준: [DECISIONS.md](../design/DECISIONS.md) · 데이터: [DATA-MODEL](../architecture/DATA-MODEL.md) · 구조: [ARCHITECTURE](../architecture/ARCHITECTURE.md)
> M1은 목업 API 서버(MSW 핸들러)가, M2는 NestJS가 이 명세를 구현해요. 스키마 파일은 `packages/contracts/src/*.contract.ts`이고 4단계에서 만들어요 (예: `sales.contract.ts`).

## 1. 공통

| 항목         | 규칙                                                                                                                           |
| ------------ | ------------------------------------------------------------------------------------------------------------------------------ |
| Base URL     | `/api/v1`                                                                                                                      |
| 형식         | JSON, camelCase                                                                                                                |
| 인증         | 세션 쿠키 `chagok_session` (HttpOnly, SameSite=Lax, 30일 슬라이딩). 모든 리소스는 현재 사용자의 매장 범위 (URL에 storeId 없음) |
| 날짜         | `YYYY-MM-DD` (KST 영업일). 타임스탬프는 ISO-8601 UTC                                                                           |
| 금액         | 정수 원 (최대 9,999,999,999)                                                                                                   |
| 목록 정렬    | 최신순                                                                                                                         |
| 기간 필터    | `from`, `to` (양 끝 포함, 최대 92일)                                                                                           |
| 페이지네이션 | activities만 `?limit=20&cursor=`                                                                                               |

### 오류 envelope

```json
{
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "금액은 0보다 커야 해요",
    "details": [{ "path": ["amount"], "message": "금액은 0보다 커야 해요" }]
  }
}
```

| code                 | HTTP | 의미                                                        |
| -------------------- | ---- | ----------------------------------------------------------- |
| `VALIDATION_ERROR`   | 400  | 입력 검증 실패 (`details`에 필드별 사유)                    |
| `UNAUTHORIZED`       | 401  | 로그인 필요 / 인증 실패                                     |
| `FORBIDDEN`          | 403  | 권한 없음                                                   |
| `DEMO_READ_ONLY`     | 403  | 둘러보기(데모) 세션의 쓰기 요청 (3절)                       |
| `NOT_FOUND`          | 404  | 리소스 없음                                                 |
| `CONFLICT`           | 409  | 중복 등 충돌 (예: 카테고리 이름 중복, 마지막 카테고리 보관) |
| `DAY_CLOSED`         | 409  | 마감된 날짜의 매출·지출 변경                                |
| `INSUFFICIENT_STOCK` | 409  | 재고가 0 미만이 되는 조정                                   |
| `TOO_MANY_REQUESTS`  | 429  | 로그인·가입 시도 횟수 초과 (`Retry-After` 헤더, 3절)        |
| `INTERNAL`           | 500  | 서버 오류                                                   |

`message`는 사람이 읽는 해요체 문구예요. 예) `DAY_CLOSED` → "마감된 날은 수정할 수 없어요. 마감을 다시 열어주세요".

## 2. 엔드포인트 요약

| 영역        | 메서드·경로                                                                                      |
| ----------- | ------------------------------------------------------------------------------------------------ |
| Auth        | `POST /auth/signup` `POST /auth/login` `POST /auth/demo` `POST /auth/logout` `GET /auth/me`      |
| Store       | `GET /store` `PATCH /store`                                                                      |
| Dashboard   | `GET /dashboard`                                                                                 |
| Sales       | `GET /sales` `POST /sales` `PATCH /sales/:id` `DELETE /sales/:id` `GET /sales/summary`           |
| Expenses    | `GET /expenses` `POST /expenses` `PATCH /expenses/:id` `DELETE /expenses/:id`                    |
| Categories  | `GET /expense-categories` `POST` `PATCH /:id` `DELETE /:id`                                      |
| Fixed costs | `GET /fixed-costs` `POST` `PATCH /:id` `DELETE /:id`                                             |
| Inventory   | `GET /inventory-items` `POST` `PATCH /:id` `DELETE /:id` `POST /inventory-items/:id/adjustments` |
| Closings    | `GET /closings/:date` `POST /closings/:date` `POST /closings/:date/reopen`                       |
| Activities  | `GET /activities`                                                                                |

## 3. Auth

| 엔드포인트          | contracts 스키마                                                                     |
| ------------------- | ------------------------------------------------------------------------------------ |
| `POST /auth/signup` | `SignupInputSchema` → `SessionSchema`                                                |
| `POST /auth/login`  | `LoginInputSchema` → `SessionSchema`                                                 |
| `POST /auth/demo`   | (본문 없음) → `SessionSchema` (`isDemo: true`). `DEMO_ENABLED=1`일 때만 (아래)       |
| `POST /auth/logout` | - (204). 세션이 없거나 만료돼도 쿠키를 지우고 204 (클라이언트가 만료 처리 때 불러요) |
| `GET /auth/me`      | `SessionSchema`                                                                      |

`POST /auth/signup` (201, 세션 쿠키 설정, 기본 카테고리 6개 생성)

```json
// 요청
{ "email": "owner@example.com", "password": "pass1234!", "storeName": "민지네 카페", "businessType": "cafe" }
// 응답
{ "user": { "id": "u_1", "email": "owner@example.com" }, "store": { "id": "s_1", "name": "민지네 카페", "businessType": "cafe" }, "isDemo": false }
```

`POST /auth/login` (200)

```json
// 요청
{ "email": "owner@example.com", "password": "pass1234!" }
// 응답: signup 응답과 같은 SessionSchema
```

오류: 이메일 중복 `CONFLICT`, 로그인 실패 `UNAUTHORIZED`("이메일 또는 비밀번호를 확인해 주세요"), 시도 횟수 초과 `TOO_MANY_REQUESTS`(아래). `GET /auth/me`는 세션이 없으면 `UNAUTHORIZED`. M1 mock은 항상 성공해요.

`SessionSchema.isDemo`는 읽기 전용 둘러보기 세션이면 `true`예요 (로그인·가입·`GET /auth/me` 모두 같은 필드). 일반 계정은 `false`예요.

### 둘러보기 (데모) 세션

포트폴리오 방문자가 가입 없이 시드 데이터가 든 매장을 보는 기능이에요. 데모 계정은 개발 시드 계정과 같은 `demo@chagok.app`(`DEMO_ACCOUNT_EMAIL`)이고 스키마 변경은 없어요.

- `POST /auth/demo` (200, 본문 없음, 공개): 데모 계정이 없으면 시드로 만들고, 일반 세션 쿠키를 내려요. 응답은 `SessionSchema`(`isDemo: true`). 환경 변수 `DEMO_ENABLED=1`이 아니면 `404 NOT_FOUND`예요. 시도 제한은 IP당 15분에 30번 (`AUTH_ATTEMPT_POLICIES.demoPerIp`, 성공도 세요).
- **읽기 전용**: `DEMO_ENABLED=1`일 때 데모 계정 세션의 GET·HEAD·OPTIONS 외 요청은 모두 `403 DEMO_READ_ONLY`예요 ("둘러보기에서는 저장할 수 없어요. 가입하면 내 매장으로 쓸 수 있어요"). 전역 `AuthGuard`가 한 곳에서 판정하고, 인증을 거치지 않는 `/auth/*`(로그아웃 포함)는 그대로 돼요. 검증 오류·`NOT_FOUND`보다 먼저 나가요. 세션이 없으면 `401`이 먼저예요. 데모 계정으로 일반 로그인을 해도 같아요 (`isDemo: true`).
- **매일 초기화**: `DEMO_ENABLED=1`이면 api가 시작할 때 데모 계정이 없으면 만들고, 매일 04:30 KST에 데모 계정만 지우고 시드로 다시 만들어요 (시드는 "오늘" 기준이라 대시보드가 늘 최신이에요). 다른 계정은 건드리지 않아요. 초기화되면 그 계정의 세션이 끝나서 열어 둔 둘러보기는 다음 요청에 `401`(세션 만료 처리)이에요.
- M1 mock은 `/auth/demo`가 항상 켜져 있고, 둘러보기 쿠키로 보낸 쓰기를 같은 `DEMO_READ_ONLY`로 막아요 (`/__mock`·`/auth/*` 제외).

### 시도 횟수 제한 (login·signup)

비밀번호 대입과 scrypt 부하를 막아요. 계정 잠금·CAPTCHA는 하지 않아요. 규칙은 `@chagok/domain`의 `AuthAttemptLimiter`·`AUTH_ATTEMPT_POLICIES`이고 목업과 api가 같이 써요.

| 대상                | 기준        | 한도              | 세는 것                                         |
| ------------------- | ----------- | ----------------- | ----------------------------------------------- |
| `POST /auth/login`  | IP + 이메일 | 15분에 실패 5번   | 실패만. 로그인에 성공하면 그 계정 기록을 비워요 |
| `POST /auth/login`  | IP          | 15분에 실패 30번  | 실패만 (여러 이메일로 돌려 쓰는 대입)           |
| `POST /auth/signup` | IP          | 1시간에 시도 10번 | 성공·중복 이메일 모두                           |
| `POST /auth/demo`   | IP          | 15분에 시도 30번  | 성공도 (세션 행이 쌓이는 걸 막아요)             |

- 고정 창: 첫 시도부터 창 시간 동안 세고, 한도에 닿으면 창이 끝날 때까지 `429 TOO_MANY_REQUESTS`. 막힌 요청은 세지 않아요. 맞는 비밀번호도 그동안은 막혀요.
- 본문 검증 실패(`VALIDATION_ERROR`)는 세지 않아요. 이메일은 소문자로 맞춰 세요.
- 응답에 `Retry-After: <초>` 헤더를 실어요.

```json
// 429 Retry-After: 840
{
  "error": {
    "code": "TOO_MANY_REQUESTS",
    "message": "시도가 너무 많아요. 잠시 후 다시 시도해 주세요"
  }
}
```

api는 프로세스 메모리에서 세요(인스턴스 하나 기준, 재시작하면 비워져요). IP는 IPv6면 /64로 묶어요. web의 Next rewrites·로드밸런서 뒤에서는 `TRUST_PROXY`를 꼭 설정해서 원래 IP를 읽어요(apps/api README "시도 제한과 프록시"). 로그인 결과가 서버 오류(500)면 실패로 세지 않아요. 목업은 IP를 몰라서 모든 요청을 IP 하나로 보고, `POST /__mock/reset`이 기록을 비워요.

## 4. Store

`GET /store` → `StoreSchema` · `PATCH /store` `UpdateStoreInputSchema` → `StoreSchema`

```json
// PATCH 요청 (모든 필드 선택, 일부만 보내도 돼요)
{ "name": "민지네 베이커리", "businessType": "bakery", "taxType": "simplified", "defaultStartingCash": 50000 }
// 응답
{ "id": "s_1", "name": "민지네 베이커리", "businessType": "bakery", "taxType": "simplified", "defaultStartingCash": 50000 }
```

`taxType`은 `unknown`(모름, 기본) · `general`(일반) · `simplified`(간이) · `exempt`(면세)예요. 새로 가입한 매장과 이 필드가 생기기 전의 매장은 `unknown`이에요. 다른 값은 `VALIDATION_ERROR` (`path: ["taxType"]`, "과세 유형을 선택해 주세요"). 보낸 필드만 바뀌어요.

## 5. Dashboard

`GET /dashboard?date=2026-12-18&range=7` → `DashboardSchema` (`dashboard.contract.ts`)
`date` 생략 시 KST 오늘, `range`는 `7`(기본) 또는 `30`.

```json
{
  "date": "2026-12-18",
  "today": {
    "sales": 482000,
    "expenses": 120000,
    "salesByMethod": { "card": 300000, "cash": 82000, "transfer": 0, "delivery": 100000 }
  },
  "compareYesterday": { "salesDiff": 52000 },
  "monthToDate": { "sales": 8420000, "expenses": 3150000 },
  "closing": { "status": "open" },
  "salesTrend": [
    { "date": "2026-12-12", "total": 410000 },
    { "date": "2026-12-13", "total": 530000 }
  ],
  "expenseByCategory": [{ "categoryId": "c_1", "name": "재료비", "amount": 1800000 }],
  "lowStock": [{ "id": "i_1", "name": "우유", "unit": "L", "quantity": 2, "minQuantity": 5 }],
  "recentActivities": [
    {
      "id": "a_1",
      "type": "sale.created",
      "summary": "카드 매출 120,000원을 입력했어요",
      "refId": "sl_1",
      "createdAt": "2026-12-18T05:12:00Z"
    }
  ],
  "insights": [
    {
      "kind": "weekdaySales",
      "tone": "positive",
      "message": "금요일치고 매출이 75% 높아요",
      "detail": "지난 금요일 4번 평균 400,000원"
    }
  ]
}
```

| 필드                         | 설명                                                                                                |
| ---------------------------- | --------------------------------------------------------------------------------------------------- |
| `compareYesterday.salesDiff` | 오늘 − 어제 매출 (음수 가능)                                                                        |
| `closing.status`             | `open` \| `closed` \| `reopened` (기록 없음 = `open`)                                               |
| `salesTrend`                 | `range`일 동안 날짜 오름차순, 매출 없는 날은 `total: 0`                                             |
| `expenseByCategory`          | 월 누적, 금액 내림차순                                                                              |
| `recentActivities`           | 최근 5건 (`date`와 무관하게 최신순)                                                                 |
| `insights`                   | 오늘의 한 줄. 최대 2개, 우선순위순, 없으면 `[]`                                                     |
| `lowStock`                   | `quantity < minQuantity`인 활성 품목 전부 (서버는 정렬·개수 제한을 하지 않아요, 정렬은 화면이 해요) |

`insights[]` 항목은 `kind`(`weekdaySales` \| `expenseShare` \| `cashDiffPattern`), `tone`(`positive` | `caution` | `neutral`), `message`(문장), `detail`(근거 한 줄)이에요. 문장은 서버가 만들고, 규칙·임계값은 [004 계획 B](../exec-plans/active/004-insights.md)에 있어요.

## 6. Sales

| 엔드포인트                 | contracts 스키마                                         |
| -------------------------- | -------------------------------------------------------- |
| `GET /sales?from&to`       | `SalesEntrySchema[]`                                     |
| `POST /sales`              | `CreateSalesEntryInputSchema` → `SalesEntrySchema` (201) |
| `PATCH /sales/:id`         | `UpdateSalesEntryInputSchema` → `SalesEntrySchema`       |
| `DELETE /sales/:id`        | 204                                                      |
| `GET /sales/summary?date=` | `SalesSummarySchema`                                     |

```json
// POST /sales 요청
{ "businessDate": "2026-12-18", "card": 120000, "cash": 30000, "transfer": 0, "delivery": 0, "memo": "점심" }
// 응답
{ "id": "sl_1", "businessDate": "2026-12-18", "card": 120000, "cash": 30000, "transfer": 0, "delivery": 0, "total": 150000, "memo": "점심", "createdAt": "2026-12-18T03:00:00Z", "updatedAt": "2026-12-18T03:00:00Z" }
```

`GET /sales?from=2026-12-01&to=2026-12-18` → `{ "items": [SalesEntry, ...] }` (최신순). 오류: 모든 금액이 0이면 `VALIDATION_ERROR`, 마감된 날이면 `DAY_CLOSED`, 기간이 92일 초과면 `VALIDATION_ERROR`.

`GET /sales/summary?date=2026-12-18`

```json
{
  "date": "2026-12-18",
  "total": 482000,
  "salesByMethod": { "card": 300000, "cash": 82000, "transfer": 0, "delivery": 100000 }
}
```

## 7. Expenses

| 엔드포인트                         | contracts 스키마                                   |
| ---------------------------------- | -------------------------------------------------- |
| `GET /expenses?from&to&categoryId` | `ExpenseSchema[]`                                  |
| `POST /expenses`                   | `CreateExpenseInputSchema` → `ExpenseSchema` (201) |
| `PATCH /expenses/:id`              | `UpdateExpenseInputSchema` → `ExpenseSchema`       |
| `DELETE /expenses/:id`             | 204                                                |

```json
// POST /expenses 요청
{ "businessDate": "2026-12-18", "categoryId": "c_1", "amount": 85000, "memo": "원두" }
// 응답
{ "id": "ex_1", "businessDate": "2026-12-18", "categoryId": "c_1", "categoryName": "재료비", "amount": 85000, "memo": "원두", "createdAt": "2026-12-18T02:00:00Z", "updatedAt": "2026-12-18T02:00:00Z" }
```

목록 응답은 `{ "items": [...] }`. `categoryName`은 보관된 카테고리여도 내려가요. 오류: `amount ≤ 0` → `VALIDATION_ERROR`, 마감된 날 → `DAY_CLOSED`, 보관된 카테고리로 새 지출 → `VALIDATION_ERROR`.

## 8. Expense categories

| 엔드포인트                       | contracts 스키마                                                           |
| -------------------------------- | -------------------------------------------------------------------------- |
| `GET /expense-categories`        | `ExpenseCategoryEntitySchema[]` (보관 제외, `sortOrder` 순)                |
| `POST /expense-categories`       | `CreateExpenseCategoryInputSchema` → 201                                   |
| `PATCH /expense-categories/:id`  | `UpdateExpenseCategoryInputSchema` (이름 변경·`sortOrder`·`vatDeductible`) |
| `DELETE /expense-categories/:id` | 보관, 204                                                                  |

```json
// POST 요청
{ "name": "포장재" }
// 응답
{ "id": "c_7", "name": "포장재", "sortOrder": 6, "isDefault": false, "vatDeductible": false }
// PATCH 요청 (보낸 필드만 바뀌어요)
{ "vatDeductible": true }
```

`vatDeductible`은 "부가세 공제 대상"이에요. 직접 만든 카테고리는 `false`로 시작하고(생성 요청에는 이 필드가 없어요), 가입 시 기본 카테고리는 재료비·임대료·공과금·소모품이 `true`, 인건비·기타가 `false`예요. 이름을 바꿔도 값은 그대로예요. 불리언이 아니면 `VALIDATION_ERROR`.

오류: 이름 중복 → `CONFLICT`, 마지막 남은 카테고리 보관 → `CONFLICT` ("카테고리는 하나 이상 있어야 해요"). 과거 지출 조회는 `categoryName`으로 보관된 이름을 유지해요.

## 8.1 Fixed costs (월 고정비)

| 엔드포인트                | contracts 스키마                                    |
| ------------------------- | --------------------------------------------------- |
| `GET /fixed-costs`        | `FixedCostSchema[]` (보관 제외, 등록한 순서)        |
| `POST /fixed-costs`       | `CreateFixedCostInputSchema` → 201                  |
| `PATCH /fixed-costs/:id`  | `UpdateFixedCostInputSchema` (보낸 필드만 바뀌어요) |
| `DELETE /fixed-costs/:id` | 보관, 204                                           |

```json
// POST 요청
{ "name": "화재보험", "amount": 30000 }
// 응답
{ "id": "fc_2", "name": "화재보험", "amount": 30000 }
// PATCH 요청 (보낸 필드만 바뀌어요)
{ "amount": 35000 }
```

목록 응답은 `{ "items": [...] }`이고 `createdAt` 오름차순(같은 시각이면 `id` 순)이라 등록한 순서예요. `name`은 앞뒤 공백을 지운 1~20자이고 같은 이름도 허용해요. `amount`는 0보다 큰 정수, ≤ 9,999,999,999예요 (지출 금액과 같은 규칙). 오류: 검증 실패·바꿀 필드 없음 → `VALIDATION_ERROR`(`details` 경로 `name`·`amount`), 없거나 이미 보관됐거나 다른 매장의 id → `NOT_FOUND` (PATCH·DELETE 모두). 쓰기는 둘러보기(데모) 세션에서 `DEMO_READ_ONLY`예요. 운영 기록은 남기지 않아요.

**금액을 바꾸면 이번 달 1일부터 적용돼요.** 금액 이력은 남기지 않아요. 지출에 따로 적는 돈(월세 등)은 넣지 않아요 (두 번 계산돼요). 자동 지출 입력·결제일·겹침 검사는 없어요. 합계·"남은 돈" 계산은 대시보드 C3(004)에서 해요.

## 9. Inventory

| 엔드포인트                              | contracts 스키마                                               |
| --------------------------------------- | -------------------------------------------------------------- |
| `GET /inventory-items?lowStock=true`    | `InventoryItemSchema[]` (보관 제외, 추가한 순서 — 최신순 예외) |
| `POST /inventory-items`                 | `CreateInventoryItemInputSchema` → 201                         |
| `PATCH /inventory-items/:id`            | `UpdateInventoryItemInputSchema`                               |
| `DELETE /inventory-items/:id`           | 보관, 204                                                      |
| `POST /inventory-items/:id/adjustments` | `CreateStockAdjustmentInputSchema` → `InventoryItemSchema`     |

```json
// POST /inventory-items 요청
{ "name": "우유", "unit": "L", "quantity": 10, "minQuantity": 5 }
// 응답
{ "id": "i_1", "name": "우유", "unit": "L", "quantity": 10, "minQuantity": 5, "isLow": false, "updatedAt": "2026-12-18T01:00:00Z" }
```

```json
// POST /inventory-items/i_1/adjustments 요청
{ "delta": -3 }
// 응답 (갱신된 품목)
{ "id": "i_1", "name": "우유", "unit": "L", "quantity": 7, "minQuantity": 5, "isLow": false, "updatedAt": "2026-12-18T06:00:00Z" }
```

`isLow` = `quantity < minQuantity` (파생). `delta`가 0이면 `VALIDATION_ERROR`, 결과가 0 미만이면 `INSUFFICIENT_STOCK`("재고가 부족해서 줄일 수 없어요").

## 10. Closings

| 엔드포인트                    | contracts 스키마                        |
| ----------------------------- | --------------------------------------- |
| `GET /closings/:date`         | `ClosingSchema`                         |
| `POST /closings/:date`        | `CloseDayInputSchema` → `ClosingSchema` |
| `POST /closings/:date/reopen` | → `ClosingSchema`                       |

`GET /closings/2026-12-18`: 마감 전이면 계산된 미리보기를 줘요. `startingCash`는 `Store.defaultStartingCash`로 채우고, `cashExpected = startingCash + 현금 매출`이에요.

```json
{
  "date": "2026-12-18",
  "status": "open",
  "salesByMethod": { "card": 300000, "cash": 82000, "transfer": 0, "delivery": 100000 },
  "expenseTotal": 120000,
  "startingCash": 50000,
  "cashExpected": 132000,
  "cashCounted": null,
  "cashDiff": null,
  "memo": null,
  "closedAt": null,
  "reopenedAt": null
}
```

`POST /closings/2026-12-18`

```json
// 요청
{ "startingCash": 50000, "cashCounted": 130000, "memo": "동전 부족" }
// 응답
{ "date": "2026-12-18", "status": "closed", "salesByMethod": { "card": 300000, "cash": 82000, "transfer": 0, "delivery": 100000 }, "expenseTotal": 120000, "startingCash": 50000, "cashExpected": 132000, "cashCounted": 130000, "cashDiff": -2000, "memo": "동전 부족", "closedAt": "2026-12-18T14:00:00Z", "reopenedAt": null }
```

`POST /closings/2026-12-18/reopen` → `status: "reopened"`, `reopenedAt` 채움. 다시 마감하면 스냅샷을 덮어써요. `cashExpected = startingCash + 현금 매출`, `cashDiff = cashCounted − cashExpected`. `startingCash`·`cashCounted`는 0 이상 정수, `memo`는 선택(200자). 이미 마감된 날 재마감 → `CONFLICT`, 마감 안 된 날 재오픈 → `CONFLICT`. 미래 날짜 마감 → `VALIDATION_ERROR`(`VAL.date.future`). 요청의 `cashCounted`는 필수예요(폼에서 아직 안 센 `null`이면 `VAL.cashCounted.required`).

## 11. Activities

`GET /activities?limit=20&cursor=` → `ActivityPageSchema`

```json
{
  "items": [
    {
      "id": "a_9",
      "type": "day.closed",
      "summary": "12월 17일을 마감했어요",
      "refId": "2026-12-17",
      "createdAt": "2026-12-17T14:00:00Z"
    }
  ],
  "nextCursor": "eyJpZCI6ImFfOCJ9"
}
```

`limit`은 1~50(기본 20), 최신순. 마지막 페이지는 `nextCursor: null`. `cursor`는 이전 응답의 `nextCursor`를 그대로 보내는 불투명 문자열이고, 잘못된 `cursor`·`limit`는 `VALIDATION_ERROR`(`details` 경로 `cursor`·`limit`)예요. 정렬은 `createdAt` 내림차순, 같은 시각이면 `id` 내림차순이라 같은 시각의 기록이 많아도 페이지 사이에 중복·누락이 없어요. type 목록은 [DATA-MODEL](../architecture/DATA-MODEL.md#39-activity-append-only)을 따라요. 목업(`shared/mocks/handlers/activities.ts`)도 같은 쿼리 스키마·같은 커서 모양·같은 오류 코드로 응답해요.

## M1 MSW 구현 메모

| 항목                      | 내용                                                                                                                                                                                                                                                                                                                                                   |
| ------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| 구현 위치                 | 목업 API 서버: `apps/web/src/shared/mocks` (`http-server.ts`) + 실행기 `apps/web/scripts/mock-api.ts` (포트 `MOCK_API_PORT`, 기본 4000)                                                                                                                                                                                                                |
| 핸들러                    | 이 명세와 같은 경로·응답·오류 envelope. 요청은 contracts 스키마로 검증                                                                                                                                                                                                                                                                                 |
| 데이터                    | 메모리 DB(`shared/mocks/db.ts`), 약 30일치 카페 시드(`packages/domain/src/seed.ts`, 고정 난수 시드, 서버 시작 시점의 KST 오늘 기준). 서버를 다시 띄우거나 `__mock/reset`을 부르면 초기화                                                                                                                                                               |
| 지연                      | 응답마다 300~600ms 무작위. `NODE_ENV=test`에서는 0 (`__mock/*`은 항상 지연 없음)                                                                                                                                                                                                                                                                       |
| 오류 시뮬레이션           | 쿼리 `?__error=<CODE>`(`DAY_CLOSED`, `NOT_FOUND` 등 그 코드와 HTTP 상태, `1` 같은 값은 `INTERNAL`) 또는 개발용 토글로 해당 요청을 `INTERNAL` 등 오류로 응답해 에러 상태를 테스트해요                                                                                                                                                                   |
| 시나리오 전환 (개발 전용) | `POST /__mock/scenario` `{ "scenario": "default" \| "empty" \| "error" }` → `{ scenario }`. `default` = 시드, `empty` = 방금 가입한 새 매장(기본 카테고리 6개만, 모든 합계 0), `error` = 모든 API가 `INTERNAL` 500 (`__mock/*`은 예외). `GET /__mock/scenario`는 현재 값. `POST /__mock/reset`은 시드로 되돌리고 `default`로. M2에는 없어요            |
| 구현 순서                 | 핸들러 배열은 제어 API → 지연·`__error`·`error` 시나리오 미들웨어 → 리소스 핸들러 순이에요 (`shared/mocks/handlers/index.ts`). 새 핸들러는 맨 아래에 더해요                                                                                                                                                                                            |
| 세션                      | 로그인·가입은 입력과 관계없이 성공, 쿠키 플래그로 로그인 상태 표시. 시도 횟수 제한(3절)은 api와 같은 규칙으로 세요                                                                                                                                                                                                                                     |
| 규칙                      | `DAY_CLOSED`, `INSUFFICIENT_STOCK`, 카테고리 중복·마지막 보관 등 도메인 규칙도 mock에서 똑같이 적용해요                                                                                                                                                                                                                                                |
| 구현 범위 (입력 기초)     | 이 명세의 모든 엔드포인트(인증·매장·대시보드·매출·지출·카테고리·재고·마감·`GET /activities`)가 구현돼 있어요. 비즈니스 규칙은 `@chagok/domain`(`packages/domain`), `shared/mocks/operations/`는 메모리 DB를 읽고 쓰며 그 규칙을 부르는 저장소 어댑터, 라우팅은 `handlers/`(리소스마다 파일)예요                                                        |
| 목록 응답                 | 모든 목록은 `{ items }` 객체예요 (`/sales`, `/expenses`, `/expense-categories`, `/fixed-costs`, `/inventory-items`). `lowStock`은 쿼리 문자열 `true`/`false`                                                                                                                                                                                           |
| 오류 세부                 | 검증 실패는 `VALIDATION_ERROR` + `details[{ path, message }]`. 카테고리 이름 중복은 `CONFLICT` "이미 있는 카테고리예요"(`details` 경로 `name`), 마지막 카테고리 보관은 `CONFLICT` "카테고리는 하나 이상 있어야 해요". 지출 카테고리는 삭제 대신 보관(`archived`)하고, 이름을 바꾸면 지난 지출의 `categoryName`도 바뀌어요. 재고 조정은 마감과 무관해요 |
| 전환                      | M2: Next rewrites 대상(`API_ORIGIN`)을 NestJS로. UI 코드 변경 없음 (로컬은 `pnpm dev:full`, 완료: 8개 화면을 실제 api로 확인). 목적지는 `next build` 때 굳어져서 `API_ORIGIN`은 빌드와 실행 양쪽에 설정해요                                                                                                                                            |
| `GET /health`             | `{ ok: true, serverTime }` (`HealthSchema`). 목업은 서버 prefetch·hydrate 경로 확인용, api는 DB에 `SELECT 1`까지 해서 실패하면 `INTERNAL` 500이에요. 가동률 감시·컨테이너 HEALTHCHECK가 불러요 ([RUNBOOK](../ops/RUNBOOK.md))                                                                                                                          |
