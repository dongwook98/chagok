# 색·타이포그래피

정의: `apps/web/src/app/globals.css`. 대비 검사: `apps/web/src/shared/config/tokens.test.ts`.
대비 비율은 WCAG 2.x 기준이고 `surface` / `background` 위에서 잰 값이에요. 텍스트는 4.5:1 이상이에요.

## 라이트 (기본)

| 토큰                 | hex       | 대비 surface / background | 용도                                             |
| -------------------- | --------- | ------------------------- | ------------------------------------------------ |
| `background`         | `#F3F4F2` | -                         | 앱 배경                                          |
| `surface`            | `#FFFFFF` | -                         | 카드                                             |
| `surface-sunken`     | `#ECEEEB` | -                         | 입력창·키패드·secondary 버튼 배경                |
| `border`             | `#E3E6E2` | -                         | 구분선·입력창 테두리만 (카드에는 쓰지 않아요)    |
| `text`               | `#191C1A` | 17.18 / 15.57             | 본문                                             |
| `text-sub`           | `#66706B` | 5.13 / 4.65               | 보조 텍스트 (초안 `#6B7570`에서 조정)            |
| `text-disabled`      | `#A3ABA7` | 2.35 / 2.13               | 비활성 (대비 규칙 예외, 정보 전달에 쓰지 않아요) |
| `primary`            | `#0B7D56` | 5.14 / 4.66               | CTA, 오늘 강조, 링크 (초안 `#0E8A60`에서 조정)   |
| `primary-hover`      | `#09704D` | 6.11 / 5.54               | hover                                            |
| `primary-pressed`    | `#075E40` | 7.82 / 7.09               | pressed                                          |
| `primary-foreground` | `#FFFFFF` | primary 위 5.14           | primary 배경 위 글자                             |
| `primary-tint`       | `#E1F4EC` | -                         | 지난 날 차트 막대, 아이콘 배경, 선택 상태        |
| `primary-on-dark`    | `#3CC48C` | -                         | 어두운 배경 위 심볼·강조                         |
| `expense`            | `#5C6561` | 6.02 / 5.46               | 지출 금액·아이콘                                 |
| `expense-tint`       | `#ECEEEB` | -                         | 지출 아이콘 배경                                 |
| `warning`            | `#B4471E` | 5.44 / 4.93               | 재고 부족                                        |
| `warning-tint`       | `#FCEDE6` | -                         | 경고 배경                                        |
| `danger`             | `#C8372D` | 5.20 / 4.71               | 삭제·오류                                        |
| `danger-tint`        | `#FCEBEA` | -                         | 오류 배경                                        |

포커스 링은 `primary`예요.

로고의 브랜드 그린은 `#0E8A60` 그대로예요 (`public/brand/`). UI의 `primary`는 AA 대비를 맞춰 조금 어둡게 조정한 값이라서 둘이 살짝 달라요. 로고 에셋은 바꾸지 않아요.

## 다크 (토큰만 정의, 화면은 라이트 먼저)

| 토큰                       | hex                   | 대비 surface / background |
| -------------------------- | --------------------- | ------------------------- |
| `background`               | `#121513`             | -                         |
| `surface`                  | `#1B1F1D`             | -                         |
| `surface-sunken`           | `#232825`             | -                         |
| `border`                   | `#2C322F`             | -                         |
| `text`                     | `#EEF1EF`             | 14.65 / 16.16             |
| `text-sub`                 | `#9BA59F`             | 6.57 / 7.24               |
| `text-disabled`            | `#5E6762`             | 2.85 / 3.14 (예외)        |
| `primary`                  | `#3CC48C`             | 7.51 / 8.29               |
| `primary-hover`            | `#52CF9C`             | 8.54 / 9.42               |
| `primary-pressed`          | `#2FA877`             | 5.54 / 6.12               |
| `primary-foreground`       | `#0B1F16`             | primary 위 7.75           |
| `primary-tint`             | `#16352A`             | -                         |
| `primary-on-dark`          | `#3CC48C`             | -                         |
| `expense` / `expense-tint` | `#A3ABA7` / `#232825` | 7.09 / 7.83               |
| `warning` / `warning-tint` | `#F0875A` / `#3A2118` | 6.60 / 7.28               |
| `danger` / `danger-tint`   | `#F07068` / `#3A1C1A` | 5.73 / 6.32               |

## 색 사용 규칙

| 의미                            | 색               | 규칙                                        |
| ------------------------------- | ---------------- | ------------------------------------------- |
| 매출(수입)                      | `primary`        | 오늘·핵심 수치 강조에 써요                  |
| 지출                            | `expense` (중립) | 빨강을 쓰지 않아요. 지출은 나쁜 게 아니에요 |
| 삭제·오류                       | `danger`         | 되돌리기 어려운 동작과 오류에만 써요        |
| 재고 부족                       | `warning`        | 재고 부족 배지·안내에만 써요                |
| 색만으로 의미를 전달하지 않아요 |                  | 아이콘·문구를 함께 써요                     |

## 타이포그래피

서체는 Pretendard 단일 (Variable dynamic subset, `app/layout.tsx`에서 로드). `--font-sans`: `"Pretendard Variable", Pretendard, -apple-system, system-ui, sans-serif`.
본문은 16px, `word-break: keep-all`, `-webkit-font-smoothing: antialiased`.

| 토큰          | 크기/행간 | weight | 자간    | 용도               |
| ------------- | --------- | ------ | ------- | ------------------ |
| `display`     | 40/48     | 800    | -0.03em | 데스크탑 핵심 숫자 |
| `display-sm`  | 32/40     | 800    | -0.03em | 모바일 핵심 숫자   |
| `title-1`     | 28/36     | 700    | -0.02em | 페이지 제목        |
| `title-2`     | 22/30     | 700    | -0.02em | 섹션 제목, 큰 금액 |
| `title-3`     | 18/26     | 700    | -0.01em | 카드 제목          |
| `body`        | 16/24     | 400    | -       | 본문               |
| `body-strong` | 16/24     | 600    | -       | 강조 본문, 버튼    |
| `label`       | 14/20     | 500    | -       | 라벨, 보조 정보    |
| `caption`     | 13/18     | 500    | -       | 캡션               |
| `micro`       | 12/16     | 500    | -       | 배지, 탭 라벨      |

## 숫자 표기

- 금액은 `482,000원` (천 단위 쉼표 + `원`). 음수는 `-12,000원`, 증감은 `+52,000원`. `formatWon`, `formatSignedWon` (`@/shared/lib`)을 써요.
- 모든 금액·수치는 `tabular-nums` (`Amount` 컴포넌트 또는 `.num`).
- 화면의 핵심 숫자는 크게: 모바일 `display-sm`, 데스크탑 `display`.
- 단위(`원`)는 숫자와 붙여 써요.
