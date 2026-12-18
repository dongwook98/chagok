# 지출 `/expenses`

> 공통: [README](README.md) · 문구: [UX-WRITING](../UX-WRITING.md) · 입력 폼: [QUICK-ENTRY](QUICK-ENTRY.md) · 구조는 [SALES](SALES.md)와 같고 카테고리 필터가 추가돼요.

## 1. 목적 · 핵심 숫자 · 핵심 CTA

| 항목 | 내용 |
|---|---|
| 목적 | 기간·카테고리별 지출을 찾아 보고, 수정·삭제해요 |
| 핵심 숫자 | **기간 지출 합계** (필터 결과 전체, `display-sm`/`display`, `text-text` + `Amount tone=expense` — 지출은 빨강을 쓰지 않아요) |
| 핵심 CTA | **지출 입력** (데스크탑 헤더 우측 `primary`. 모바일은 탭바 ＋ 사용, 본문 버튼은 빈 상태에만) |

## 2. 레이아웃

### 모바일 (&lt;768)

```
┌ header: [기록 ▾ 매출|지출]                [Store] ┐
├ 기간 칩: [이번 달] [지난 달] [직접 선택]          ┤
├ 카테고리 칩(가로 스크롤): [전체] [재료비] [인건비] …┤
│ ┌ 합계 카드 ─────────────────────────────────┐ │
│ │ 12월 1일 ~ 12월 18일 지출                   │ │
│ │ 3,150,000원        display-sm (expense tone)│ │
│ └────────────────────────────────────────────┘ │
│ 12월 18일 (목)                  120,000원        │
│ ┌ [Receipt] 재료비               85,000원    ›┐ │
│ │           원두                  label text-sub│ │
│ └ …                                              │
└ 하단 탭 ─────────────────────────────────────────┘
```

### 데스크탑 (≥1024)

`매출` 화면과 같은 2분할(`col-span-4` 합계 카드 / `col-span-8` 목록). 합계 카드 아래에 **카테고리별 합계**(금액순 `Amount tone=expense` 목록, 필터 결과 기준 렌더 중 계산)를 둬요. 헤더 우측 "지출 입력" `primary`.

| 블록 | 컴포넌트·토큰 |
|---|---|
| 기간 필터 | [SALES](SALES.md)와 동일 (기본 이번 달) |
| 카테고리 필터 | 가로 스크롤 칩 `radiogroup` "전체" + 보관 안 된 카테고리. 선택 `bg-primary-tint text-primary`. 기본 "전체" |
| 지출 행 | `ListItem`: 좌 `Receipt`(`expense-tint` 원) / 제목 **카테고리 이름**(`categoryName`) `body-strong` / 보조 메모 `label text-sub` / 우 `Amount tone=expense` |
| 날짜 그룹 | 날짜 + 날짜별 합계, 최신순 |

## 3. 데이터

| 항목 | 내용 |
|---|---|
| 조회 | `GET /expenses?from&to&categoryId` → `['expenses', { from, to, categoryId }]` (`{ items }`, `categoryName` 포함) |
| 카테고리 | `GET /expense-categories` → `['expense-categories']` (필터 칩·폼 선택지, 보관 제외) |
| 수정·삭제 | `PATCH`/`DELETE /expenses/:id` → invalidate `expenses`, `dashboard`, `closings`, `activities` |
| 추가 | [QUICK-ENTRY](QUICK-ENTRY.md) (`POST /expenses`) |
| 필터 상태 | `from`·`to`·`categoryId` Zustand (UI 상태) |

## 4. 상태

| 상태 | 처리 |
|---|---|
| 로딩 | 목록 `LoadingState`, 필터 전환은 이전 값 유지 |
| 빈 상태 | 첫 사용: `EMPTY.expenses` (액션 "지출 입력"). 필터 결과 없음: `EMPTY.expenses.filtered` |
| 에러 | `ErrorState` "지출을 불러오지 못했어요" + `ERR.INTERNAL`/`ERR.NETWORK` + "다시 시도" |
| 마감된 날 | [SALES 마감된 날](SALES.md#4-상태)과 동일 (읽기 전용 + "마감했어요" 배지 + `ERR.DAY_CLOSED`) |
| 보관된 카테고리 | 과거 지출의 `categoryName`은 그대로 표시 (FR-EXP-04). 수정 시트에서 현재 값은 선택 상태로 보이지만 **새로 고를 수는 없어요** (보관된 항목은 비활성 + `label text-sub` "삭제한 카테고리") |

## 5. 인터랙션 · 검증

| 필드 | 규칙 | 오류 키 |
|---|---|---|
| 날짜 | 필수, 오늘 이전, 마감된 날 불가 | `VAL.date.required` `VAL.date.future` `ERR.DAY_CLOSED` |
| 카테고리 | 필수, 새 선택은 보관 안 된 항목만 | `VAL.expense.category.required` |
| 금액 | > 0 정수, ≤ 9,999,999,999 | `VAL.expense.amount.positive` `VAL.sale.amount.max` |
| 메모 | 선택, ≤ 200자 | `VAL.memo.max` |
| 기간 | `from ≤ to`, ≤ 92일 | `VAL.range.order` `VAL.range.max` |

| 항목 | 내용 |
|---|---|
| 수정·삭제 | 행 → 시트(모바일 `BottomSheet` + 키패드 / ≥768 `Dialog`). 삭제는 `CONFIRM.deleteExpense` → `TOAST.expense.deleted`. 저장은 `TOAST.expense.updated` |
| 기본 카테고리 | 새 지출 폼은 마지막 사용 카테고리 (FR-EXP-01) |
| 키보드 | 칩은 화살표로 이동·Space/Enter 선택. 시트 Tab 순서: 날짜 → 카테고리 → 금액 → 메모 → 저장 → 삭제 → 닫기 |

## 6. 문구

| 위치 | 문구 |
|---|---|
| 제목 | 지출 |
| 필터 | 전체 · 이번 달 · 지난 달 · 직접 선택 |
| 합계 라벨 | {기간} 지출 |
| 수정 시트 제목 | 지출 수정 |
| 보관 카테고리 | 삭제한 카테고리 |
| 버튼 | 지출 입력(`BTN.addExpense`) · 저장 · 삭제 · 취소 |
| 빈·오류·토스트·확인 | `EMPTY.expenses*` · `ERR.*` · `VAL.*` · `TOAST.expense.*` · `CONFIRM.deleteExpense` |

## 7. 접근성 체크

- [ ] `h1` "지출", 날짜 그룹 `h2`, 목록 `ul`.
- [ ] 합계(필터 변경·수정·삭제 후) `aria-live="polite"` "이 기간 지출은 3,150,000원이에요".
- [ ] 카테고리 칩 `role="radiogroup"`, 현재 선택 `aria-checked`, 보관된 항목 `aria-disabled`.
- [ ] 행 `aria-label` 예) "12월 18일 재료비 85,000원, 원두. 수정".
- [ ] 지출을 색(빨강)으로 구분하지 않아요 — 아이콘·"지출" 라벨 병행.
- [ ] 마감 읽기 전용 상태 안내 `role="alert"`, `focus-visible`, 터치 ≥ 44px.

## 8. 관련 FR

FR-EXP-01 ~ 04 · FR-CAT-01~03(선택지) · FR-CLOSE-05 · FR-DASH-06
