# 차곡 브랜드 가이드

기준: [DECISIONS.md](DECISIONS.md). 에셋은 `apps/web/public/brand/`, 생성기는 `scripts/generate-brand.mjs`.

## 심볼 — 겹쳐 쌓인 장부

같은 길이의 둥근 막대 3개가 위로 갈수록 오른쪽으로 어긋나며 쌓이고, 위로 갈수록 옅어져요. 하루하루 기록이 쌓이는 모습이에요.

| 항목 | 값 (24 grid) |
|---|---|
| 막대 | 15 × 5, radius 2 |
| 간격 | 1.25 (파비콘은 1.6) |
| 어긋남 | 한 층에 오른쪽으로 2 |
| 잉크 영역 | x 2.5–21.5, y 3.25–20.75 (가운데 정렬) |
| 불투명도 (아래→위) | 밝은 배경 1 / 0.7 / 0.4, 어두운 배경 1 / 0.75 / 0.52 |

- 쌓는 방향(아래가 가장 진함), 막대 길이, 어긋나는 방향은 바꾸지 않아요.
- 회전, 그림자, 그라데이션, 외곽선을 넣지 않아요.
- 빈 상태·로딩 화면에서 막대 모티프를 반복해 써도 돼요 (예: 막대가 하나씩 쌓이는 로딩).

## 워드마크

- 메인: 한글 **차곡** — Pretendard ExtraBold, 자간 -4%, 글자는 path로 변환
- 보조: 영문 **chagok** — Pretendard Bold, 자간 -2%. 도메인·영문 표기가 필요한 곳에만 써요.

## 조합 (가로 로고)

- 심볼 높이 = 워드마크 높이 × 1.1, 심볼과 글자 간격 = 워드마크 높이 × 0.38, 세로 가운데 정렬
- 여백: 사방으로 최소 워드마크 높이의 0.5배
- 최소 크기: 가로 로고 높이 20px, 심볼 단독 16px

## 색

| 배경 | 심볼 | 글자 | 파일 |
|---|---|---|---|
| 밝은 배경 | `#0E8A60` | `#191C1A` | `logo.svg`, `symbol.svg`, `wordmark.svg` |
| 어두운 배경 | `#3CC48C` | `#F2F4F3` | `logo-dark.svg`, `symbol-dark.svg`, `wordmark-dark.svg` |
| 그린·사진 위 | 흰색 | 흰색 | `logo-white.svg`, `symbol-white.svg` |
| 1도 인쇄 | `#191C1A` | `#191C1A` | `symbol-black.svg` |

## 앱 아이콘·파비콘

| 파일 | 용도 |
|---|---|
| `app-icon.svg`, `app-icon-1024.png` | 원본. 그린 배경 꽉 채움, 흰 심볼 폭 56% (OS가 모서리를 깎아요) |
| `app-icon-rounded.svg` | 문서·소개용 (radius 22.5%) |
| `icon-192.png`, `icon-512.png` | PWA 매니페스트 (512는 maskable 겸용) |
| `apple-touch-icon.png` | iOS 홈 화면 (180px) |
| `favicon.svg`, `favicon.ico` | 브라우저 탭. 작은 크기용으로 심볼을 74%로 키우고 간격을 넓혔어요 (16/32/48px) |

Next.js 연결: `src/app/icon.svg`, `src/app/favicon.ico`, `src/app/apple-icon.png`, `src/app/manifest.ts`.

## 하지 말 것

- 블루·오렌지 계열로 바꾸기 (토스·당근과 겹쳐요)
- 3D 이모지·일러스트와 같이 쓰기
- 워드마크를 시스템 폰트 텍스트로 대신 쓰기 (반드시 SVG 사용)
