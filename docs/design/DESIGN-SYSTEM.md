# 차곡 디자인 시스템

기준: [DECISIONS.md](DECISIONS.md). 브랜드는 [BRAND-GUIDE.md](BRAND-GUIDE.md).

## 원칙

| 원칙                   | 의미                                                     |
| ---------------------- | -------------------------------------------------------- |
| 연회색 배경 + 흰 카드  | 구분은 배경 대비로만. 카드에 테두리·그림자를 넣지 않아요 |
| 핵심 숫자 하나         | 화면마다 가장 큰 숫자 하나 (`display` / `display-sm`)    |
| CTA 하나               | 화면당 `primary` 버튼은 하나만                           |
| 바텀시트 + 숫자 키패드 | 모바일 입력은 시트에서, 금액은 숫자 키패드로             |
| 쌓인 층 모티프         | 로고·빈 상태·로딩에 `StackMark`를 반복해요               |
| 차트는 오늘만 진하게   | 지난 날은 `primary-tint`, 오늘만 `primary`               |
| 담백한 해요체          | "어제보다 52,000원 더 벌었어요"                          |

## 토큰 개요

정의는 `apps/web/src/app/globals.css` 한 곳이에요. 색·간격·radius는 토큰만 쓰고 임의 hex는 쓰지 않아요.

| 종류   | 토큰                                                                                                                                                                                       | Tailwind 사용 예                                                  |
| ------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ----------------------------------------------------------------- |
| 색     | `background` `surface` `surface-sunken` `border` `text` `text-sub` `text-disabled` `primary(-hover/-pressed/-foreground/-tint/-on-dark)` `expense(-tint)` `warning(-tint)` `danger(-tint)` | `bg-surface` `text-text-sub` `bg-primary`                         |
| Radius | `card` 20 · `control` 14 · `sheet` 24 · pill                                                                                                                                               | `rounded-card` `rounded-control` `rounded-t-sheet` `rounded-full` |
| 그림자 | `overlay` (바텀시트·팝오버·토스트 전용)                                                                                                                                                    | `shadow-overlay`                                                  |
| 모션   | `duration-fast` 150ms · `duration-base` 250ms · `ease-standard`                                                                                                                            | `duration-fast ease-standard`                                     |
| 타이포 | `display` `display-sm` `title-1~3` `body` `body-strong` `label` `caption` `micro`                                                                                                          | `text-title-2`                                                    |
| 숫자   | `.num` (`tabular-nums`)                                                                                                                                                                    | `className="num"`                                                 |

- 다크 토큰은 `.dark` 클래스와 `prefers-color-scheme: dark`(`:root:not(.light)`)에 정의돼 있어요. 화면은 라이트 먼저 완성해요.
- `prefers-reduced-motion`이면 전역으로 transition·animation을 꺼요.
- 포커스 링은 `:focus-visible` 2px `primary`, offset 2px (전역).
- 대비(WCAG AA)는 `src/shared/config/tokens.test.ts`가 검사해요. 색을 바꾸면 `tokens.ts`, `globals.css`, 문서를 같이 고쳐요.

## 문서 지도

| 문서                                       | 내용                                   |
| ------------------------------------------ | -------------------------------------- |
| [COLOR-TYPOGRAPHY.md](COLOR-TYPOGRAPHY.md) | 색 최종값·대비, 타입 스케일, 숫자 표기 |
| [COMPONENT-GUIDE.md](COMPONENT-GUIDE.md)   | 컴포넌트 props·상태·접근성             |
| [RESPONSIVE-GUIDE.md](RESPONSIVE-GUIDE.md) | 브레이크포인트, 내비게이션, 레이아웃   |
| [BRAND-GUIDE.md](BRAND-GUIDE.md)           | 심볼·워드마크·앱 아이콘                |

미리보기: `pnpm dev` 후 http://localhost:3000/design (개발 환경 전용).

## shadcn 컴포넌트 추가하는 법

shadcn은 접근성·동작만 가져와요. 모양은 전부 차곡 토큰으로 다시 입혀요. 설정은 `apps/web/components.json`.

1. 필요한 컴포넌트 하나만 소스를 `apps/web/src/shared/ui/`에 복사해요 (CLI가 안 되면 손으로 복사).
2. import 경로를 `@/shared/lib`(`cn`)·상대 경로로 맞추고 `shared/ui/index.ts`에서 export해요.
3. shadcn 기본 색(`bg-primary` 기본값, `zinc-*`, `border-input` 등)을 지우고 차곡 토큰으로 바꿔요. radius는 `rounded-card/control/sheet`.
4. 그림자·테두리를 제거하고 (`shadow-overlay`만 허용), `focus-visible` 포커스 링이 보이는지 확인해요.
5. 실제로 쓰는 컴포넌트만 추가하고, 테스트와 [COMPONENT-GUIDE.md](COMPONENT-GUIDE.md)를 갱신해요.
