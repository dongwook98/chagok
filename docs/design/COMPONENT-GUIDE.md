# 컴포넌트 가이드

코드: `apps/web/src/shared/ui/` (공개 API는 `index.ts`). 스타일은 토큰만 써요 ([DESIGN-SYSTEM.md](DESIGN-SYSTEM.md)).
공통 접근성: 키보드로 조작, `:focus-visible` 포커스 링(전역), 터치 영역 44px 이상, 색만으로 의미를 전달하지 않아요.

## 구현됨

| 컴포넌트        | props                                                                                                                                        | 언제 쓰나                                                                                                                      |
| --------------- | -------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------ |
| `Button`        | `variant`: primary \| secondary \| ghost \| danger, `size`: lg(h-14) \| md(h-12) \| sm(h-10), `loading`, `disabled` + button props, ref 전달 | 화면당 `primary` 하나. `lg`는 모바일 하단 CTA. 삭제 등 되돌리기 어려운 동작만 `danger`. `loading`이면 `aria-busy`, 클릭 비활성 |
| `Card`          | `as`: div \| section \| article                                                                                                              | 흰 배경, radius 20, 패딩 20(md 24). 테두리·그림자 없음                                                                         |
| `Amount`        | `value`, `tone`: default \| income \| expense \| sub, `signed`                                                                               | 모든 금액. `tabular-nums`. 크기는 `className`(`text-display-sm` 등)                                                            |
| `StackMark`     | `animated`, svg props                                                                                                                        | 쌓인 층 심볼 (`currentColor`, `aria-hidden`). `animated`면 막대가 아래에서 위로 반복해서 나타나요 (reduced-motion이면 정지)    |
| `EmptyState`    | `title`, `description`, `action`                                                                                                             | 데이터가 없을 때. 다음 행동을 안내해요. 예) "아직 기록이 없어요" / "오늘 첫 매출을 입력해 보세요"                              |
| `ErrorState`    | `title`, `description` (기본 "잠시 뒤에 다시 시도해 주세요"), `onRetry`                                                                      | 불러오기에 실패했을 때. `role="alert"`, "다시 시도" 버튼                                                                       |
| `AsyncBoundary` | `loading` (기본 `<LoadingState />`), `errorTitle`, `children`                                                                                | `useSuspenseQuery` 영역의 Suspense + ErrorBoundary + QueryErrorResetBoundary. 오류는 `ErrorState`, 다시 시도는 쿼리를 리셋해요 |
| `LoadingState`  | `label` (기본 "불러오고 있어요")                                                                                                             | 데이터를 불러오는 중. `role="status"`                                                                                          |

유틸: `formatWon`, `formatSignedWon`, `cn`, `contrastRatio` (`@/shared/lib`).

## 4단계에서 만들 컴포넌트 (스펙)

| 컴포넌트           | 스펙                                                                                                                                                                                                                             |
| ------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `BottomSheet`      | 상단 radius `sheet`(24), `shadow-overlay`, 하단 `safe-area` 패딩, 드래그 핸들(시각용), 배경 딤. Esc·딤 클릭으로 닫기, 포커스 트랩, 열릴 때 첫 입력에 포커스, `role="dialog"` `aria-modal` + 제목 연결. shadcn Drawer/Dialog 기반 |
| `NumberKeypad`     | 3×4 격자(0-9, 00, 지우기), 키 높이 56px 이상, `surface-sunken` 배경, radius `control`. 물리 키보드 숫자·Backspace 지원, 각 키 `aria-label`. 금액은 `display-sm`로 즉시 표시                                                      |
| `SegmentedControl` | 높이 44px, 배경 `surface-sunken`, 선택 항목 `surface` + `text`. `role="radiogroup"`/좌우 화살표 이동, 선택 `aria-checked`. 매출/지출 전환, 7일/30일 전환                                                                         |
| `ListItem`         | 최소 높이 56px, 좌 아이콘(`primary-tint`/`expense-tint` 원형 배경) · 제목+보조 · 우측 `Amount`. 누를 수 있으면 `button`/`a`, hover `surface-sunken`. 구분은 `border` 헤어라인                                                    |
| `Badge`            | 높이 24px, pill, `micro`. tone: `warning`(재고 부족), `primary`(마감 완료), `neutral`. 배경은 `*-tint`, 글자는 본색, 아이콘·문구 동반                                                                                            |
| `Toast`            | `shadow-overlay`, radius `control`, 하단(모바일은 탭바 위) 표시, 4초 후 사라짐, `role="status"`(오류는 `role="alert"`). 해요체 문구 예) "매출을 저장했어요"                                                                      |

### 차트 규칙 (shadcn chart / Recharts)

- 지난 날 막대는 `primary-tint`, 오늘만 `primary`. 막대 상단 radius 6px 이하.
- 격자선은 `border` 한 가닥, 축 글자는 `caption` + `text-sub`.
- 지출 카테고리는 금액순 가로 막대, 색은 `expense` 단색(카테고리별 무지개 색 금지).
- 툴팁은 `shadow-overlay`, 금액은 `Amount`. 키보드로 막대에 포커스할 수 있고 값은 텍스트로도 제공해요 (`aria-label`).
- 애니메이션은 `duration-base`, reduced-motion이면 끔.
