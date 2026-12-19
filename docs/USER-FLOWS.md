# 차곡 사용자 흐름

> 화면 상세: [screens/README.md](screens/README.md) · 문구: [UX-WRITING](UX-WRITING.md) · 무효화 규칙: [ARCHITECTURE 5.2](architecture/ARCHITECTURE.md)
> 노드 문구는 흐름 설명용이에요. 화면에 보이는 실제 문구는 UX-WRITING을 따라요.

## a. 가입부터 첫 매출까지

가입 → 매장 생성 → 대시보드 빈 상태 → 첫 매출 입력 → 대시보드 반영 (성공 지표 "첫 입력까지 3분 이내").

```mermaid
flowchart TD
  A["/signup 진입"] --> B["이메일·비밀번호·매장 이름·업종 입력"]
  B --> C{"검증 통과?"}
  C -- "아니요" --> B1["필드 아래 VAL 오류 표시"] --> B
  C -- "예" --> D["POST /auth/signup"]
  D --> E{"응답"}
  E -- "CONFLICT 이메일 중복" --> E1["이메일 필드에 ERR.CONFLICT_EMAIL"] --> B
  E -- "INTERNAL / 네트워크" --> E2["폼 상단 알림, 다시 제출"] --> B
  E -- "201 세션 + 매장 + 기본 카테고리 6개" --> F["캐시 초기화 후 /dashboard 이동"]
  F --> G["대시보드 빈 상태: 오늘 첫 매출을 입력해 보세요"]
  G --> H["매출 입력 버튼 또는 ＋ 입력"]
  H --> I["매출 입력 시트 열림"]
  I --> J["금액 입력 후 저장"]
  J --> K["POST /sales 성공"]
  K --> L["토스트: 매출을 저장했어요"]
  K --> M["dashboard 쿼리 무효화"]
  M --> N["대시보드에 오늘 매출 반영, 어제 비교 문구 표시"]
```

## b. ＋ 입력 시트

```mermaid
flowchart TD
  S1["모바일: 하단 탭 가운데 ＋"] --> O["입력 시트 열림"]
  S2["데스크탑: 사이드바 상단 ＋ 입력 버튼"] --> O
  S3["화면 안 빈 상태 액션 / 재고 행 조정"] --> P["종류 미리 지정, 1단계 건너뜀"]
  O --> T{"종류 선택"}
  T -- "매출" --> F1["매출 폼: 날짜, 결제수단 4개, 메모"]
  T -- "지출" --> F2["지출 폼: 날짜, 카테고리, 금액, 메모"]
  T -- "재고" --> F3["재고 폼: 품목 선택, 줄이기 또는 늘리기, 수량"]
  P --> F1
  P --> F2
  P --> F3
  F1 --> V{"날짜가 마감된 날?"}
  F2 --> V
  V -- "예" --> V1["DAY_CLOSED 안내, 저장 비활성, 마감 화면 링크"]
  V -- "아니요" --> W["금액 입력 후 저장"]
  F3 --> W
  W --> X{"검증 통과?"}
  X -- "아니요" --> X1["VAL 오류, 시트 유지"] --> W
  X -- "예" --> Y["POST 요청"]
  Y --> Z{"응답"}
  Z -- "DAY_CLOSED" --> V1
  Z -- "INSUFFICIENT_STOCK" --> Z1["재고가 부족해서 줄일 수 없어요, 시트 유지"] --> W
  Z -- "기타 오류" --> Z2["시트 안 알림, 입력값 보존"] --> W
  Z -- "성공" --> OK["시트 닫기, 포커스를 진입 버튼으로"]
  OK --> TS["토스트 표시"]
  OK --> INV["관련 쿼리 무효화"]
  INV --> Q1["매출: sales, dashboard, closings, activities"]
  INV --> Q2["지출: expenses, dashboard, closings, activities"]
  INV --> Q3["재고: inventory-items, dashboard, activities"]
```

## c. 일일 마감

시작 시재 → 실제 현금 → 차액 → 마감 → 잠금 → 재오픈. `cashExpected = startingCash + 현금 매출`, `cashDiff = cashCounted − cashExpected`.

```mermaid
flowchart TD
  A["/closing 진입 (기본 오늘, 날짜 이동 가능)"] --> B["GET /closings/:date"]
  B --> C{"status"}
  C -- "open" --> D["미리보기: 결제수단별 매출, 지출 합계"]
  C -- "reopened" --> D
  C -- "closed" --> R["읽기 전용 + 마감했어요 배지"]
  D --> E["시작 시재 입력 (기본값 defaultStartingCash)"]
  E --> F["예상 현금 = 시작 시재 + 현금 매출 (즉시 계산)"]
  F --> G["실제 현금 입력"]
  G --> H["차액 = 실제 현금 − 예상 현금 (즉시 표시)"]
  H --> I{"차액"}
  I -- "0" --> I1["현금이 딱 맞아요"]
  I -- "음수" --> I2["N원 부족해요"]
  I -- "양수" --> I3["N원 남아요"]
  I1 --> J["메모 입력 (선택)"]
  I2 --> J
  I3 --> J
  J --> K["마감하기"]
  K --> L{"POST /closings/:date"}
  L -- "CONFLICT 이미 마감" --> L1["오류 토스트 후 closings 새로고침"] --> B
  L -- "성공 closed" --> M["스냅샷 저장, 매출·지출 기록 잠금"]
  M --> N["토스트: 마감했어요, 읽기 전용 전환"]
  N --> R
  R --> S["마감 다시 열기"]
  S --> T{"확인 다이얼로그"}
  T -- "취소" --> R
  T -- "다시 열기" --> U["POST /closings/:date/reopen"]
  U --> V["status: reopened, 매출·지출 수정 가능"]
  V --> W["기록 수정 후 다시 마감하기"] --> D
  M --> X["잠긴 날에 매출·지출 변경 시도"]
  X --> Y["DAY_CLOSED: 마감된 날은 수정할 수 없어요"]
  Y --> S
```

마감·재오픈 후 무효화: `closings`, `sales`, `expenses`, `dashboard`, `activities`.

## d. 재고 조정

```mermaid
flowchart TD
  A["/inventory 품목 행"] --> B{"조정 방법"}
  B -- "빠른 조정: + 또는 − 탭" --> C["수량 ±1 낙관적 갱신"]
  B -- "수량 탭: 직접 조정 시트" --> D["줄이기 또는 늘리기 선택 후 수량 입력"]
  D --> D1{"조정 후 수량 0 미만?"}
  D1 -- "예" --> D2["VAL.delta.insufficient, 저장 비활성"] --> D
  D1 -- "아니요" --> E["POST /inventory-items/:id/adjustments"]
  C --> E
  E --> F{"응답"}
  F -- "성공: 갱신된 품목" --> G["토스트: 우유 수량을 1L 줄였어요 등"]
  G --> H["inventory-items, dashboard, activities 무효화"]
  H --> I{"수량 < 최소 수량?"}
  I -- "예" --> I1["재고 부족 배지 표시, 대시보드 재고 부족 목록에 포함"]
  I -- "아니요" --> I2["배지 없음"]
  F -- "INSUFFICIENT_STOCK" --> J["낙관적 갱신 롤백, 재고가 부족해서 줄일 수 없어요"]
  F -- "기타 오류" --> K["롤백, 오류 토스트"]
```

## e. 인증 가드

```mermaid
flowchart TD
  A["URL 접근"] --> B{"경로 그룹"}
  B -- "(app): dashboard, sales, expenses, inventory, closing, settings" --> C{"세션 있음?"}
  C -- "예" --> D["화면 표시"]
  C -- "아니요" --> E["/login 으로 이동"]
  B -- "(auth): login, signup" --> F{"세션 있음?"}
  F -- "예" --> G["/dashboard 로 이동"]
  F -- "아니요" --> H["로그인 또는 가입 화면 표시"]
  D --> I["API가 UNAUTHORIZED 응답"]
  I --> J["캐시 초기화 후 /login 이동"]
  D --> K["설정에서 로그아웃"]
  K --> L["POST /auth/logout, 캐시 초기화"]
  L --> E
  H --> M["로그인 또는 가입 성공"]
  M --> G
```

| 항목      | 규칙                                                                                                                                                                                                                                                                                                                                                              |
| --------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 판정      | Next `proxy`(`src/proxy.ts`)가 세션 쿠키로 `(app)` 그룹을 가드하고, 클라이언트는 조회·저장이 `UNAUTHORIZED`면(로그인 요청 제외) 캐시를 비우고 쿠키를 정리(`POST /auth/logout`, 실패해도 진행)한 뒤 `/login?expired=1`로 보내요. `expired`가 붙은 `/login`은 쿠키가 남아 있어도 proxy가 통과시켜 루프가 생기지 않아요                                              |
| M1        | MSW가 쿠키 플래그로 로그인 상태를 표시해요. 로그인·가입은 어떤 값이든 성공해요. 개발·테스트에서는 **쿠키가 없으면 로그인된 상태(데모 매장)**라 처음 열어도 화면이 바로 보이고, 로그아웃하면 `signed-out` 쿠키가 남아 `/login`으로 가요. 프로덕션 빌드는 기본이 로그인 필요(데모 배포만 `AUTH_DEMO_SESSION=1`), 개발에서 M2 동작을 보려면 `AUTH_REQUIRE_SESSION=1` |
| M2        | 실제 `chagok_session` 쿠키(httpOnly)가 있어야 로그인된 것이에요. `pnpm dev:full`이 `AUTH_REQUIRE_SESSION=1`을 줘서 쿠키가 없으면 `/login`, 로그아웃하면 api가 쿠키를 지워요. 쿠키가 남았는데 세션이 끝났으면(만료·DB 초기화) 위 "판정"대로 `/login?expired=1`                                                                                                     |
| `/`       | 로그인 상태면 `/dashboard`, 아니면 `/login`                                                                                                                                                                                                                                                                                                                       |
| 이동 방식 | `router.replace`로 이동해 뒤로가기가 가드 화면으로 돌아오지 않게 해요                                                                                                                                                                                                                                                                                             |
