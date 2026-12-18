# 컴포넌트 가이드

코드: `apps/web/src/shared/ui/` (공개 API는 `index.ts`). 스타일은 토큰만 써요 ([DESIGN-SYSTEM.md](DESIGN-SYSTEM.md)).
공통 접근성: 키보드로 조작, `:focus-visible` 포커스 링(전역), 터치 영역 44px 이상, 색만으로 의미를 전달하지 않아요.

## 구현됨

| 컴포넌트           | props                                                                                                                                        | 언제 쓰나                                                                                                                                                                                           |
| ------------------ | -------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `Button`           | `variant`: primary \| secondary \| ghost \| danger, `size`: lg(h-14) \| md(h-12) \| sm(h-10), `loading`, `disabled` + button props, ref 전달 | 화면당 `primary` 하나. `lg`는 모바일 하단 CTA. 삭제 등 되돌리기 어려운 동작만 `danger`. `loading`이면 `aria-busy`, 클릭 비활성                                                                      |
| `Card`             | `as`: div \| section \| article                                                                                                              | 흰 배경, radius 20, 패딩 20(md 24). 테두리·그림자 없음                                                                                                                                              |
| `Amount`           | `value`, `tone`: default \| income \| expense \| sub, `signed`                                                                               | 모든 금액. `tabular-nums`. 크기는 `className`(`text-display-sm` 등)                                                                                                                                 |
| `StackMark`        | `animated`, svg props                                                                                                                        | 쌓인 층 심볼 (`currentColor`, `aria-hidden`). `animated`면 막대가 아래에서 위로 반복해서 나타나요 (reduced-motion이면 정지)                                                                         |
| `EmptyState`       | `title`, `description`, `action`, `icon`                                                                                                     | 데이터가 없을 때. 다음 행동을 안내해요. 예) "아직 기록이 없어요" / "오늘 첫 매출을 입력해 보세요". `icon`을 생략하면 `StackMark`, 좋은 소식(재고 충분 등)은 원형 배경 위 Lucide 아이콘을 넘겨요     |
| `ErrorState`       | `title`, `description` (기본 "잠시 뒤에 다시 시도해 주세요"), `onRetry`                                                                      | 불러오기에 실패했을 때. `role="alert"`, "다시 시도" 버튼                                                                                                                                            |
| `AsyncBoundary`    | `loading` (기본 `<LoadingState />`), `errorTitle`, `children`                                                                                | `useSuspenseQuery` 영역의 Suspense + ErrorBoundary + QueryErrorResetBoundary. 오류는 `ErrorState`(설명은 `ApiError` `NETWORK`이면 `ERR.NETWORK`, 그 외 `ERR.INTERNAL`), 다시 시도는 쿼리를 리셋해요 |
| `LoadingState`     | `label` (기본 "불러오고 있어요")                                                                                                             | 데이터를 불러오는 중. `role="status"`                                                                                                                                                               |
| `Badge`            | `tone`: neutral \| primary \| warning \| expense + span props                                                                                | 상태 표시 알약. 높이 24px, pill, `micro`, 배경 `*-tint`·글자 본색. 색만으로 구분하지 않게 문구(와 아이콘)를 같이 넣어요. 예) 마감 `primary` + `Lock`, 재고 부족 `warning`, 마감 전 `neutral`        |
| `SegmentedControl` | `options` (`{ value, label }[]`), `value`, `onChange`, `aria-label`                                                                          | 2~3개 중 하나 고르는 전환 (7일\|30일, 매출\|지출). 높이 44px, `role="radiogroup"` + 항목 `role="radio"`·`aria-checked`, 선택 항목만 탭 순서(roving tabindex), ←/→(↑/↓)로 옮기면 바로 선택, Home/End |
| `ListItem`         | `icon`, `iconTone`: primary \| expense \| warning \| neutral, `title`, `description`, `trailing`, `href` \| `onSelect`                       | `<ul>` 안의 목록 행. 최소 높이 56px, 구분은 `border` 헤어라인. `href`면 링크, `onSelect`면 버튼, 둘 다 없으면 정보 표시(누를 수 없음)                                                               |

유틸: `formatWon`, `formatSignedWon`, `formatManWon`, `formatQuantity`, `cn`, `contrastRatio`, 날짜 `todayKst` `formatKoreanDate` `formatMonthDay` `formatRelativeTime`, 훅 `useBusinessDate` `useNow` (`@/shared/lib`). 화면 문구는 `@/shared/config`의 `BTN` `CMP` `EMPTY` `ERR` `LABEL` `NAV` (UX-WRITING 키와 같은 이름).

차트: `AmountBarChart` (`@/shared/chart`, 별도 세그먼트라 `shared/ui`에서 export하지 않아요). 아래 "차트 규칙"을 따라요.

## 4단계에서 만들 컴포넌트 (스펙)

| 컴포넌트       | 스펙                                                                                                                                                                                                                             |
| -------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `BottomSheet`  | 상단 radius `sheet`(24), `shadow-overlay`, 하단 `safe-area` 패딩, 드래그 핸들(시각용), 배경 딤. Esc·딤 클릭으로 닫기, 포커스 트랩, 열릴 때 첫 입력에 포커스, `role="dialog"` `aria-modal` + 제목 연결. shadcn Drawer/Dialog 기반 |
| `NumberKeypad` | 3×4 격자(0-9, 00, 지우기), 키 높이 56px 이상, `surface-sunken` 배경, radius `control`. 물리 키보드 숫자·Backspace 지원, 각 키 `aria-label`. 금액은 `display-sm`로 즉시 표시                                                      |
| `Toast`        | `shadow-overlay`, radius `control`, 하단(모바일은 탭바 위) 표시, 4초 후 사라짐, `role="status"`(오류는 `role="alert"`). 해요체 문구 예) "매출을 저장했어요"                                                                      |

### 차트 규칙 (shadcn chart / Recharts)

- 지난 날 막대는 `primary-tint`, 오늘만 `primary`. 막대 상단 radius 6px 이하.
- 격자선은 `border` 한 가닥, 축 글자는 `caption` + `text-sub`.
- 지출 카테고리는 금액순 가로 막대, 색은 `expense` 단색(카테고리별 무지개 색 금지).
- 툴팁은 `shadow-overlay`, 금액은 `Amount`. 키보드로 막대에 포커스할 수 있고 값은 텍스트로도 제공해요 (`aria-label`).
- 애니메이션은 `duration-base`, reduced-motion이면 끔.

`AmountBarChart` (`shared/chart`): `data`(`AmountBarDatum[]`, **렌더마다 새 배열을 넘기지 않아요** — Recharts가 막대를 다시 만들어 포커스를 잃어요), `ariaLabel`, `height`(고정 px). 막대마다 `role="img"` + `aria-label`("12월 18일 (금) 482,000원")로 포커스되고 ←/→/Home/End로 옮겨요 (roving tabindex, 0원인 날 포함). 툴팁은 호버·포커스·탭. Recharts의 `accessibilityLayer` 대신 막대를 직접 그리는 `shape`로 구현해요. 쓰는 쪽(`SalesTrendChart`)이 `next/dynamic`(`ssr: false`)으로 불러와요.
