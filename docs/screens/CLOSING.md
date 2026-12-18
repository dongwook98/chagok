# 일일 마감 `/closing`

> 공통: [README](README.md) · 문구: [UX-WRITING](../UX-WRITING.md) · 흐름: [USER-FLOWS (c)](../USER-FLOWS.md#c-일일-마감)
> 규칙 근거: [PRD §9 Q1·Q2](../product/PRD.md#9-결정된-질문), [DATA-MODEL DailyClosing](../architecture/DATA-MODEL.md)

## 1. 목적 · 핵심 숫자 · 핵심 CTA

| 항목 | 내용 |
|---|---|
| 목적 | 하루 매출·지출을 확인하고 서랍 현금을 세어 차액을 확인한 뒤, 그날 기록을 잠가요 |
| 핵심 숫자 | **현금 차액** (`cashDiff`, 실제 현금 입력 전에는 **예상 현금**). `display-sm`/`display`, 부호 포함 `+2,000원` / `-2,000원` |
| 핵심 CTA | **마감하기** (`Button primary lg`, 마감 전·재오픈 상태). 마감 후에는 `secondary` "마감 다시 열기" |
| 날짜 | 기본 오늘(KST). 헤더의 날짜 이동(`ChevronLeft`/`ChevronRight` + 날짜 선택)으로 **마감 안 된 과거 날짜**도 마감할 수 있어요 (Q5). 미래 날짜 불가. `?date=YYYY-MM-DD` 지원 |

## 2. 레이아웃

### 모바일 (&lt;768) — 위에서 아래 순서

```
┌ header: 마감   [‹] 12월 18일 (목) [›]  [마감 전]   [Store] ┐
│ ┌ 1 오늘 합계 ──────────────────────────────────────┐ │
│ │ 카드 300,000원 · 현금 82,000원                     │ │
│ │ 계좌이체 0원 · 배달앱 100,000원                    │ │
│ │ 매출 합계 482,000원          지출 합계 120,000원   │ │
│ └───────────────────────────────────────────────────┘ │
│ ┌ 2 현금 시재 ──────────────────────────────────────┐ │
│ │ 시작 시재         [ 50,000원 ] (기본값 미리 채움)  │ │
│ │ + 현금 매출                 82,000원               │ │
│ │ 예상 현금                  132,000원               │ │
│ │ 실제 현금         [ 130,000원 ]                    │ │
│ │ ───────────────────────────────────────────────── │ │
│ │ 차액   -2,000원   text-display-sm  aria-live       │ │
│ │ 2,000원 부족해요                                   │ │
│ └───────────────────────────────────────────────────┘ │
│ ┌ 3 메모 ───────────────────────────────────────────┐ │
│ │ [ 차액이 있으면 이유를 남겨 두세요        ]  0/200 │ │
│ └───────────────────────────────────────────────────┘ │
│ [               마감하기  (primary lg, 하단 고정)    ] │
└ 하단 탭 ──────────────────────────────────────────────┘
```

| # | 카드 | 내용 |
|---|---|---|
| 1 | 오늘 합계 (FR-CLOSE-01) | 결제수단별 매출 4행(`ListItem`, `Amount`) + 매출 합계(`title-2`) + 지출 합계(`Amount tone=expense`) |
| 2 | 현금 시재 (FR-CLOSE-02) | 시작 시재 `MoneyField` → "+ 현금 매출" 행 → **예상 현금** 행(파생) → 실제 현금 `MoneyField` → **차액**(핵심 숫자) + 한 줄 설명 |
| 3 | 메모 | `textarea` (선택, 200자) |

- 금액 입력은 모바일에서 `inputMode="numeric"`(OS 숫자 키패드). 이 화면에서는 `NumberKeypad` 시트를 쓰지 않아요 (필드가 둘뿐이고 값이 카드에 그대로 보여야 하므로).
- 기록이 하나도 없는 날: 카드 1 상단에 `EMPTY.closing.noRecords` 인라인 안내 (마감 가능).
- 하단 고정 CTA는 하단 탭 위에 `position: sticky`, safe-area 포함.
- `md`: 카드 1·2 2열, 메모와 CTA는 전체 폭.

### 데스크탑 (≥1024)

```
┌ sidebar ┬ 마감 (title-1)   [‹] 12월 18일 (목) [›]   [마감 전]      ┐
│         │ ┌ 1 오늘 합계 (col-span-5) ┐ ┌ 2 현금 시재 (col-span-7) ┐ │
│         │ │ 결제수단 4행 · 합계 · 지출 │ │ 시작 시재 / 예상 / 실제    │ │
│         │ └──────────────────────────┘ │ 차액  display            │ │
│         │ ┌ 3 메모 (col-span-12) ─────────────────────────────┐ │ │
│         │ └──────────────────────────────────  [마감하기] ────┘ │ │
```

CTA는 메모 카드 우측 하단 `primary` (사이드바 "＋ 입력"은 `secondary`로 내려가요).

## 3. 마감 상태별 화면

| `status` | 배지 | 입력 필드 | CTA | 비고 |
|---|---|---|---|---|
| `open` (기록 없음) | `neutral` "마감 전" (`LABEL.closing.open`) | 편집 가능. 시작 시재는 `Store.defaultStartingCash`로 채움, 실제 현금은 비어 있음 | 마감하기 | 미리보기는 계산 값 |
| `closed` | `primary` + `Lock` "마감했어요" (`LABEL.closing.closed`) | **읽기 전용** (스냅샷 값 `salesByMethod`, `expenseTotal`, `startingCash`, `cashExpected`, `cashCounted`, `cashDiff`, `memo`) | 마감 다시 열기 (`secondary`) | "12월 18일 오후 11:00에 마감했어요" (`TEXT.closing.closedAt`) |
| `reopened` | `neutral` "다시 열었어요" (`LABEL.closing.reopened`) | 편집 가능, 이전 마감 값으로 미리 채움 | 다시 마감하기 (`BTN.closeDayAgain`) | 다시 마감하면 스냅샷을 덮어써요 |

- 마감(`closed`)된 날은 매출·지출 화면에서 수정이 막혀요 (`DAY_CLOSED`). 이 화면의 읽기 전용 배지가 그 이유를 알려줘요.

## 4. 데이터

| 항목 | 내용 |
|---|---|
| 조회 | `GET /closings/:date` → `['closings', date]`. 마감 전이면 미리보기(계산 값, `startingCash` 기본값 포함), 마감·재오픈이면 저장된 값 |
| 마감 | `POST /closings/:date` `{ startingCash, cashCounted, memo }` → `ClosingSchema` |
| 재오픈 | `POST /closings/:date/reopen` → `status: "reopened"` |
| invalidate | 마감·재오픈 성공 시 `closings`, `sales`, `expenses`, `dashboard`, `activities` ([ARCHITECTURE 5.2](../architecture/ARCHITECTURE.md)) |
| 파생 값 (렌더 중 계산, `useEffect` 금지) | `cashExpected = startingCash + salesByMethod.cash`, `cashDiff = cashCounted − cashExpected` — 입력하는 즉시 갱신. 서버가 같은 규칙으로 스냅샷을 저장해요 |
| 기본값 | `startingCash` 초기값은 응답의 `startingCash`(= `defaultStartingCash`). 사용자가 바꾼 값은 그 마감에만 적용되고 설정은 바뀌지 않아요 |

## 5. 상태

| 상태 | 처리 |
|---|---|
| 로딩 | 카드 영역 `LoadingState`. 날짜 이동 시 이전 값 유지 + `aria-busy` |
| 빈 상태 | 매출·지출 0건: `EMPTY.closing.noRecords` 인라인(마감 가능, 합계는 0원) |
| 에러 | 조회: `ErrorState` "마감 정보를 불러오지 못했어요" + 다시 시도. 마감 실패: 폼 상단 알림 `ERR.*` (입력값 보존) — `CONFLICT`면 `ERR.CONFLICT_ALREADY_CLOSED`/`ERR.CONFLICT_NOT_CLOSED` + `closings` 새로고침 |
| 마감된 날 | 위 표 `closed` (읽기 전용 + "마감했어요" 배지) |

## 6. 인터랙션 · 검증

| 필드 | 규칙 | 오류 키 |
|---|---|---|
| 시작 시재 `startingCash` | 0 이상 정수, ≤ 9,999,999,999. 기본값 미리 채움 | `VAL.startingCash.min` `VAL.sale.amount.max` |
| 실제 현금 `cashCounted` | **필수**, 0 이상 정수 | `VAL.cashCounted.required` `VAL.cashCounted.min` |
| 메모 `memo` | 선택, ≤ 200자 | `VAL.memo.max` |

| 항목 | 내용 |
|---|---|
| 차액 표시 | `cashDiff = 0` → "현금이 딱 맞아요"(`TEXT.closing.diff.zero`, `text-primary`, `Check`). `< 0` → "{n}원 부족해요"(`.minus`). `> 0` → "{n}원 남아요"(`.plus`). 부족·남음은 `text-text` + 부호·문구 (경고색·빨강 없음). 실제 현금 입력 전에는 차액 대신 "예상 현금" 값을 핵심 숫자로 보여줘요 |
| 현금 지출 | 예상 현금에 반영하지 않아요. 카드 2 하단 `caption` `TEXT.closing.cashNotice` |
| 마감하기 | 폼 유효 시 활성 → `POST` → 성공: 읽기 전용 전환, 토스트 `TOAST.closing.closed`, 포커스를 상태 배지로 이동. 별도 확인 다이얼로그는 없어요 (재오픈으로 되돌릴 수 있어서) |
| 마감 다시 열기 | `BTN.reopen` → `CONFIRM.reopen` → 확인 `BTN.reopenConfirm`(`primary`) → `POST …/reopen` → 편집 가능 상태, 토스트 `TOAST.closing.reopened`, 포커스는 시작 시재 필드 |
| 키보드 | Tab 순서: 날짜 이동(‹ 날짜 ›) → 시작 시재 → 실제 현금 → 메모 → 마감하기. Enter(메모 밖) = 제출. 날짜 이동은 버튼+`DateField` |
| 모바일 vs 데스크탑 | 같은 카드 구조 (모바일 1열 + 하단 고정 CTA, 데스크탑 2분할). 재오픈 확인은 항상 `ConfirmDialog` |

## 7. 문구

| 위치 | 문구 |
|---|---|
| 제목 | 마감 |
| 카드 제목 | 오늘 합계 · 현금 시재 · 메모 (과거 날짜면 "오늘" 대신 "{M월 D일}") |
| 라벨 | 매출 합계 · 지출 합계 · 시작 시재 · 현금 매출 · 예상 현금 · 실제 현금 · 차액 |
| 결제수단 | 카드 · 현금 · 계좌이체 · 배달앱 |
| 메모 placeholder | `TEXT.closing.noteHelp` ("차액이 있으면 이유를 남겨 두세요") |
| 버튼 | 마감하기(`BTN.closeDay`) · 다시 마감하기(`BTN.closeDayAgain`) · 마감 다시 열기(`BTN.reopen`) · 다시 열기(`BTN.reopenConfirm`) · 취소 |
| 상태 | `LABEL.closing.*` · `TEXT.closing.closedAt` · `TEXT.closing.diff.*` · `TEXT.closing.cashNotice` |
| 빈·오류·토스트·확인 | `EMPTY.closing.noRecords` · `ERR.*` · `VAL.*` · `TOAST.closing.*` · `CONFIRM.reopen` |

## 8. 접근성 체크

- [ ] `h1` "마감", 카드 제목 `h2`. 날짜 이동 버튼 `aria-label` "이전 날" / "다음 날", 현재 날짜 `aria-live="polite"`.
- [ ] **차액 라이브 영역**: 예상 현금·차액 텍스트에 `aria-live="polite" aria-atomic="true"` (입력 디바운스 300ms) — "차액 2,000원 부족해요".
- [ ] 필드 `label` 연결, 필수(`실제 현금`)는 `aria-required`, 오류 `aria-invalid` + `aria-describedby`.
- [ ] 읽기 전용(`closed`)은 `readOnly` + 배지(아이콘+문구) + 이유 텍스트. 색만으로 상태를 전달하지 않아요.
- [ ] 마감·재오픈 후 포커스 이동 (배지/시작 시재 필드), 토스트 `role="status"`.
- [ ] `ConfirmDialog` `role="alertdialog"`, 기본 포커스 "취소".
- [ ] 하단 고정 CTA가 콘텐츠를 가리지 않도록 하단 여백 확보, `focus-visible`, 터치 ≥ 44px.

## 9. 관련 FR

FR-CLOSE-01 ~ 05 · FR-SET-04 (기본 시작 시재) · FR-DASH-01 (마감 상태)
