# 차곡 데이터 모델

> 기준: [DECISIONS.md](../design/DECISIONS.md) · [PRD](../product/PRD.md) · [ARCHITECTURE](ARCHITECTURE.md) · [API-SPEC](../api/API-SPEC.md)

## 1. ERD

```mermaid
erDiagram
  User ||--|| Store : owns
  User ||--o{ Session : has
  Store ||--o{ SalesEntry : has
  Store ||--o{ ExpenseCategory : has
  Store ||--o{ Expense : has
  Store ||--o{ FixedCost : has
  Store ||--o{ InventoryItem : has
  Store ||--o{ DailyClosing : has
  Store ||--o{ Activity : has
  ExpenseCategory ||--o{ Expense : classifies
  InventoryItem ||--o{ StockAdjustment : has

  User {
    string id PK
    string email UK
    string passwordHash
    datetime createdAt
  }
  Session {
    string id PK "토큰 해시"
    string userId FK
    datetime expiresAt
    datetime createdAt
  }
  Store {
    string id PK
    string userId UK
    string name
    enum businessType
    enum taxType
    int defaultStartingCash
    datetime createdAt
  }
  SalesEntry {
    string id PK
    string storeId FK
    date businessDate
    int card
    int cash
    int transfer
    int delivery
    string memo
  }
  ExpenseCategory {
    string id PK
    string storeId FK
    string name
    int sortOrder
    boolean isDefault
    boolean vatDeductible
    datetime archivedAt
  }
  Expense {
    string id PK
    string storeId FK
    date businessDate
    string categoryId FK
    int amount
    string memo
  }
  FixedCost {
    string id PK
    string storeId FK
    string name
    int amount
    datetime archivedAt
  }
  InventoryItem {
    string id PK
    string storeId FK
    string name
    enum unit
    decimal quantity
    decimal minQuantity
    datetime archivedAt
  }
  StockAdjustment {
    string id PK
    string itemId FK
    decimal delta
    decimal quantityAfter
    datetime createdAt
  }
  DailyClosing {
    string id PK
    string storeId FK
    date businessDate
    enum status
    int startingCash
    int cashExpected
    int cashCounted
    int cashDiff
  }
  Activity {
    string id PK
    string storeId FK
    enum type
    string summary
    string refId
    datetime createdAt
  }
```

## 2. 공통 규칙

| 항목       | 규칙                                                                                        |
| ---------- | ------------------------------------------------------------------------------------------- |
| 금액       | 정수 원(KRW), 최대 9,999,999,999. int4(약 21억)를 넘어서 DB는 `BigInt`, API는 `number`      |
| 수량       | 소수 둘째 자리까지 `decimal(10,2)`                                                          |
| 영업일     | `businessDate` = KST 달력 날짜 `YYYY-MM-DD`                                                 |
| 타임스탬프 | ISO-8601 UTC                                                                                |
| ID         | 문자열 **cuid** (Prisma `@default(cuid())`, M2에서 확정)                                    |
| 범위       | 모든 매장 소속 데이터는 `storeId`로 범위가 제한돼요                                         |
| 파생 값    | 일 합계·월 누적·결제수단 비율·카테고리별 지출은 계산하고 저장하지 않아요 (마감 스냅샷 제외) |

## 3. 엔티티

### 3.1 User

| 필드         | 타입     | 제약                | 비고                              |
| ------------ | -------- | ------------------- | --------------------------------- |
| id           | string   | PK                  |                                   |
| email        | string   | unique, 이메일 형식 |                                   |
| passwordHash | string   | not null            | argon2 (M2). M1 mock은 저장 안 함 |
| createdAt    | datetime | not null            |                                   |

### 3.2 Store

| 필드                | 타입     | 제약                                                      | 비고                                                                                    |
| ------------------- | -------- | --------------------------------------------------------- | --------------------------------------------------------------------------------------- |
| id                  | string   | PK                                                        |                                                                                         |
| userId              | string   | FK, unique                                                | User 1 : Store 1                                                                        |
| name                | string   | 1~30자                                                    | 매장 이름                                                                               |
| businessType        | enum     | `cafe` `dessert` `bakery` `restaurant` `etc`              | 카페·디저트·베이커리·음식점·기타                                                        |
| taxType             | enum     | `unknown` `general` `simplified` `exempt`, 기본 `unknown` | 과세 유형: 모름·일반·간이·면세 (부가세 추정 [VAT-ESTIMATE](../product/VAT-ESTIMATE.md)) |
| defaultStartingCash | int      | ≥ 0, 기본 0                                               | 마감 화면 시작 시재의 기본값 (Won)                                                      |
| createdAt           | datetime | not null                                                  |                                                                                         |

### 3.3 SalesEntry

| 필드                  | 타입     | 제약     | 비고              |
| --------------------- | -------- | -------- | ----------------- |
| id                    | string   | PK       |                   |
| storeId               | string   | FK       |                   |
| businessDate          | date     | not null | 하루 여러 건 가능 |
| card                  | int      | ≥ 0      | 카드              |
| cash                  | int      | ≥ 0      | 현금              |
| transfer              | int      | ≥ 0      | 계좌이체          |
| delivery              | int      | ≥ 0      | 배달앱            |
| memo                  | string?  | ≤ 200자  |                   |
| createdAt / updatedAt | datetime | not null |                   |

- 네 금액 중 **하나 이상은 0보다 커야** 해요.
- `total = card + cash + transfer + delivery`는 파생 값이에요 (응답에는 편의상 포함).
- 인덱스: `(storeId, businessDate)`.

### 3.4 ExpenseCategory

| 필드          | 타입      | 제약                 | 비고                                                |
| ------------- | --------- | -------------------- | --------------------------------------------------- |
| id            | string    | PK                   |                                                     |
| storeId       | string    | FK                   |                                                     |
| name          | string    | 1~20자               | 보관되지 않은 카테고리 사이에서 매장 내 unique      |
| sortOrder     | int       | ≥ 0                  | 표시 순서                                           |
| isDefault     | boolean   | not null             | 가입 시 시드된 6개는 true                           |
| vatDeductible | boolean   | not null, 기본 false | 부가세 공제 대상. 직접 만든 카테고리는 false로 시작 |
| archivedAt    | datetime? |                      | 삭제 = 보관                                         |

- 가입 시 기본 6개 시드: 재료비, 인건비, 임대료, 공과금, 소모품, 기타.
- 기본 카테고리의 `vatDeductible`: 재료비·임대료·공과금·소모품은 true, 인건비·기타는 false예요. 기본값 규칙은 `packages/domain`의 `defaultExpenseCategories()` 한 곳에만 있어요 (가입·시드가 함께 써요).
- 이름 변경은 가능해요 (`isDefault`여도). 이름을 바꿔도 `vatDeductible`은 그대로예요 (이름으로 판단하지 않아요).
- 마이그레이션 `20261231000000_tax_type_vat_deductible`이 기존 행에 같은 기본값을 채워요: `isDefault`이고 이름이 재료비·임대료·공과금·소모품인 행(보관된 행 포함, 지난 지출 집계에 필요해요)만 true, 이미 이름을 바꾼 기본 카테고리와 직접 만든 카테고리는 false. 기존 매장의 `taxType`은 `unknown`이에요.
- 삭제는 보관이에요. 과거 지출은 보관된 카테고리를 계속 참조해요.
- 보관되지 않은 카테고리가 하나만 남으면 보관할 수 없어요.

### 3.5 Expense

| 필드                  | 타입     | 제약     | 비고                                                                   |
| --------------------- | -------- | -------- | ---------------------------------------------------------------------- |
| id                    | string   | PK       |                                                                        |
| storeId               | string   | FK       |                                                                        |
| businessDate          | date     | not null |                                                                        |
| categoryId            | string   | FK       | 보관된 카테고리도 허용(과거 기록). 새 지출은 보관된 카테고리 선택 불가 |
| amount                | int      | > 0      |                                                                        |
| memo                  | string?  | ≤ 200자  |                                                                        |
| createdAt / updatedAt | datetime | not null |                                                                        |

인덱스: `(storeId, businessDate)`, `(storeId, categoryId)`.

### 3.6 InventoryItem

| 필드                  | 타입          | 제약          | 비고              |
| --------------------- | ------------- | ------------- | ----------------- |
| id                    | string        | PK            |                   |
| storeId               | string        | FK            |                   |
| name                  | string        | 1~30자        |                   |
| unit                  | enum          | `ea` `kg` `L` | 라벨: 개 · kg · L |
| quantity              | decimal(10,2) | ≥ 0           | 현재 수량         |
| minQuantity           | decimal(10,2) | ≥ 0           | 최소 수량         |
| archivedAt            | datetime?     |               | 삭제 = 보관       |
| createdAt / updatedAt | datetime      | not null      |                   |

- **재고 부족** = `quantity < minQuantity` (파생, 저장 안 함). 같으면 부족이 아니에요.

### 3.7 StockAdjustment

| 필드          | 타입          | 제약     | 비고         |
| ------------- | ------------- | -------- | ------------ |
| id            | string        | PK       |              |
| itemId        | string        | FK       |              |
| delta         | decimal(10,2) | ≠ 0      | +/- 조정량   |
| quantityAfter | decimal(10,2) | ≥ 0      | 조정 후 수량 |
| createdAt     | datetime      | not null |              |

- 조정 결과가 0 미만이면 **거절**해요 (`INSUFFICIENT_STOCK`).
- 조정은 `InventoryItem.quantity` 갱신과 한 트랜잭션이에요.

### 3.8 DailyClosing

| 필드          | 타입      | 제약                | 비고                                                           |
| ------------- | --------- | ------------------- | -------------------------------------------------------------- |
| id            | string    | PK                  |                                                                |
| storeId       | string    | FK                  |                                                                |
| businessDate  | date      | unique per store    | `(storeId, businessDate)`                                      |
| status        | enum      | `closed` `reopened` |                                                                |
| salesByMethod | json      | 스냅샷              | `{card, cash, transfer, delivery}`                             |
| expenseTotal  | int       | 스냅샷              |                                                                |
| startingCash  | int       | ≥ 0                 | 마감 때 입력한 시작 시재. 기본값은 `Store.defaultStartingCash` |
| cashExpected  | int       | 스냅샷              | `startingCash` + 그날 현금 매출 합계                           |
| cashCounted   | int       | ≥ 0                 | 사용자가 센 금액                                               |
| cashDiff      | int       |                     | `cashCounted - cashExpected` (음수 가능)                       |
| memo          | string?   | ≤ 200자             |                                                                |
| closedAt      | datetime  | not null            |                                                                |
| reopenedAt    | datetime? |                     |                                                                |

- `closed`인 날짜의 매출·지출 생성·수정·삭제는 **409 `DAY_CLOSED`**.
- 재오픈 가능. 다시 마감하면 스냅샷을 덮어써요.
- 마감 기록이 없는 날은 "마감 전"이에요 (미리보기는 계산 값). API 응답에서는 `status: "open"`으로 내려가요 (저장되는 enum은 `closed` `reopened`).

### 3.9 Activity (append-only)

| 필드      | 타입     | 제약        | 비고                                   |
| --------- | -------- | ----------- | -------------------------------------- |
| id        | string   | PK          |                                        |
| storeId   | string   | FK          |                                        |
| type      | enum     | 아래 표     |                                        |
| summary   | string   | 해요체 문구 | 예) "카드 매출 120,000원을 입력했어요" |
| refId     | string?  |             | 대상 리소스 id (삭제된 경우도 보존)    |
| createdAt | datetime | not null    | 정렬·커서 기준                         |

| type                                                  | 발생 시점   |
| ----------------------------------------------------- | ----------- |
| `sale.created` `sale.updated` `sale.deleted`          | 매출 변경   |
| `expense.created` `expense.updated` `expense.deleted` | 지출 변경   |
| `stock.adjusted`                                      | 재고 조정   |
| `item.created`                                        | 품목 추가   |
| `day.closed` `day.reopened`                           | 마감·재오픈 |

수정·삭제·추가 불가(append-only). 대상이 사라져도 기록은 유지돼요.

### 3.10 Session (M2, 인증)

| 필드      | 타입     | 제약     | 비고                                                                      |
| --------- | -------- | -------- | ------------------------------------------------------------------------- |
| id        | string   | PK       | 무작위 토큰의 sha256 해시. 토큰 자체는 쿠키에만 있고 DB에 저장하지 않아요 |
| userId    | string   | FK       | User 삭제 시 같이 삭제. 인덱스 `(userId)`                                 |
| expiresAt | datetime | not null | 30일, 요청 때마다 슬라이딩 갱신                                           |
| createdAt | datetime | not null |                                                                           |

- 쿠키 `chagok_session`(`httpOnly`). 응답 스키마(contracts)에는 나오지 않아요.

### 3.10.1 둘러보기 계정과 지표

`demo@chagok.app`(`DEMO_ACCOUNT_EMAIL`)은 방문자가 쓰는 읽기 전용 데모 계정이고 매일 04:30 KST에 다시 만들어져요 (API-SPEC 3). 스키마 표시 컬럼은 없어요. **지표·집계 쿼리는 이 이메일의 사용자(와 그 매장·세션)를 제외해요** (예: `WHERE u.email <> 'demo@chagok.app'`). 안 그러면 방문자 수만큼 세션이 늘고 마감률·"꾸준한 매장" 같은 지표가 오염돼요.

### 3.11 Prisma 매핑 메모

- `DailyClosing.salesByMethod`(json)는 컬럼 네 개(`salesCard` `salesCash` `salesTransfer` `salesDelivery`)로 풀어 저장해요. API 응답에서 `salesByMethod` 객체로 다시 묶어요.
- `DailyClosing.cashCounted`·`cashDiff`는 마감 기록이 있으면 항상 값이 있어요. 응답의 `null`은 기록이 없는 `open`(미리보기)일 때만이에요.
- `Activity.type`은 DB enum이라 점 대신 밑줄 이름(`sale_created`)이고 `@map("sale.created")`로 DB·API 값은 점 표기예요.
- 영업일(`@db.Date`)은 UTC 자정 `Date`로 주고받고 시간대 보정을 하지 않아요 (`apps/api/src/shared/serialize.ts`).
- **테넌트 무결성**: `ExpenseCategory`에 `UNIQUE (id, storeId)`를 두고 `Expense`가 `(categoryId, storeId)`로 참조해서, 다른 매장의 카테고리를 지출에 쓸 수 없어요 (서비스 검사가 빠져도 DB가 막아요). `StockAdjustment`는 `storeId`가 없어서 `itemId`(→ 매장 범위가 있는 `InventoryItem`)로만 연결해요.
- **카테고리 이름 유일성**: 보관되지 않은 카테고리(`archivedAt IS NULL`) 사이에서 `(storeId, name)`이 유일해요. Prisma 스키마로 표현할 수 없는 부분 유니크 인덱스라 마이그레이션에 직접 적었어요 (`ExpenseCategory_storeId_name_active_key`). 서비스는 이 제약 위반(`P2002`)도 `CONFLICT`로 바꿔요.
- 스키마 원본은 `apps/api/prisma/schema.prisma`예요. 바꿀 때 이 문서도 같이 고쳐요.

### 3.12 FixedCost (월 고정비)

| 필드                  | 타입      | 제약     | 비고                                            |
| --------------------- | --------- | -------- | ----------------------------------------------- |
| id                    | string    | PK       |                                                 |
| storeId               | string    | FK       | Store 삭제 시 같이 삭제. 인덱스 `(storeId)`     |
| name                  | string    | 1~20자   | 같은 이름도 허용해요 (유일하지 않음)            |
| amount                | int       | > 0      | 매달 나가는 금액, ≤ 9,999,999,999 (DB는 BigInt) |
| archivedAt            | datetime? |          | 삭제 = 보관                                     |
| createdAt / updatedAt | datetime  | not null | 목록은 `createdAt`, `id` 오름차순 (등록한 순서) |

- 월세·전기·수도처럼 지출에 따로 적는 돈은 넣지 않는 항목이에요 (넣으면 "남은 돈"에서 두 번 빠져요, 004 C3). 자동으로 지출을 만들지 않고, 결제일·지출과의 겹침 검사도 없어요.
- **금액을 바꾸면 이번 달 1일부터 적용돼요.** 금액 이력은 남기지 않아서(`updatedAt`만 갱신) 지난 달도 지금 금액으로 계산해요. 삭제(보관)도 같아요. 이 의미를 C3의 계산이 따라요.
- 운영 기록(`Activity`)은 남기지 않아요 (카테고리와 같아요).
- 마이그레이션 `20261231100000_fixed_costs`. 기존 매장은 고정비가 없는 상태로 시작해요.

## 4. 파생 값

| 값                 | 계산                                                                    |
| ------------------ | ----------------------------------------------------------------------- |
| 일 매출 합계       | 해당 날짜 SalesEntry 네 금액 합                                         |
| 일 결제수단별 합계 | 해당 날짜 결제수단별 합                                                 |
| 일 지출 합계       | 해당 날짜 Expense.amount 합                                             |
| 월 누적            | 해당 월 1일~기준일 합                                                   |
| 지출 카테고리별    | 월 누적 기준 groupBy categoryId, 금액 내림차순                          |
| 재고 부족          | `quantity < minQuantity` (API: 품목 필드 `isLow`, 목록 필터 `lowStock`) |
| 예상 현금          | `cashExpected = startingCash + 해당 날짜 현금 매출 합계`                |
| 현금 차액          | `cashDiff = cashCounted − cashExpected` (음수 가능)                     |

> 현금 지출은 시재에 반영하지 않아요(M1). 결정 근거는 [PRD 결정된 질문](../product/PRD.md#9-결정된-질문)을 참고해요.

## 5. contracts 매핑

`packages/contracts/src/`에 도메인당 `*.contract.ts` 하나예요. ✅는 만들어 둔 것이고, 나머지는 해당 슬라이스에서 추가해요.

| 엔티티                         | 파일                                                                                                      | 상태 |
| ------------------------------ | --------------------------------------------------------------------------------------------------------- | ---- |
| Store                          | `store.contract.ts` (`StoreSchema`)                                                                       | ✅   |
| User                           | `auth.contract.ts`                                                                                        |      |
| SalesEntry                     | `sales.contract.ts` (`SalesEntrySchema`, `SalesByMethodSchema`)                                           | ✅   |
| Expense, ExpenseCategory       | `expenses.contract.ts` (`ExpenseSchema`, `ExpenseCategoryEntitySchema`)                                   | ✅   |
| FixedCost                      | `fixed-costs.contract.ts` (`FixedCostSchema`, `CreateFixedCostInputSchema`, `UpdateFixedCostInputSchema`) | ✅   |
| InventoryItem, StockAdjustment | `inventory.contract.ts` (`InventoryItemSchema`, `StockAdjustmentSchema`, `QuantitySchema`)                | ✅   |
| DailyClosing                   | `closing.contract.ts` (`ClosingSchema`, API 모양: `date`·`open` 포함)                                     | ✅   |
| Activity                       | `activity.contract.ts` (`ActivitySchema`)                                                                 | ✅   |
| 대시보드 응답·쿼리             | `dashboard.contract.ts` (`DashboardSchema`, `DashboardQuerySchema`)                                       | ✅   |

- 지금은 엔티티(응답) 스키마만 있어요. `Create*Input`·`Update*Input`은 각 슬라이스에서 추가해요.
- 응답에는 `storeId`·`archivedAt`·`passwordHash`를 싣지 않아요 (단일 매장, 보관된 항목은 목록에서 빠져요). `archivedAt`은 보관 기능을 만들 때 DB 쪽 타입에만 더해요.
- `ExpenseCategoryEntitySchema`가 카테고리 엔티티예요 (이전의 문자열 `ExpenseCategorySchema`는 없앴어요). 기본 6개 이름은 `DEFAULT_EXPENSE_CATEGORIES`로 남아 있어요.
- `IsoDateSchema`는 형식에 더해 `2026-02-31` 같은 없는 날짜도 거절해요.
