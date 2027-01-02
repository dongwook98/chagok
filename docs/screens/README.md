# 화면 설계서

> 기준: [DECISIONS.md](../design/DECISIONS.md) · 요구사항: [PRD](../product/PRD.md) · API: [API-SPEC](../api/API-SPEC.md) · 문구: [UX-WRITING](../UX-WRITING.md) · 흐름: [USER-FLOWS](../USER-FLOWS.md) · 용어: [GLOSSARY](../GLOSSARY.md)
> 토큰·컴포넌트: [DESIGN-SYSTEM](../design/DESIGN-SYSTEM.md) · [COLOR-TYPOGRAPHY](../design/COLOR-TYPOGRAPHY.md) · [COMPONENT-GUIDE](../design/COMPONENT-GUIDE.md) · [RESPONSIVE-GUIDE](../design/RESPONSIVE-GUIDE.md)

수직 슬라이스를 구현할 때 해당 화면 설계서를 그대로 따라요 ([실행 계획](../exec-plans/completed/001-mvp.md)). 설계서와 구현이 달라지면 설계서를 먼저 고쳐요.

## 화면 목록

| 라우트             | 문서                             | 핵심 숫자               | 핵심 CTA          | 슬라이스 순서 |
| ------------------ | -------------------------------- | ----------------------- | ----------------- | ------------- |
| `/dashboard`       | [DASHBOARD.md](DASHBOARD.md)     | 오늘 매출               | ＋ 입력           | 1             |
| `/sales`           | [SALES.md](SALES.md)             | 기간 매출 합계          | 매출 입력         | 2             |
| `/expenses`        | [EXPENSES.md](EXPENSES.md)       | 기간 지출 합계          | 지출 입력         | 2             |
| (전역 시트)        | [QUICK-ENTRY.md](QUICK-ENTRY.md) | 입력 중인 금액          | 저장              | 2             |
| `/inventory`       | [INVENTORY.md](INVENTORY.md)     | 재고 부족 품목 수       | 품목 추가         | 3             |
| `/closing`         | [CLOSING.md](CLOSING.md)         | 현금 차액               | 마감하기          | 4             |
| `/settings`        | [SETTINGS.md](SETTINGS.md)       | 없음 (매장 이름이 제목) | 저장              | 5             |
| `/login` `/signup` | [AUTH.md](AUTH.md)               | 없음                    | 로그인 / 가입하기 | 6             |

## 공통 템플릿

모든 화면 문서는 아래 8개 절을 같은 순서로 가져요.

| 절                             | 내용                                                                                                                                                                |
| ------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1. 목적 · 핵심 숫자 · 핵심 CTA | 화면이 풀 문제 한 줄, 가장 크게 보일 숫자 **하나**, `primary` 버튼 **하나** ([레이아웃 원칙](../design/DECISIONS.md#비주얼-시스템-초안-값--design-system에서-확정)) |
| 2. 레이아웃                    | 모바일(&lt;768, 하단 탭) / 데스크탑(≥1024, 사이드바). 블록 순서·ASCII 와이어프레임, 토큰·컴포넌트 이름 사용. 768~1023(`md`)은 모바일 구조에 2열을 허용해요          |
| 3. 데이터                      | 엔드포인트, 쿼리 키([ARCHITECTURE 5.1](../architecture/ARCHITECTURE.md)), mutation 후 invalidate([5.2](../architecture/ARCHITECTURE.md))                            |
| 4. 상태                        | 로딩 · 빈 상태 · 에러 · 마감된 날. 문구는 UX-WRITING 키로 참조해요. 오프라인은 범위 밖                                                                              |
| 5. 인터랙션 · 검증             | 필드별 규칙·오류 키, 키보드·포커스 순서, 모바일 바텀시트 vs 데스크탑 다이얼로그                                                                                     |
| 6. 문구                        | 화면에 보이는 모든 문구. 공통 문구는 UX-WRITING 키, 화면 고유 문구는 표로                                                                                           |
| 7. 접근성 체크                 | `aria-*`, 라이브 영역, `focus-visible`, 대비·터치 영역                                                                                                              |
| 8. 관련 FR                     | PRD 기능 요구사항 ID                                                                                                                                                |

## 공통 규칙

| 항목        | 규칙                                                                                                                              |
| ----------- | --------------------------------------------------------------------------------------------------------------------------------- |
| 레이아웃    | 배경 `bg-background` + 흰 카드 `bg-surface rounded-card p-5 md:p-6`. 테두리·그림자 없음 (`shadow-overlay`는 시트·팝오버·토스트만) |
| 페이지 틀   | `lg` 최대 폭 1200px 가운데 정렬, 좌우 여백 모바일 16px / `md` 32px, 카드 간격 모바일 12–16px / `lg` 24px                          |
| 모바일 하단 | 하단 탭 56px + safe-area 여백을 스크롤 콘텐츠 아래에 둬요                                                                         |
| 페이지 제목 | `text-title-1` (데스크탑), 모바일은 헤더에 `text-title-3`                                                                         |
| 핵심 숫자   | 모바일 `text-display-sm`, 데스크탑 `text-display` + `num` (`Amount`)                                                              |
| 날짜        | 영업일 = KST 달력 날짜, 오늘 = `todayKst()` (`shared/lib`)                                                                        |
| 로딩        | 카드·화면 단위 `LoadingState` (`StackMark animated`), 영역 높이를 고정해 레이아웃이 튀지 않게 해요                                |
| 에러        | `ErrorState` (제목 + `ERR.*` 문구 + "다시 시도" `BTN.retry`) — 아래 "추가 컴포넌트" 참고. 조회 오류는 쿼리 `refetch`              |
| 마감된 날   | 읽기 전용 배지 `Badge tone=primary` "마감했어요"(`LABEL.closing.closed`) + 수정 시도 시 `ERR.DAY_CLOSED` 안내                     |
| 토스트      | 저장·수정·삭제 성공은 `Toast`(`TOAST.*`)                                                                                          |
| 폼          | React Hook Form + `zodResolver`(contracts 스키마). 제출 중 버튼 `loading`, 오류는 `VAL.*`/`ERR.*`                                 |
| 입력 UI     | 모바일 `BottomSheet` + `NumberKeypad`, 768 이상 중앙 `Dialog`(키패드 숨김, `inputMode="numeric"` 입력창)                          |
| 아이콘      | Lucide 선 아이콘, 크기 20, `aria-hidden` (의미는 텍스트로)                                                                        |

### 내비게이션 (app-shell)

| 환경                    | 구성                                                                                                                                                                                                                         |
| ----------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 모바일·태블릿(&lt;1024) | 하단 탭 5개: 홈(`House`) / 기록(`NotebookText`, 매출·지출 전환) / ＋입력(`Plus`, 중앙 강조) / 재고(`Package`) / 마감(`CalendarCheck`). 설정은 우상단 매장 아이콘(`Store`)                                                    |
| 데스크탑(≥1024)         | 좌측 사이드바 240px: 상단 "＋ 입력" 버튼(메뉴 아님, `primary`) → 메뉴 6개 대시보드(`LayoutDashboard`)·매출(`TrendingUp`)·지출(`Receipt`)·재고(`Package`)·마감(`CalendarCheck`)·설정(`Settings`) + 상단 헤더(매장 이름, 날짜) |

- 현재 메뉴는 `aria-current="page"`, 선택 항목 `bg-primary-tint text-primary`.
- 매장 이름은 `store` 조회가 생기면(설정 슬라이스) 데스크탑 헤더 왼쪽에 넣어요. 그 전까지 헤더에는 오늘 날짜만 있어요.
- ＋입력 버튼은 `useQuickEntryStore.open()`을 불러요. 시트 본체 `QuickEntrySheet`는 `AppShell`이 한 번만 그리고, 2단계 폼은 각 도메인이 채우는 슬롯이에요 ([QUICK-ENTRY 슬롯 계약](QUICK-ENTRY.md#슬롯-계약-2단계-폼--쉘)).
- 둘러보기 세션(`me.isDemo`)이면 맨 위에 얇은 안내 띠가 떠요(`bg-primary-tint`, "둘러보기 중이에요. 저장은 되지 않아요" + "가입하기" 버튼). `DemoBanner`는 auth 도메인이고, app-shell이 auth를 import하지 않도록 `app/(app)/layout.tsx`가 `AppShell`의 `banner` 슬롯으로 넘겨요. "가입하기"는 로그아웃한 뒤 `/signup`으로 가요 (로그인 상태에서는 proxy가 `/signup`을 대시보드로 돌려보내서요). 쓰기를 시도하면 서버가 `DEMO_READ_ONLY`를 주고 화면은 그 문구를 기존 오류 알림·토스트로 보여줘요.
- 기록 탭은 `/sales`와 `/expenses`를 `SegmentedControl`(매출 | 지출)로 전환해요. `AppShell`의 `RecordsSwitch`가 1024 미만에서 본문 맨 위에 그려요 (화면이 바뀌어도 포커스가 남게). 이때 화면 제목 `h1`은 보조기술에만 남겨요. 다음 화면을 받는 동안 이전 화면은 흐리게 하고, 방문 기록은 쌓지 않아요(`replace`).
- 화면 내부에 `primary` 버튼이 따로 있으면(예: 마감하기) 사이드바의 "＋ 입력" 버튼은 `secondary`로 낮춰요 ("화면당 primary 하나" 규칙).

### 추가 컴포넌트 필요 목록

[COMPONENT-GUIDE](../design/COMPONENT-GUIDE.md)에 아직 없는 것들이에요. 슬라이스에서 처음 필요할 때 `shared/ui`에 추가하고 가이드를 갱신해요.

| 컴포넌트                         | 쓰임                                                  | 비고                                                    |
| -------------------------------- | ----------------------------------------------------- | ------------------------------------------------------- |
| `TextField` / `MoneyField`       | 폼 입력, 금액 입력 (`inputMode="numeric"`, 쉼표 포맷) | shadcn Input 기반, 오류·도움말 연결(`aria-describedby`) |
| `Select` / `DateField`           | 카테고리·단위·업종 / 날짜 (`<input type="date">`)     | 모바일은 네이티브 우선                                  |
| `ConfirmDialog`                  | 삭제·재오픈 확인                                      | shadcn AlertDialog 기반                                 |
| `Dialog`                         | 768 이상 입력 폼                                      | `BottomSheet`와 같은 내용 컴포넌트 공유                 |
| `NumberKeypad variant="decimal"` | 재고 수량 입력                                        | "00" 자리를 "."으로 바꿔요                              |
| `Stepper`                        | 재고 +/-                                              | 버튼 2개 + 수량, 터치 44px                              |
