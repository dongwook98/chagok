# 차곡 용어집

> 화면 문구와 코드 이름을 맞추는 표예요. 이름은 [DATA-MODEL](architecture/DATA-MODEL.md)·[API-SPEC](api/API-SPEC.md)과 정확히 같아요. 다르면 세 문서를 함께 맞춰요. 화면 문구는 [UX-WRITING](UX-WRITING.md).
> 코드: 타입·스키마는 PascalCase, 필드·변수는 camelCase, enum 값은 소문자 그대로.

## 핵심 용어

| 한글 용어       | 코드 이름                                                                            | 정의                                                                                                                                  | 예시                                      |
| --------------- | ------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------- |
| 매장            | `Store` / `store`                                                                    | 사용자 1명이 가진 가게 1개. 모든 데이터는 매장 범위예요 (URL에 storeId 없음)                                                          | "민지네 카페"                             |
| 업종            | `businessType`                                                                       | 매장 업종 enum: `cafe` `dessert` `bakery` `restaurant` `etc` ↔ 카페·디저트·베이커리·음식점·기타                                       | `"businessType": "cafe"`                  |
| 영업일          | `businessDate`                                                                       | KST 달력 날짜 `YYYY-MM-DD`. 매출·지출·마감의 기준 날짜이고 입력할 때 바꿀 수 있어요                                                   | `"2026-12-18"`                            |
| 매출            | `SalesEntry` (`sale`)                                                                | 한 번의 매출 입력. 결제수단별 금액 4개를 한 번에 담고, 하루에 여러 건 가능                                                            | 카드 120,000원 + 현금 30,000원            |
| 매출 합계       | `total`                                                                              | 한 매출 건의 `card + cash + transfer + delivery` (파생, 응답에 포함). 날짜·기간 합계도 `total`                                        | `150000`                                  |
| 결제수단        | `paymentMethod`                                                                      | `card`(카드) · `cash`(현금) · `transfer`(계좌이체) · `delivery`(배달앱). 필드 이름 그대로 `SalesEntry`에 있고, 묶음은 `salesByMethod` | `{ card, cash, transfer, delivery }`      |
| 결제수단별 합계 | `salesByMethod`                                                                      | 결제수단별 금액 묶음 (대시보드 `today.salesByMethod`, 마감 `salesByMethod`, 매출 요약 `salesByMethod`)                                | `{ "card": 300000, "cash": 82000, … }`    |
| 지출            | `Expense` (`expense`)                                                                | 항목별 지출 1건. 날짜·카테고리·금액(>0)·메모                                                                                          | 재료비 85,000원 (원두)                    |
| 지출 카테고리   | `ExpenseCategory` / `expenseCategory` (`categoryId`, `categoryName`)                 | 지출 분류. 기본 6개(재료비·인건비·임대료·공과금·소모품·기타), 추가·이름 변경 가능, 삭제는 보관                                        | `{ "id": "c_1", "name": "재료비" }`       |
| 재고 품목       | `InventoryItem` / `inventoryItem`                                                    | 재고로 관리하는 한 가지 재료·물품                                                                                                     | 우유                                      |
| 단위            | `unit`                                                                               | `ea`(개) · `kg` · `L`. 화면 라벨은 개·kg·L                                                                                            | `"unit": "ea"` → "2개"                    |
| 현재 수량       | `quantity`                                                                           | 품목의 현재 재고량, `decimal(10,2)`, 0 이상                                                                                           | `1.5` → "1.5kg"                           |
| 최소 수량       | `minQuantity`                                                                        | 이보다 적어지면 재고 부족인 기준 수량                                                                                                 | `5`                                       |
| 재고 부족       | `lowStock` (목록·쿼리 `?lowStock=true`, 대시보드 `lowStock[]`) · `isLow` (품목 필드) | `quantity < minQuantity` (파생, 저장 안 함, 같으면 부족 아님)                                                                         | 우유 2L / 최소 5L → 재고 부족             |
| 재고 조정       | `StockAdjustment` / `stockAdjustment` (`adjustments`)                                | 수량을 +/-로 바꾸는 행위. 결과가 0 미만이면 거절 (`INSUFFICIENT_STOCK`)                                                               | `POST /inventory-items/:id/adjustments`   |
| 조정량          | `delta`                                                                              | 조정할 증감량. 0이 아니고 늘리기는 +, 줄이기는 −. 조정 후 수량은 `quantityAfter`                                                      | `{ "delta": -3 }`                         |
| 일일 마감       | `DailyClosing` / `dailyClosing` (`closing`)                                          | 하루 기록을 스냅샷으로 저장하고 잠그는 것. 매장·날짜당 1개                                                                            | 12월 18일 마감                            |
| 마감 상태       | `status`                                                                             | 저장값 `closed` · `reopened`. API 응답은 기록이 없으면 `open` (마감 전)                                                               | `"status": "closed"`                      |
| 시작 시재       | `startingCash`                                                                       | 영업 시작 때 서랍에 둔 현금(거스름돈). 마감 때 입력하고 기본값은 `Store.defaultStartingCash`                                          | 50,000원                                  |
| 기본 시작 시재  | `defaultStartingCash`                                                                | 설정에 저장하는 시작 시재 기본값 (`Store` 필드, 0 이상, 기본 0)                                                                       | 50,000원                                  |
| 예상 현금       | `cashExpected`                                                                       | 서랍에 있어야 할 현금 = `startingCash` + 그날 현금 매출 합계 (현금 지출은 M1 미반영)                                                  | 50,000 + 82,000 = 132,000원               |
| 실제 현금       | `cashCounted`                                                                        | 사장님이 직접 센 현금 (0 이상)                                                                                                        | 130,000원                                 |
| 차액            | `cashDiff`                                                                           | `cashCounted − cashExpected`. 음수는 부족, 양수는 남음                                                                                | -2,000원 ("2,000원 부족해요")             |
| 재오픈          | `reopen` (`POST /closings/:date/reopen`, `reopenedAt`, `status: "reopened"`)         | 마감한 날을 다시 열어 수정 가능하게 하는 것. 다시 마감하면 스냅샷을 덮어써요                                                          | "마감 다시 열기"                          |
| 보관            | `archive` (`archivedAt`)                                                             | 삭제 = 목록에서 숨김. 카테고리·재고 품목에 적용, 과거 기록은 유지, 복구는 M1 범위 밖                                                  | 보관된 카테고리 이름이 과거 지출에 남아요 |
| 운영 기록       | `Activity` / `activity` (`activities`, `recentActivities`)                           | 입력·수정·삭제·조정·마감 등을 자동으로 쌓는 append-only 기록. `type` + 해요체 `summary`                                               | "카드 매출 120,000원을 입력했어요"        |
| 월 누적         | `monthToDate`                                                                        | 해당 월 1일부터 기준일까지 합계 (`sales`, `expenses`)                                                                                 | 이번 달 매출 8,420,000원                  |
| 매출 추이       | `salesTrend`                                                                         | 최근 `range`일(7 또는 30)의 날짜별 매출 `{ date, total }`, 날짜 오름차순, 없는 날은 0                                                 | 대시보드 막대 차트                        |

## 보조 용어

| 한글 용어       | 코드 이름                    | 정의                                                                                                              | 예시                                      |
| --------------- | ---------------------------- | ----------------------------------------------------------------------------------------------------------------- | ----------------------------------------- |
| 오늘            | `todayKst()` / `date`        | KST 기준 오늘. 대시보드는 항상 오늘                                                                               | 12월 18일 (목)                            |
| 어제 비교       | `compareYesterday.salesDiff` | 오늘 − 어제 매출 (음수 가능)                                                                                      | `52000` → "어제보다 52,000원 더 벌었어요" |
| 지출 카테고리별 | `expenseByCategory`          | 월 누적 카테고리별 지출 합계, 금액 내림차순                                                                       | `{ categoryId, name, amount }`            |
| 기간            | `from`, `to`                 | 목록 필터 (양 끝 포함, 최대 92일)                                                                                 | `?from=2026-12-01&to=2026-12-18`          |
| 입력 시트       | `QuickEntrySheet`            | ＋ 입력으로 여는 전역 시트 (모바일 바텀시트 / 데스크탑 다이얼로그)                                                | 매출·지출·재고 선택                       |
| 세션            | `Session` (`SessionSchema`)  | 로그인 응답 `{ user, store }`                                                                                     | `POST /auth/login`                        |
| 오류 코드       | `error.code`                 | `VALIDATION_ERROR` `UNAUTHORIZED` `FORBIDDEN` `NOT_FOUND` `CONFLICT` `DAY_CLOSED` `INSUFFICIENT_STOCK` `INTERNAL` | [UX-WRITING 4](UX-WRITING.md#4-오류-문구) |
| 읽기 전용       | -                            | 마감된 날의 매출·지출 화면 상태. "마감했어요" 배지 + `DAY_CLOSED` 안내                                            |                                           |

## 이름 규칙

| 대상                 | 규칙                                                                                                                      |
| -------------------- | ------------------------------------------------------------------------------------------------------------------------- |
| 엔티티·스키마        | PascalCase (`SalesEntry`, `CreateSalesEntryInputSchema`)                                                                  |
| 필드·변수·쿼리 키 값 | camelCase (`businessDate`, `cashDiff`). 쿼리 키 첫 요소는 kebab-case 복수형 (`'expense-categories'`, `'inventory-items'`) |
| enum 값              | 소문자 (`cafe`, `ea`, `closed`), 단위만 `L` 대문자                                                                        |
| Activity `type`      | `도메인.동작` (`sale.created`, `day.closed`)                                                                              |
| 화면 문구            | 코드 이름을 노출하지 않아요 ("현금 시재" 제목 외에는 "시재" 대신 "현금")                                                  |
