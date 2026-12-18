# 대시보드 `/dashboard`

> 공통 규칙·템플릿: [README](README.md) · 문구 키: [UX-WRITING](../UX-WRITING.md) · 레이아웃 근거: [RESPONSIVE-GUIDE](../design/RESPONSIVE-GUIDE.md#대시보드-레이아웃)

## 1. 목적 · 핵심 숫자 · 핵심 CTA

| 항목 | 내용 |
|---|---|
| 목적 | 오늘 얼마 벌고 썼는지, 이번 달은 어떤지, 챙길 것(재고·마감)이 있는지 한눈에 봐요 |
| 핵심 숫자 | **오늘 매출** (모바일 `text-display-sm`, 데스크탑 `text-display`, `num`) |
| 핵심 CTA | **＋ 입력** (app-shell: 모바일 하단 탭 중앙 / 데스크탑 사이드바 상단). 화면 본문에는 `primary` 버튼을 따로 두지 않아요. 단, 빈 상태 카드의 액션 "매출 입력"은 같은 시트를 열어요 |
| 날짜 | 항상 **오늘(KST)**. M1에는 날짜 선택기가 없어요. 헤더에 `12월 18일 (목)` 표시. 자정이 지나면 탭이 다시 보일 때(`visibilitychange`) 오늘 값을 갱신해요 |

## 2. 레이아웃

### 블록 정의

| # | 블록 | 컴포넌트 | 내용 |
|---|---|---|---|
| S1 | 오늘 매출 | `Card` + `Amount` | 라벨 "오늘 매출" `label text-text-sub` / 금액 `display-sm`·`display` `text-primary` / 비교 문구 `label` (아래 규칙) |
| S2 | 오늘 지출 | `Card` + `Amount tone=expense` | 라벨 "오늘 지출" / 금액 `title-2` |
| S3 | 월 누적 매출 | `Card` + `Amount` | 라벨 "이번 달 매출" / 금액 `title-2` / 보조 `caption text-sub` "12월 1일 ~ 12월 18일" |
| S4 | 월 누적 지출 | `Card` + `Amount tone=expense` | 라벨 "이번 달 지출" / 금액 `title-2` |
| S5 | 오늘 마감 상태 | `Card` + `Badge` | 라벨 "오늘 마감" / 배지 (아래 표) / 마감 전이면 "마감하러 가기" 링크 |
| C1 | 매출 추이 | `Card` + `SegmentedControl` + 차트 | 제목 "매출 추이" `title-3`, 7일 \| 30일 전환 |
| C2 | 지출 카테고리 | `Card` + 가로 막대 목록 | 제목 "이번 달 지출", 금액순 |
| L1 | 재고 부족 | `Card` + `ListItem` ≤5 | 제목 "재고 부족" + 개수, "모두 보기" |
| L2 | 최근 운영 기록 | `Card` + `ListItem` 5 | 제목 "최근 운영 기록" |

### 모바일 (&lt;768) — 1열, 위에서 아래 순서

```
┌ header: [StackMark 차곡]  12월 18일 (목)            [Store 아이콘→/settings] ┐
├──────────────────────────────────────────────┤
│ S1 오늘 매출            (bg-surface rounded-card)│
│   482,000원            text-display-sm text-primary num
│   ↗ 어제보다 52,000원 더 벌었어요   text-label text-text-sub
├───────────────────────┬──────────────────────┤
│ S2 오늘 지출          │ S5 오늘 마감          │  2열 grid gap-3
│   120,000원 title-2   │   [마감 전] 마감하러 가기 →
├───────────────────────┼──────────────────────┤
│ S3 이번 달 매출       │ S4 이번 달 지출       │  2열 grid gap-3
│   8,420,000원         │   3,150,000원         │
├──────────────────────────────────────────────┤
│ C1 매출 추이                  [ 7일 | 30일 ]   │
│   ▁ ▂ ▃ ▂ ▅ ▃ █   (지난 날 primary-tint, 오늘 primary)
├──────────────────────────────────────────────┤
│ C2 이번 달 지출   재료비  ████████  1,800,000원 │
├──────────────────────────────────────────────┤
│ L1 재고 부족 3                    모두 보기 → │
├──────────────────────────────────────────────┤
│ L2 최근 운영 기록                              │
└ 하단 탭 [홈 기록 ＋ 재고 마감] ──────────────────┘
```

| 순서 | 블록 |
|---|---|
| 1 | S1 오늘 매출 |
| 2 | S2 오늘 지출 · S5 오늘 마감 (2열) |
| 3 | S3 월 누적 매출 · S4 월 누적 지출 (2열) |
| 4 | C1 매출 추이 |
| 5 | C2 지출 카테고리 |
| 6 | L1 재고 부족 |
| 7 | L2 최근 운영 기록 |

- 360px에서 2열 카드가 좁으면 금액이 줄바꿈되지 않도록 `title-2`를 `title-3`로 낮추고 `whitespace-nowrap`.
- `md`(768–1023): 요약은 S1이 전체 폭, S2~S5가 2열×2행. C1 전체 폭. C2·L1·L2는 2열(C2 \| L1, L2 전체 폭).

### 데스크탑 (≥1024) — 사이드바 240px + 헤더, 본문 최대 1200px, 12열, gap-6

```
┌ sidebar ──┬ header: 매장 이름                                  12월 18일 (목) ┐
│ [＋ 입력] │──────────────────────────────────────────────────────────────┤
│ 대시보드  │ ┌ S1 오늘 매출 (col-span-5) ┐ ┌ S2 오늘 지출 ┐ ┌ S3 월 매출 ┐   │
│ 매출      │ │ 482,000원  text-display    │ │ 120,000원    │ │ 8,420,000원│   │
│ 지출      │ │ ↗ 어제보다 52,000원 더 벌었어요│ ├ S4 월 지출 ──┤ ├ S5 마감 ───┤   │
│ 재고      │ └────────────────────────────┘ │ 3,150,000원  │ │ [마감 전]  │   │
│ 마감      │                                 └ (col-span-7, 2×2 grid) ────────┘
│ 설정      │ ┌ C1 매출 추이 (col-span-8) ─────────┐ ┌ C2 지출 (col-span-4) ┐   │
│           │ │ [7일|30일]  █ ▁ ▂ ▃ ▂ ▅ ▃ █        │ │ 재료비 ████ 1.8M     │   │
│           │ └────────────────────────────────────┘ └──────────────────────┘   │
│           │ ┌ L1 재고 부족 (col-span-6) ┐ ┌ L2 최근 운영 기록 (col-span-6) ┐   │
└───────────┴──────────────────────────────────────────────────────────────┘
```

| 행 | 구성 |
|---|---|
| 1 요약 | S1 `col-span-5` (가장 크게) + 오른쪽 `col-span-7` 안에 2×2 (S2 · S3 / S4 · S5) |
| 2 중단 | C1 `col-span-8` (넓게) + C2 `col-span-4` |
| 3 하단 | L1 `col-span-6` + L2 `col-span-6` |

## 3. 데이터

| 항목 | 내용 |
|---|---|
| 엔드포인트 | `GET /dashboard?date=<오늘>&range=7\|30` 하나로 S1~L2 전부 (`DashboardSchema`) |
| 쿼리 키 | `['dashboard', todayKst, { range }]`. 클라이언트가 `todayKst()`를 `date`로 명시해서 자정 경계에서 키·응답이 어긋나지 않게 해요 |
| range 전환 | `range` 상태는 Zustand(UI 상태). 키가 바뀌므로 새로 조회하되 `placeholderData: keepPreviousData`로 이전 값을 유지하고 C1에 `aria-busy` + 투명도 60% |
| staleTime / refetch | `staleTime` 30초, 창 포커스 시 refetch |
| 입력 후 반영 | 다음 mutation 성공 시 `dashboard`가 invalidate돼 새로고침 없이 갱신돼요 ([ARCHITECTURE 5.2](../architecture/ARCHITECTURE.md)): 매출·지출 추가/수정/삭제, 재고 조정·품목 변경, 마감·재오픈, 카테고리 변경 |
| 파생 값 | 비교 문구, 월 합계 비율, 재고 부족 정렬은 응답에서 렌더 중 계산해요 (`useEffect` 금지) |

응답 필드 → 블록 매핑

| 응답 | 블록 |
|---|---|
| `today.sales`, `compareYesterday.salesDiff` | S1 |
| `today.expenses` | S2 |
| `monthToDate.sales` / `monthToDate.expenses` | S3 / S4 |
| `closing.status` | S5 |
| `salesTrend[]` | C1 |
| `expenseByCategory[]` | C2 |
| `lowStock[]` | L1 |
| `recentActivities[]` | L2 |

## 4. S1 비교 문구 규칙 (`CMP.*`)

어제 매출 = `today.sales − compareYesterday.salesDiff`. 위에서부터 처음 맞는 규칙을 써요.

| 순서 | 조건 | 키 | 문구 예 | 아이콘 | 색 |
|---|---|---|---|---|---|
| 1 | 오늘 = 0, 어제 = 0 | `CMP.none` | 아직 오늘 매출이 없어요 | - | `text-sub` |
| 2 | 오늘 = 0, 어제 > 0 | `CMP.noToday` | 아직 오늘 매출이 없어요. 어제는 410,000원 벌었어요 | - | `text-sub` |
| 3 | 어제 = 0, 오늘 > 0 | `CMP.noYesterday` | 어제는 매출 기록이 없어요 | `Minus` | `text-sub` |
| 4 | diff > 0 | `CMP.more` | 어제보다 52,000원 더 벌었어요 | `TrendingUp` | `text-primary` |
| 5 | diff < 0 | `CMP.less` | 어제보다 30,000원 적게 벌었어요 | `TrendingDown` | `text-sub` (지출처럼 부정 색을 쓰지 않아요) |
| 6 | diff = 0 | `CMP.equal` | 어제와 똑같이 벌었어요 | `Minus` | `text-sub` |

- 금액은 절댓값 `formatWon`. 부호·화살표는 아이콘과 문구가 대신해요 (색만으로 의미를 전달하지 않아요).
- 문구는 `aria-live`가 아닌 일반 텍스트이고, 값이 바뀌면 아래 접근성 공지로 알려요.

## 5. S5 오늘 마감 상태

| `closing.status` | 배지 | 보조 | 동작 |
|---|---|---|---|
| `open` | `Badge tone=neutral` "마감 전" (`LABEL.closing.open`) | 링크 "마감하러 가기" (`BTN.goClosing`, `ChevronRight`) → `/closing` | 카드 전체가 링크 |
| `closed` | `Badge tone=primary` + `Lock` "마감했어요" (`LABEL.closing.closed`) | "오늘 기록은 수정할 수 없어요" | `/closing` 링크 |
| `reopened` | `Badge tone=neutral` "다시 열었어요" (`LABEL.closing.reopened`) | 링크 "마감하러 가기" | `/closing` 링크 |

- 오늘이 `closed`이면 읽기 전용 배지를 보여요. ＋입력 시트에서 오늘 날짜로 저장하면 `DAY_CLOSED`(`ERR.DAY_CLOSED`) 안내가 시트 안에 떠요 ([QUICK-ENTRY](QUICK-ENTRY.md)).

## 6. C1 매출 추이 차트

| 항목 | 규칙 |
|---|---|
| 컴포넌트 | shadcn chart(Recharts) `BarChart`. `SegmentedControl` 항목 "7일"(기본) / "30일" |
| 데이터 | `salesTrend[]` 날짜 오름차순, **매출 없는 날도 `total: 0`으로 내려와요** (빈 날 = 0, 서버가 채움. 클라이언트는 없는 날을 추측하지 않아요) |
| 막대 | 지난 날 `primary-tint`, **오늘만 `primary`**. 상단 radius 6px, 0원인 날은 높이 0 (기준선만) |
| 축 | X: 7일은 `12/12`, 30일은 5일 간격 `12/1`. 오늘 라벨은 `text-text` `body-strong`. Y축 눈금 없음, 가로 기준선 `border` 한 가닥 |
| 값 라벨 | 오늘 막대 위에 금액 (`caption`, 만 단위 `48만`) |
| 툴팁 | 호버·포커스·탭: `shadow-overlay rounded-control bg-surface`. 첫 줄 `caption text-sub` "12월 18일 (목)", 둘째 줄 `Amount` "482,000원". 0원인 날도 "0원" |
| 요약 | 제목 줄 오른쪽에 구간 합계 `label text-sub` "최근 7일 2,840,000원" (파생 계산) |
| 키보드 | 막대마다 포커스 가능(←/→ 이동). 각 막대 `aria-label` "12월 18일 (목) 482,000원" |
| 모션 | `duration-base`, `prefers-reduced-motion`이면 끔 |
| 빈 상태 | `total`이 전부 0이면 차트 대신 `EmptyState` `EMPTY.dashboard.trend` |

> 알려진 한계: `primary-tint`는 흰 배경과 대비가 낮아요 (비텍스트 3:1 미달). 값은 툴팁·`aria-label`·구간 합계 텍스트로도 제공하고, 오늘 막대를 `primary`로 강조해서 보완해요.

## 7. C2 지출 카테고리

| 항목 | 규칙 |
|---|---|
| 기간 | 이번 달 1일 ~ 오늘 (`expenseByCategory`는 월 누적, 금액 내림차순) |
| 행 | 좌 카테고리 이름 `label` / 우 `Amount tone=expense` + `caption` 비율(`38%`, 월 지출 대비) / 아래 막대 |
| 막대 | 가로, 단색 `expense`(트랙 `surface-sunken`), 길이 = 최대 금액 대비 비율. 카테고리별 색 구분 없음 |
| 개수 | 전체 표시 (기본 6개 + 추가분). 모바일에서 8개 넘으면 "더 보기"로 접어요 |
| 접근성 | 행은 `role="img"` 대신 일반 텍스트 + 막대는 `aria-hidden`. 금액·비율이 텍스트로 있어요 |
| 빈 상태 | `EMPTY.dashboard.categories` |

## 8. L1 재고 부족

| 항목 | 규칙 |
|---|---|
| 데이터 | `lowStock[]` (`quantity < minQuantity`) |
| 표시 | 최대 **5개**. 부족 비율(`quantity / minQuantity`) 낮은 순. 5개 초과 시 하단 "모두 보기"(`BTN.viewAll`) → `/inventory?filter=lowStock` |
| 행 | `ListItem`: 좌 `TriangleAlert`(`warning-tint` 원) / 제목 품목 이름 / 보조 `LABEL.lowStock.remaining` + `LABEL.lowStock.min` 예) "2L 남았어요 · 최소 5L" / 우 `Badge tone=warning` "재고 부족" |
| 헤더 | "재고 부족" + 개수 `Badge`("3개"). 개수는 `lowStock.length` |
| 빈 상태 | `EMPTY.dashboard.lowStock` (`Check` 아이콘 `primary-tint` 원) |
| 동작 | 행을 누르면 `/inventory?filter=lowStock`로 이동 (대시보드에서는 조정하지 않아요) |

## 9. L2 최근 운영 기록

| 항목 | 규칙 |
|---|---|
| 데이터 | `recentActivities[]` 5건, 최신순 (`summary`는 서버가 만든 해요체 문구 그대로) |
| 행 | `ListItem`: 좌 type 아이콘 / 제목 `summary` / 우 `caption text-sub` 상대 시간 ([UX-WRITING 2](../UX-WRITING.md#2-숫자금액날짜-표기)) |
| 아이콘 | `sale.*` `TrendingUp`(`primary-tint`) · `expense.*` `Receipt`(`expense-tint`) · `stock.adjusted` `PackageCheck` · `item.created` `PackagePlus` · `day.closed` `Lock` · `day.reopened` `LockOpen` |
| 개수 | M1은 5건 고정, "더 보기" 없음 (API는 `GET /activities` 커서 지원 — M2 이후) |
| 빈 상태 | `EMPTY.dashboard.activity` |
| 동작 | 행은 누를 수 없어요 (정보 표시) |

## 10. 상태

| 상태 | 처리 |
|---|---|
| 로딩 | 첫 조회: 요약·차트·목록 영역에 각각 `LoadingState`(`StackMark animated`, "불러오고 있어요") — 카드 최소 높이를 고정해 레이아웃이 튀지 않게 해요. `isPending`일 때만, range 전환은 `keepPreviousData` |
| 빈 상태 | 신규 매장(오늘·월 데이터 모두 0, 추이 전부 0): 페이지 상단에 `EmptyState` `EMPTY.dashboard` (액션 "매출 입력" → 시트) 를 보여주고, 아래 블록은 각각 빈 상태 문구로 이어져요. 일부만 비면 해당 블록만 빈 상태 |
| 에러 | 쿼리 실패: 본문 대신 `ErrorState` — 제목 "대시보드를 불러오지 못했어요"(`ERR.LOAD` 변형) + 설명 `ERR.INTERNAL`/`ERR.NETWORK` + "다시 시도"(`BTN.retry`, `refetch`). `UNAUTHORIZED`면 `/login`으로 이동 |
| 마감된 날 | S5 배지 "마감했어요". 대시보드는 조회 전용이라 수정 UI는 없어요 |
| 오프라인 | 범위 밖 |

## 11. 인터랙션 · 검증

| 항목 | 내용 |
|---|---|
| 입력 | 이 화면에 입력 폼은 없어요. ＋입력은 전역 시트 ([QUICK-ENTRY](QUICK-ENTRY.md)) |
| 7일/30일 | `SegmentedControl` 좌우 화살표로 전환, 선택 시 `['dashboard', today, {range}]` 조회 |
| 포커스 순서 | 헤더 → (데스크탑: 사이드바 "＋ 입력"이 먼저) S1 → S2 → S3 → S4 → S5(링크) → C1(7일/30일 → 막대들) → C2 → L1(모두 보기·행) → L2. DOM 순서 = 시각 순서 |
| 링크 | S5, L1 행·"모두 보기"만 포커스 가능한 링크 |
| 시트 닫힘 | 시트를 닫으면 포커스가 ＋입력 버튼으로 돌아와요 |

## 12. 문구

고정 문구 (공통 문구는 UX-WRITING 키 참조)

| 위치 | 문구 |
|---|---|
| 페이지 제목 (`sr-only` h1) | 대시보드 |
| S1 라벨 | 오늘 매출 |
| S2 라벨 | 오늘 지출 |
| S3 라벨 | 이번 달 매출 |
| S4 라벨 | 이번 달 지출 |
| S5 라벨 | 오늘 마감 |
| S5 보조 (마감 후) | 오늘 기록은 수정할 수 없어요 |
| C1 제목 / 전환 | 매출 추이 / 7일 · 30일 |
| C1 요약 | 최근 {n}일 {합계}원 |
| C2 제목 / 보조 | 이번 달 지출 / {시작일} ~ {오늘} |
| L1 제목 | 재고 부족 |
| L2 제목 | 최근 운영 기록 |
| 비교 | `CMP.*` |
| 상태 | `LABEL.closing.*`, `LABEL.lowStock*` |
| 빈·에러·버튼 | `EMPTY.dashboard*`, `ERR.*`, `BTN.viewAll` `BTN.goClosing` `BTN.retry` |

## 13. 접근성 체크

- [ ] 페이지당 `h1` 하나(`sr-only` "대시보드"), 카드 제목은 `h2`.
- [ ] 값 변경 공지: `role="status" aria-live="polite"` `sr-only` 영역에 "오늘 매출이 482,000원으로 바뀌었어요" — **초기 로드에서는 읽지 않고**, mutation으로 값이 바뀔 때만 (합계 갱신 라이브 영역).
- [ ] 금액 `Amount`는 `aria-label` 없이 텍스트 그대로 ("482,000원"), 증감 아이콘은 `aria-hidden`.
- [ ] 마감 배지는 아이콘 + 문구 (색만으로 구분하지 않아요).
- [ ] 차트 막대 `aria-label`, 키보드 이동, 툴팁은 포커스에서도 표시, 값은 텍스트로 중복 제공.
- [ ] 로딩 `role="status"`, 에러 `role="alert"`.
- [ ] `focus-visible` 2px `primary`, 링크·카드 링크 터치 영역 ≥ 44px.
- [ ] 텍스트 대비 AA (`text-sub` ≥ 4.5:1), `warning` 배지는 `warning-tint` 위 AA.
- [ ] `prefers-reduced-motion`이면 차트·`StackMark` 애니메이션 정지.

## 14. 관련 FR

FR-DASH-01 ~ 06 · FR-ACT-01 · FR-ACT-02(M1은 5건) · FR-NAV-01 · FR-NAV-02 · FR-CLOSE-05(시트 안내)
