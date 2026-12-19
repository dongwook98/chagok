# ＋ 입력 시트 (Quick Entry)

> 공통: [README](README.md) · 문구: [UX-WRITING](../UX-WRITING.md) · 컴포넌트: `BottomSheet` `NumberKeypad` `SegmentedControl` ([COMPONENT-GUIDE](../design/COMPONENT-GUIDE.md))
> 구현: `domains/app-shell`의 `QuickEntrySheet` (sales의 `AddSaleForm`, expenses의 `AddExpenseForm`, inventory의 `AdjustStockForm` 조합). 라우트가 아니라 모든 `(app)` 화면에서 여는 전역 시트예요.

## 1. 목적 · 핵심 숫자 · 핵심 CTA

| 항목      | 내용                                                                                                  |
| --------- | ----------------------------------------------------------------------------------------------------- |
| 목적      | 어느 화면에서든 손님 사이에 10초 안에 매출·지출을 넣고, 재고를 조정해요                               |
| 핵심 숫자 | 입력 중인 금액 (매출은 **합계**, 지출은 **금액**, 재고는 **조정 후 수량**) — 모바일 `text-display-sm` |
| 핵심 CTA  | **저장** (`Button primary lg`, 시트당 하나)                                                           |

## 2. 진입점

| 환경                    | 진입점                                                                         | 동작                                                  |
| ----------------------- | ------------------------------------------------------------------------------ | ----------------------------------------------------- |
| 모바일·태블릿(&lt;1024) | 하단 탭 가운데 `Plus` 버튼 (`aria-label` "입력하기", `aria-haspopup="dialog"`) | `BottomSheet` 열기 → 1단계                            |
| 데스크탑(≥1024)         | 사이드바 상단 "＋ 입력" 버튼 (`BTN.quickEntry`)                                | `Dialog` 열기 → 1단계                                 |
| 화면 내 액션            | 빈 상태 "매출 입력"·"지출 입력", 재고 행 "조정", 매출·지출 화면 CTA            | 종류를 미리 지정해서 **1단계를 건너뛰고** 해당 폼으로 |

`sales`·`expenses`는 `app-shell`을 가져올 수 없어서, 화면 CTA는 라우트(`page.tsx`)가 `app-shell`의 `QuickEntryButton`(`type="sale" | "expense" | "stock"`)을 화면 컴포넌트의 ReactNode 슬롯(지출은 `addAction`)으로 넘겨요.

UI 상태(Zustand `useQuickEntryStore`): `{ isOpen, type: 'sale' \| 'expense' \| 'stock' \| null, date, itemId, lastExpenseCategoryId, canGoBack }`. 서버 데이터는 두지 않아요. 열림 플래그는 `open()` 액션과 이름이 겹쳐서 `isOpen`이고, `canGoBack`은 종류 없이 열었을 때만 `true`(미리 정해서 열면 "이전" 버튼이 없어요). 액션: `open(type?, { date?, itemId? })`, `selectType`, `back`, `close`(저장한 마지막 지출 카테고리는 남겨요), `setLastExpenseCategoryId`.

## 3. 레이아웃

| 환경    | 컨테이너                                                                                                                                                                                               |
| ------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| &lt;768 | `BottomSheet`: 상단 radius `rounded-t-sheet`, `shadow-overlay`, 드래그 핸들, 배경 딤, 하단 safe-area. 높이는 내용만큼(최대 `100dvh − 16px`), 넘치면 본문만 스크롤하고 **키패드·저장 버튼은 하단 고정** |
| ≥768    | 중앙 `Dialog` 폭 480px, `rounded-sheet`, `shadow-overlay`. **키패드 숨김**, 금액은 `MoneyField`(`inputMode="numeric"`, 쉼표 포맷)로 직접 입력                                                          |

### 1단계: 종류 선택

```
┌ 입력하기                                  [X] ┐
│ ┌ [TrendingUp]  매출 입력                  ›┐ │
│ │               카드·현금·계좌이체·배달앱    │ │
│ ├ [Receipt]     지출 입력                  ›┤ │
│ │               재료비·인건비 등             │ │
│ └ [Package]     재고 조정                  ›┘ │
│                 수량 늘리기·줄이기            │
└────────────────────────────────────────────┘
```

`ListItem` 3개 (최소 높이 56px, 아이콘 `primary-tint`/`expense-tint`/`warning-tint` 원). 항목 선택 즉시 2단계로. 이 단계에는 `primary` 버튼이 없어요.

### 2단계-A: 매출 (모바일)

```
┌ [‹]  매출 입력                               [X] ┐
│ 12월 18일 (금) 오늘  [CalendarDays]   (날짜 변경) │
│ 오늘 지금까지 482,000원          caption text-sub │
│ ┌ 합계   150,000원   text-display-sm  aria-live ┐ │
│ ├ 카드        120,000원  ◀ 활성(bg-primary-tint) ┤ │
│ ├ 현금         30,000원                          ┤ │
│ ├ 계좌이체          0원                          ┤ │
│ ├ 배달앱            0원                          ┤ │
│ └ + 메모 추가                                    ┘ │
│ [DAY_CLOSED 안내 — 해당될 때만]                   │
│ ┌ 1  2  3 ┐                                       │
│ │ 4  5  6 │  NumberKeypad (키 56px+, surface-sunken)
│ │ 7  8  9 │                                       │
│ └ 00 0  ⌫ ┘                                       │
│ [            저장  (primary lg)                  ] │
└──────────────────────────────────────────────────┘
```

### 2단계-B: 지출

날짜 → **카테고리** (가로 스크롤 칩 `radiogroup`, 선택 `bg-primary-tint text-primary`) → **금액** `display-sm` → `NumberKeypad` → "+ 메모 추가" → 저장.

### 2단계-C: 재고 조정

1. 품목 선택: 검색 입력(`TextField`, 품목 이름 필터) + `ListItem` 목록 (이름 · "7L" · 재고 부족이면 `Badge`).
2. 품목 선택 후: 품목 이름 `title-3`, "현재 7L"(`label text-sub`), `SegmentedControl` "줄이기 \| 늘리기", 수량 `display-sm` + `NumberKeypad variant="decimal"`, 결과 미리보기 "조정 후 4L", 저장.
3. 재고 화면의 행에서 진입하면 1번을 건너뛰어요.

## 4. 데이터

| 폼   | 조회 (시트 안)                                                                                                                             | mutation                                | 성공 시 invalidate                                |
| ---- | ------------------------------------------------------------------------------------------------------------------------------------------ | --------------------------------------- | ------------------------------------------------- |
| 매출 | `GET /sales/summary?date=` → `['sales','summary',date]` (헤더 "오늘 지금까지 …"), `GET /closings/:date` → `['closings', date]` (마감 여부) | `POST /sales`                           | `sales`, `dashboard`, `closings`, `activities`    |
| 지출 | `GET /expense-categories` → `['expense-categories']`, `['closings', date]`                                                                 | `POST /expenses`                        | `expenses`, `dashboard`, `closings`, `activities` |
| 재고 | `GET /inventory-items` → `['inventory-items', {}]`                                                                                         | `POST /inventory-items/:id/adjustments` | `inventory-items`, `dashboard`, `activities`      |

저장 성공 → 시트 닫기 → 토스트(`TOAST.sale.created` / `TOAST.expense.created` / `TOAST.stock.*`) → 포커스를 시트를 연 버튼으로 복귀. 대시보드를 보고 있으면 숫자가 새로고침 없이 갱신돼요 (FR-DASH-06).

### 슬롯 계약 (2단계 폼 ↔ 쉘)

시트 본체 `QuickEntrySheet`(`domains/app-shell`)는 2단계에 아래 세 컴포넌트를 **그대로 그려요**. 각 도메인이 실제 폼을 만들 때 props를 바꾸지 않아요 (바꾸려면 이 절과 쉘을 먼저 고쳐요). 지금 코드는 "곧 입력할 수 있어요" 자리표시 스텁이에요.

| 슬롯                   | import                | props                                                                                                        |
| ---------------------- | --------------------- | ------------------------------------------------------------------------------------------------------------ |
| 매출 `AddSaleForm`     | `@/domains/sales`     | `date: IsoDate`, `onDone: () => void`, `onCancel?: () => void`, `onDirtyChange?: (isDirty: boolean) => void` |
| 지출 `AddExpenseForm`  | `@/domains/expenses`  | 위와 같고 `defaultCategoryId: string \| null` 추가, `onDone: (saved: { categoryId: string }) => void`        |
| 재고 `AdjustStockForm` | `@/domains/inventory` | `itemId?: string`, `onDone`, `onCancel?`, `onDirtyChange?` (날짜 없음)                                       |

역할 나눔

- **쉘이 맡아요**: 제목(`QUICK.*.title`), 이전·닫기 버튼, 딤·Esc 닫기, 포커스를 시트를 연 버튼으로 복귀, 입력값이 있을 때 닫기·이전 확인(`CONFIRM.discardSheet`, "닫기" / "계속 입력"), `lastExpenseCategoryId` 저장, 시트 닫기.
- **폼이 맡아요**: 날짜 필드(`date`는 처음 값일 뿐), 금액·키패드, 카테고리·품목 선택, 검증, 저장 버튼과 저장 중 상태, 성공 토스트, `DAY_CLOSED`·서버 오류 표시(입력값 보존), 성공 후 `onDone` 호출. 닫기(`close`)는 직접 부르지 않고 `onDone`으로 알려요.
- `onDirtyChange`: 기본값에서 바뀌면 `true`, 다시 같아지거나 저장하면 `false`. 기본 카테고리·오늘 날짜는 dirty가 아니에요. 저장 중에는 폼이 닫기를 막아요(`onCancel` 버튼 비활성).
- **레이아웃**: 폼 루트는 `flex min-h-0 flex-1 flex-col`(쉘이 `BottomSheet`/`Dialog`를 `body="fill"`로 열어요). 스크롤 영역은 `flex-1 overflow-y-auto px-5`, 키패드·저장 버튼은 `shrink-0 px-5 pb-5`로 아래에 고정해요. 데스크탑에서 `onCancel`은 "취소" 버튼에 연결해요.
- 폼은 `QuickEntrySheet`가 `key`로 종류마다 새로 만들어요. 재고 `itemId`가 있으면 품목 선택 단계를 건너뛰어요.

## 5. 상태

| 상태      | 처리                                                                                                                                                                                                                                                  |
| --------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 로딩      | 카테고리·품목 목록 로딩 중 해당 영역에 `LoadingState`(작게). 금액 키패드는 바로 쓸 수 있어요                                                                                                                                                          |
| 빈 상태   | 재고 선택에 품목이 없으면 `EMPTY.stockPicker` (액션 → `/inventory`)                                                                                                                                                                                   |
| 에러      | 목록 조회 실패: 영역 안 `ErrorState`(작게) + "다시 시도". 저장 실패: 시트 안 인라인 알림 `ERR.*` (시트는 유지, 입력값 보존), `ERR.INTERNAL`·`ERR.NETWORK`는 `role="alert"`                                                                            |
| 마감된 날 | 선택한 날짜의 `['closings', date]`가 `closed`이면 폼 상단에 `warning-tint` 알림 `ERR.DAY_CLOSED` + 링크 `TEXT.dayClosed.link`(→ `/closing`), **저장 버튼 비활성**. 마감 조회가 늦은 사이 저장해서 서버가 `DAY_CLOSED`를 돌려줘도 같은 알림을 보여줘요 |

## 6. 인터랙션 · 검증

### 매출 폼 (`CreateSalesEntryInput`)

| 필드                | 기본값     | 규칙                                              | 오류 키                                                  |
| ------------------- | ---------- | ------------------------------------------------- | -------------------------------------------------------- |
| 날짜 `businessDate` | 오늘(KST)  | 필수, 오늘 이전만 (Q5: 과거 허용, 마감된 날 불가) | `VAL.date.required` `VAL.date.future` / `ERR.DAY_CLOSED` |
| 카드 `card`         | 0          | 0 이상 정수                                       | `VAL.sale.amount.min` `VAL.sale.amount.max`              |
| 현금 `cash`         | 0          | 〃                                                | 〃                                                       |
| 계좌이체 `transfer` | 0          | 〃                                                | 〃                                                       |
| 배달앱 `delivery`   | 0          | 〃                                                | 〃                                                       |
| (합계)              | 네 금액 합 | **하나 이상 > 0**                                 | `VAL.sale.anyPositive` (합계 아래)                       |
| 메모 `memo`         | 비움       | 선택, ≤ 200자                                     | `VAL.memo.max`                                           |

### 지출 폼 (`CreateExpenseInput`)

| 필드                  | 기본값                                                             | 규칙                                         | 오류 키                                             |
| --------------------- | ------------------------------------------------------------------ | -------------------------------------------- | --------------------------------------------------- |
| 날짜 `businessDate`   | 오늘                                                               | 매출과 동일                                  | 〃                                                  |
| 카테고리 `categoryId` | **마지막 사용 항목** (`lastExpenseCategoryId`, 없으면 첫 카테고리) | 필수, 보관된 카테고리 선택 불가(목록에 없음) | `VAL.expense.category.required`                     |
| 금액 `amount`         | 비움                                                               | > 0 정수, ≤ 9,999,999,999                    | `VAL.expense.amount.positive` `VAL.sale.amount.max` |
| 메모 `memo`           | 비움                                                               | 선택, ≤ 200자                                | `VAL.memo.max`                                      |

### 재고 조정 폼 (`CreateStockAdjustmentInput`)

| 필드         | 규칙                                                                               | 오류 키                                                               |
| ------------ | ---------------------------------------------------------------------------------- | --------------------------------------------------------------------- |
| 품목         | 필수                                                                               | - (선택 전에는 다음 단계 없음)                                        |
| 방향         | 줄이기 \| 늘리기 (`delta` 부호). 기본값 **늘리기** (재고 부족 오류가 나지 않는 쪽) | -                                                                     |
| 수량 `delta` | ≠ 0, 소수 둘째 자리까지, 줄이기는 `현재 수량` 이하                                 | `VAL.delta.required` `VAL.quantity.decimals` `VAL.delta.insufficient` |

### 키패드·키보드

| 항목        | 규칙                                                                                                                              |
| ----------- | --------------------------------------------------------------------------------------------------------------------------------- |
| 키패드 입력 | 숫자 키는 **활성 필드**에 자릿수를 덧붙여요. "00"은 0 두 개, ⌫는 한 자리 삭제, 최대 10자리(9,999,999,999). 빈 값은 `0원`으로 표시 |
| 활성 필드   | 매출은 네 결제수단 행을 눌러 전환 (활성 행 `bg-primary-tint`, `aria-current="true"`). 시트가 열리면 카드 행이 활성                |
| 물리 키보드 | 숫자·Backspace는 키패드와 같이 동작. Tab 이동, Enter = 저장(폼 유효할 때), Esc = 닫기                                             |
| 재고 키패드 | `decimal` 변형: "00" 자리에 "." (소수점은 한 번, 둘째 자리까지)                                                                   |
| 저장 버튼   | 폼이 유효해야 활성. 제출 중 `loading`(`aria-busy`), 중복 제출 방지                                                                |
| 닫기        | X·딤 클릭·Esc. 입력값이 있으면 `CONFIRM.discardSheet`. 값이 없으면 바로 닫아요                                                    |
| 메모        | "+ 메모 추가"를 누르면 `textarea`가 펼쳐지고 OS 키보드가 열려요 (키패드는 숨김). 200자 카운터 `caption`                           |

### 포커스 순서

| 환경         | 순서                                                                                                                                                        |
| ------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 시트 열림    | 첫 입력(1단계는 첫 `ListItem`, 매출은 카드 행, 지출은 카테고리 선택 칩) → 날짜 → … → 키패드(모바일) → 저장 → 닫기 X. 포커스 트랩, 닫으면 진입 버튼으로 복귀 |
| 매출(Dialog) | 날짜 → 카드 → 현금 → 계좌이체 → 배달앱 → 메모 → 저장 → 취소                                                                                                 |

## 7. 문구

| 위치                              | 문구                                                                                                    |
| --------------------------------- | ------------------------------------------------------------------------------------------------------- |
| 1단계 제목                        | 입력하기                                                                                                |
| 종류                              | 매출 입력 / 지출 입력 / 재고 조정 (`BTN.addSale` `BTN.addExpense` `BTN.adjustStock`)                    |
| 종류 설명                         | 카드·현금·계좌이체·배달앱 / 재료비·인건비 등 / 수량 늘리기·줄이기                                       |
| 매출 제목 / 지출 제목 / 재고 제목 | 매출 입력 / 지출 입력 / 재고 조정                                                                       |
| 매출 헤더                         | 오늘 지금까지 {금액}원 (선택한 날짜가 오늘이 아니면 "{M월 D일}은 {금액}원")                             |
| 결제수단 라벨                     | 카드 / 현금 / 계좌이체 / 배달앱                                                                         |
| 합계 라벨                         | 합계                                                                                                    |
| 필드 라벨                         | 날짜 · 카테고리 · 금액 · 메모(선택) · 품목 · 수량                                                       |
| 메모                              | 메모 추가 · placeholder "예) 점심 장사" (매출) / "예) 원두" (지출)                                      |
| 재고                              | 줄이기 · 늘리기 · 현재 {수량}{단위} · 조정 후 {수량}{단위}                                              |
| 버튼                              | 저장 (`BTN.save`), 취소 (`BTN.cancel`)                                                                  |
| 성공·오류·확인                    | `TOAST.sale.created` `TOAST.expense.created` `TOAST.stock.*` / `ERR.*` `VAL.*` / `CONFIRM.discardSheet` |

## 8. 접근성 체크

- [ ] 시트·다이얼로그 `role="dialog"` `aria-modal="true"`, 제목과 `aria-labelledby` 연결, 포커스 트랩, Esc 닫기, 닫으면 진입 버튼으로 포커스 복귀.
- [ ] **합계 라이브 영역**: 합계·조정 후 수량·차액 텍스트에 `aria-live="polite"` `aria-atomic="true"` (키 입력마다 읽지 않도록 300ms 디바운스).
- [ ] 키패드 각 키 `aria-label` ("1", "0 두 개", "지우기"), 활성 필드는 `aria-current`, 물리 키보드 동일 동작.
- [ ] 필드 오류는 `aria-invalid` + `aria-describedby`로 오류 문구 연결, 제출 실패 시 첫 오류 필드로 포커스.
- [ ] 카테고리 칩 `role="radiogroup"` + 좌우 화살표, `aria-checked`.
- [ ] `DAY_CLOSED` 알림 `role="alert"`, 저장 버튼 `aria-disabled` + 이유 연결.
- [ ] 터치 영역 ≥ 44px (키 56px+), `focus-visible` 링, 색만으로 활성 필드를 구분하지 않아요 (굵은 라벨/체크 표시 병행).
- [ ] `prefers-reduced-motion`이면 시트 슬라이드 모션 정지.

## 9. 관련 FR

FR-SALES-01 · 02 · 05 · FR-EXP-01 · FR-INV-02 · FR-DASH-06 · FR-CLOSE-05 · FR-NAV-02
