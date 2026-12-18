# 재고 `/inventory`

> 공통: [README](README.md) · 문구: [UX-WRITING](../UX-WRITING.md) · 전역 조정 시트: [QUICK-ENTRY](QUICK-ENTRY.md)
> 판매와 재고는 자동 연동되지 않아요 (FR-INV-05, 범위 밖). 수량은 사장님이 직접 조정해요.

## 1. 목적 · 핵심 숫자 · 핵심 CTA

| 항목 | 내용 |
|---|---|
| 목적 | 품목 수량을 +/-로 빠르게 맞추고, 부족한 품목을 바로 찾아요 |
| 핵심 숫자 | **재고 부족 품목 수** ("3개", `display-sm`/`display`, 0개면 `text-primary`, 1개 이상이면 `text-warning` + `TriangleAlert`) |
| 핵심 CTA | **품목 추가** (`Button primary`, 데스크탑 헤더 우측 / 모바일 헤더 우측 `md` 크기. 모바일 탭바 ＋는 매출·지출·재고 조정용이라 품목 추가와 달라요) |

## 2. 레이아웃

### 모바일 (&lt;768)

```
┌ header: 재고                         [품목 추가] [Store] ┐
│ ┌ 요약 카드 ────────────────────────────────────────┐ │
│ │ 재고 부족   3개     display-sm text-warning        │ │
│ │ 전체 12개 품목      label text-sub                  │ │
│ └───────────────────────────────────────────────────┘ │
│ [ 전체 | 재고 부족 ]        SegmentedControl            │
│ ┌ 우유                        [재고 부족]            ┐ │
│ │ 최소 5L                [−]  2L  [+]                │ │
│ ├ 원두                                              ┤ │
│ │ 최소 2kg               [−]  4.5kg [+]              │ │
│ └ …                                                   │
└ 하단 탭 ───────────────────────────────────────────────┘
```

### 데스크탑 (≥1024)

사이드바 + 본문 최대 1200px. 요약 카드 한 줄(전체 `col-span-12` 또는 `col-span-4`) 아래에 필터와 품목 목록을 2열 그리드(`lg:grid-cols-2`)로 배치해요. 행 내용은 모바일과 같고, 헤더 우측에 "품목 추가" `primary`.

| 블록 | 컴포넌트·토큰 |
|---|---|
| 요약 | `Card`: 핵심 숫자 + 보조 "전체 {n}개 품목" |
| 필터 | `SegmentedControl` "전체 \| 재고 부족" (기본 전체, `?filter=lowStock`로 진입하면 재고 부족) |
| 품목 행 | `ListItem`형 카드 행(최소 높이 64px): 이름 `body-strong` / 보조 "최소 {minQuantity}{unit}" `label text-sub` / 부족하면 `Badge tone=warning` + `TriangleAlert` "재고 부족" / 우측 `Stepper` |
| `Stepper` | `[−]` 수량 `[+]` — 버튼 44×44 이상, 수량 `body-strong num` (`Amount` 아님, 단위 포함 "2L"). 수량을 누르면 수량 직접 조정 시트(아래) |
| 정렬 | 재고 부족 품목이 위, 그다음 이름순 (렌더 중 계산) |
| 행 → 편집 | 이름 영역을 누르면 품목 편집 시트 |

## 3. 데이터

| 항목 | 내용 |
|---|---|
| 조회 | `GET /inventory-items` → `['inventory-items', { lowStock }]` (`lowStock`: 필터가 "재고 부족"이면 `true`). 전체 개수·부족 개수는 `lowStock` 없이 조회한 전체 목록에서 `isLow`로 렌더 중 계산 |
| 품목 추가 | `POST /inventory-items` → invalidate `inventory-items`, `dashboard`, `activities` |
| 품목 수정 | `PATCH /inventory-items/:id` → 같은 invalidate |
| 품목 삭제(보관) | `DELETE /inventory-items/:id` → 같은 invalidate |
| 조정 | `POST /inventory-items/:id/adjustments` `{ delta }` → 응답이 갱신된 품목. invalidate `inventory-items`, `dashboard`, `activities` |
| 낙관적 갱신 | `[+]`/`[−]` 탭은 `['inventory-items']` 캐시를 즉시 바꾸고(낙관적), 실패하면 롤백. 같은 품목의 연속 탭은 순서대로 보내요 (mutation scope = 품목 id) |

## 4. 상태

| 상태 | 처리 |
|---|---|
| 로딩 | 목록 `LoadingState` (품목 행 높이 64px 기준 최소 높이) |
| 빈 상태 | 품목 0개: `EMPTY.inventory` (액션 "품목 추가"). 필터가 재고 부족인데 없음: `EMPTY.inventory.lowStock` |
| 에러 | 조회: `ErrorState` "재고를 불러오지 못했어요" + 다시 시도. 조정 실패: 오류 토스트, 낙관적 값 롤백. `INSUFFICIENT_STOCK` → `ERR.INSUFFICIENT_STOCK` |
| 마감된 날 | 해당 없음 — 재고는 마감과 무관해요 (마감해도 조정할 수 있어요) |

## 5. 인터랙션 · 검증

### +/- 빠른 조정 (FR-INV-02)

| 항목 | 규칙 |
|---|---|
| 한 번 탭 | `±1` (`ea`·`kg`·`L` 공통). 더 세밀한 값은 수량을 눌러 직접 조정 |
| `[−]` 비활성 | 현재 수량 < 1이면 비활성 (`aria-disabled`). 그래도 서버에서 0 미만이면 `INSUFFICIENT_STOCK` → 롤백 + `ERR.INSUFFICIENT_STOCK` |
| 성공 | 토스트 `TOAST.stock.increased` / `TOAST.stock.decreased` (연속 탭은 마지막 토스트만 유지). 재고 부족 경계를 넘으면 배지가 즉시 바뀌어요 (`quantity < minQuantity`, 같으면 부족 아님) |
| 직접 조정 시트 | 수량 영역 탭 → 시트: `SegmentedControl` 줄이기 \| 늘리기 + 수량 + `NumberKeypad variant="decimal"` + 조정 후 수량 미리보기. [QUICK-ENTRY 재고 폼](QUICK-ENTRY.md#재고-조정-폼-createstockadjustmentinput)과 같은 컴포넌트 |

### 품목 추가·편집 폼 (`CreateInventoryItemInput` / `UpdateInventoryItemInput`)

| 필드 | 규칙 | 오류 키 |
|---|---|---|
| 이름 `name` | 필수, 1~30자 | `VAL.itemName.required` `VAL.itemName.max` |
| 단위 `unit` | 필수, 개(`ea`) \| kg \| L (`SegmentedControl`) | `VAL.unit.required` |
| 현재 수량 `quantity` | 필수, 0 이상, 소수 둘째 자리 (추가할 때만. **편집 폼에서는 수정하지 않고** 조정으로만 바꿔요 → 운영 기록·`StockAdjustment`와 일치) | `VAL.quantity.min` `VAL.quantity.decimals` |
| 최소 수량 `minQuantity` | 필수, 0 이상, 소수 둘째 자리 | `VAL.minQuantity.min` `VAL.quantity.decimals` |

| 항목 | 내용 |
|---|---|
| 편집 시트 | 모바일 `BottomSheet` / ≥768 `Dialog`. 하단 "저장"(`primary`) + "삭제"(`danger`, `CONFIRM.deleteItem`). 성공 `TOAST.item.created` / `updated` / `deleted` |
| 삭제 | 보관 처리. 목록에서 사라지고 과거 기록은 유지 (복구는 M1 범위 밖) |
| 키보드 | `Stepper` 버튼은 Tab 이동·Enter/Space. 수량 영역은 버튼(직접 조정). 시트 Tab 순서: 이름 → 단위 → 수량 → 최소 수량 → 저장 → 삭제 → 닫기 |
| 포커스 | 조정 후 포커스는 눌렀던 `[+]`/`[−]` 버튼에 그대로 유지 (연속 탭 편의) |

## 6. 문구

| 위치 | 문구 |
|---|---|
| 제목 | 재고 |
| 요약 | 재고 부족 {n}개 · 전체 {n}개 품목 |
| 필터 | 전체 · 재고 부족 |
| 행 | `LABEL.lowStock` · "최소 {minQuantity}{unit}" · "{quantity}{unit}" |
| 단위 라벨 | 개 · kg · L |
| 시트 제목 | 품목 추가 · 품목 수정 · 재고 조정 |
| 필드 라벨 | 품목 이름 · 단위 · 현재 수량 · 최소 수량 |
| 버튼 | 품목 추가(`BTN.addItem`) · 저장 · 삭제 · 취소 · 줄이기 · 늘리기 |
| 스테퍼 `aria-label` | "{name} 1{unit} 줄이기" / "{name} 1{unit} 늘리기" |
| 빈·오류·토스트·확인 | `EMPTY.inventory*` · `ERR.*` · `VAL.*` · `TOAST.stock.*` `TOAST.item.*` · `CONFIRM.deleteItem` |

## 7. 접근성 체크

- [ ] `h1` "재고". 품목 목록 `ul`.
- [ ] **조정 결과 라이브 영역**: `+/-` 후 `aria-live="polite"` 로 "우유 2L" 처럼 새 수량을 알려요. 연속 탭은 디바운스(300ms)해서 마지막 값만.
- [ ] 재고 부족은 배지 아이콘 + 문구 (색만으로 구분하지 않아요). 요약 숫자의 색은 보조 신호.
- [ ] `Stepper` 버튼 `aria-label`에 품목·단위 포함, 비활성은 `aria-disabled` + 이유("0 미만으로 줄일 수 없어요")를 `aria-describedby`.
- [ ] 필터 `radiogroup`, 현재 값 `aria-checked`.
- [ ] 터치 영역 ≥ 44px(스테퍼), `focus-visible`, 로딩 `role="status"`, 오류 `role="alert"`.

## 8. 관련 FR

FR-INV-01 ~ 05 · FR-DASH-05 (대시보드 재고 부족과 같은 판정)
