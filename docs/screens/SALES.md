# 매출 `/sales`

> 공통: [README](README.md) · 문구: [UX-WRITING](../UX-WRITING.md) · 입력 폼: [QUICK-ENTRY](QUICK-ENTRY.md)
> 모바일에서는 하단 탭 "기록"의 `SegmentedControl`(매출 \| 지출)로 [EXPENSES](EXPENSES.md)와 전환해요.

## 1. 목적 · 핵심 숫자 · 핵심 CTA

| 항목 | 내용 |
|---|---|
| 목적 | 기간별 매출 내역을 보고, 잘못 입력한 건을 고치거나 지워요 |
| 핵심 숫자 | **기간 매출 합계** (선택한 기간 전체, `display-sm`/`display`, `text-primary`) |
| 핵심 CTA | **매출 입력** (데스크탑 헤더 우측 `primary`. 모바일은 탭바 ＋를 쓰고 본문 버튼은 빈 상태에만 둬요) |

> 데스크탑에서는 화면 CTA가 있으므로 사이드바 "＋ 입력"은 `secondary`로 내려가요 ([README 내비게이션](README.md#내비게이션-app-shell)).

## 2. 레이아웃

### 모바일 (&lt;768)

```
┌ header: [기록 ▾ 매출|지출]                [Store] ┐
├ 기간 칩: [이번 달] [지난 달] [직접 선택]          ┤
│ ┌ 합계 카드 ─────────────────────────────────┐ │
│ │ 12월 1일 ~ 12월 18일 매출   label text-sub  │ │
│ │ 8,420,000원   text-display-sm text-primary  │ │
│ │ 카드 5,100,000 · 현금 1,420,000 · 이체 … ‹caption›│
│ └────────────────────────────────────────────┘ │
│ 12월 18일 (목)                  482,000원  (날짜별 합계 label)
│ ┌ [TrendingUp] 150,000원          오후 12:03 ›┐ │
│ │ 카드 120,000원 · 현금 30,000원 · 점심        │ │
│ ├ …                                            ┤ │
│ 12월 17일 (수)                  410,000원       │
└ 하단 탭 ─────────────────────────────────────────┘
```

### 데스크탑 (≥1024)

```
┌ sidebar ┬ 매출 (title-1)                      [매출 입력 primary] ┐
│         │ 기간: [이번 달|지난 달|직접 선택]  [2026-12-01]~[2026-12-18]│
│         │ ┌ 합계 카드 (col-span-4) ┐ ┌ 목록 (col-span-8) ───────────┐ │
│         │ │ 8,420,000원 display    │ │ 날짜 그룹 헤더 + ListItem …   │ │
│         │ │ 결제수단별 4행         │ │                               │ │
│         │ └────────────────────────┘ └───────────────────────────────┘ │
```

| 블록 | 컴포넌트·토큰 |
|---|---|
| 기간 필터 | `SegmentedControl`(이번 달 \| 지난 달) + "직접 선택" 시 `DateField` 2개. 기본 **이번 달** (1일 ~ 오늘) |
| 합계 카드 | `Card`, `Amount` 핵심 숫자 + 결제수단별 합계 4개(`label`, 모바일은 접어서 한 줄 요약) — 모두 목록 `items`에서 렌더 중 계산 |
| 날짜 그룹 헤더 | `label text-sub` 날짜 + 우측 `Amount`(날짜별 합계). 최신 날짜가 위 |
| 매출 행 | `ListItem`: 좌 `TrendingUp`(`primary-tint` 원) / 제목 `Amount` 합계 `body-strong` / 보조 `label text-sub` 0이 아닌 결제수단 "카드 120,000원 · 현금 30,000원" + 메모(있으면 `·` 뒤에 말줄임) / 우측 `ChevronRight`. 같은 날 여러 건은 시간 순서 역순 |
| 행 동작 | 누르면 수정 시트(모바일 `BottomSheet`, ≥768 `Dialog`) |

## 3. 데이터

| 항목 | 내용 |
|---|---|
| 조회 | `GET /sales?from&to` → `['sales', { from, to }]` (`{ items }` 최신순) |
| 기간 상태 | `from`·`to`는 Zustand(UI 상태, 날짜 필터). 변경하면 키가 바뀌어 새로 조회 (`keepPreviousData`) |
| 수정 | `PATCH /sales/:id` → invalidate `sales`, `dashboard`, `closings`, `activities` |
| 삭제 | `DELETE /sales/:id` → 같은 invalidate |
| 추가 | [QUICK-ENTRY](QUICK-ENTRY.md) (`POST /sales`) |
| 마감 확인 | 수정 시트를 열 때 `['closings', businessDate]` 조회 |

## 4. 상태

| 상태 | 처리 |
|---|---|
| 로딩 | 목록 영역 `LoadingState`. 기간 전환은 이전 목록 유지 + `aria-busy` |
| 빈 상태 | 기간 안에 데이터가 전혀 없고 첫 사용이면 `EMPTY.sales` (액션 "매출 입력"). 필터 결과만 없으면 `EMPTY.sales.filtered` |
| 에러 | `ErrorState` "매출을 불러오지 못했어요"(`ERR.LOAD` 변형) + `ERR.INTERNAL`/`ERR.NETWORK` + "다시 시도". 기간 오류(92일 초과)는 필터 아래 `VAL.range.max` |
| 마감된 날 | 수정 시트를 열었을 때 해당 날짜가 `closed`이면 **읽기 전용**: 상단 `Badge tone=primary` "마감했어요" + `ERR.DAY_CLOSED` 알림 + 링크 `TEXT.dayClosed.link`, 모든 필드 `readOnly`, 저장·삭제 버튼 비활성. 시트를 연 뒤에 마감되어 서버가 `DAY_CLOSED`를 돌려줘도 같은 상태로 전환 |

## 5. 인터랙션 · 검증

| 항목 | 내용 |
|---|---|
| 기간 | `from ≤ to` (`VAL.range.order`), 길이 ≤ 92일 (`VAL.range.max`). 오늘 이후는 선택 불가 (`VAL.date.future`) |
| 수정 폼 | `UpdateSalesEntryInput`. 필드·규칙은 [QUICK-ENTRY 매출 폼](QUICK-ENTRY.md#매출-폼-createsalesentryinput)과 같아요 (날짜 변경 가능, 마감된 날로는 이동 불가 — `DAY_CLOSED`) |
| 삭제 | 수정 시트 하단 "삭제"(`Button danger`, `Trash2`) → `CONFIRM.deleteSale` → 성공 시 시트 닫기 + `TOAST.sale.deleted` |
| 저장 | 성공 시 `TOAST.sale.updated`. 합계 카드와 날짜별 합계는 invalidate로 즉시 갱신 |
| 키보드 | 행은 `button`처럼 Enter/Space. 시트 안 Tab 순서: 날짜 → 카드 → 현금 → 계좌이체 → 배달앱 → 메모 → 저장 → 삭제 → 닫기. Esc 닫기 |
| 모바일 vs 데스크탑 | 모바일 `BottomSheet` + `NumberKeypad`, ≥768 `Dialog` + `MoneyField`. 삭제 확인은 `ConfirmDialog` (공통) |

## 6. 문구

| 위치 | 문구 |
|---|---|
| 제목 | 매출 |
| 기간 | 이번 달 · 지난 달 · 직접 선택 · 시작일 · 종료일 |
| 합계 라벨 | {기간} 매출 (예: "12월 1일 ~ 12월 18일 매출") |
| 결제수단 | 카드 · 현금 · 계좌이체 · 배달앱 |
| 수정 시트 제목 | 매출 수정 |
| 버튼 | 매출 입력(`BTN.addSale`) · 저장 · 삭제 · 취소 |
| 마감 읽기 전용 | `LABEL.closing.closed` · `ERR.DAY_CLOSED` · `TEXT.dayClosed.link` |
| 빈·오류·토스트·확인 | `EMPTY.sales*` · `ERR.*` · `VAL.*` · `TOAST.sale.*` · `CONFIRM.deleteSale` |

## 7. 접근성 체크

- [ ] `h1` "매출", 날짜 그룹은 `h2`, 목록은 `ul`/`li`.
- [ ] 합계 카드 값 변경(기간 전환·수정·삭제 후)은 `aria-live="polite"` 영역으로 "이 기간 매출은 8,420,000원이에요"를 알려요.
- [ ] 기간 `SegmentedControl` `role="radiogroup"` + 화살표. "직접 선택" 날짜 입력에 `label`.
- [ ] 행 `aria-label` 예) "12월 18일 매출 150,000원, 카드 120,000원 현금 30,000원. 수정".
- [ ] 마감 읽기 전용: `aria-disabled`/`readOnly` + 이유를 `aria-describedby`로 연결, 배지는 아이콘+문구.
- [ ] `focus-visible`, 터치 영역 ≥ 56px(행), 오류 `role="alert"`, 로딩 `role="status"`.

## 8. 관련 FR

FR-SALES-01 ~ 05 · FR-CLOSE-05 · FR-DASH-06
