# 인증 `/login` `/signup`

> 공통: [README](README.md) · 문구: [UX-WRITING](../UX-WRITING.md) · 흐름: [USER-FLOWS (a)(e)](../USER-FLOWS.md)
> 라우트 그룹 `(auth)`. M1은 mock이라 **입력 검증은 하되 어떤 값이든 통과**해요 (FR-AUTH-01/02). 카카오 로그인은 M3 이후라 버튼을 두지 않아요.
> 구현: `domains/auth` (`LoginScreen` `SignupScreen`, `useLogin` `useSignup` `useLogout`, `authQueries.me`), 가드 `src/proxy.ts`, 문구 `AUTH` 블록(`shared/config/copy.ts`).

## 1. 목적 · 핵심 숫자 · 핵심 CTA

| 항목      | 내용                                                                          |
| --------- | ----------------------------------------------------------------------------- |
| 목적      | 로그인하거나, 매장 정보를 입력해 가입하고 바로 시작해요                       |
| 핵심 숫자 | 해당 없음 (인증 화면). 대신 `StackMark` + 워드마크 "차곡"이 시선의 중심       |
| 핵심 CTA  | 로그인 화면 **로그인**, 가입 화면 **가입하기** (`Button primary lg`, 폭 100%) |

## 2. 레이아웃

### 모바일 (&lt;768)

```
┌──────────────────────────────────────┐
│        [StackMark] 차곡               │   로고 가운데, 상단 여백 48px
│                                      │
│ 로그인               title-1          │
│ 이메일과 비밀번호를 입력해 주세요       │   body text-text-sub
│ ┌ 이메일    [                      ]┐│   card 없이 bg-background 위 직접 배치
│ │ 비밀번호  [                  [눈] ]││   (또는 bg-surface rounded-card p-5)
│ └──────────────────────────────────┘│
│ [ 로그인 (primary lg) ]               │
│ [ 가입 없이 둘러보기 (secondary lg) ] │   Eye 아이콘 + 안내 "예시 매장을 보기만 할 수 있어요"
│ 처음이세요? 가입하기                   │   링크 (primary)
└──────────────────────────────────────┘
```

| 요소     | 토큰·컴포넌트                                                  |
| -------- | -------------------------------------------------------------- |
| 배경     | `bg-background`, 폼은 `Card`(`bg-surface rounded-card p-5`)    |
| 로고     | `StackMark` 24 + "차곡" 워드마크 (가운데)                      |
| 제목     | `text-title-1`, 보조 `text-body text-text-sub`                 |
| 필드     | `TextField` (높이 48+, `rounded-control`, `bg-surface-sunken`) |
| 비밀번호 | 우측 `Eye`/`EyeOff` 토글 버튼 (`aria-pressed`)                 |

### 데스크탑 (≥1024)

같은 구성, 화면 가운데 세로·가로 정렬, 카드 폭 **420px**, 사이드바 없음. 로고는 카드 위. 2분할 히어로는 쓰지 않아요.

### 가입 (`/signup`) 필드

| 순서 | 필드      | UI                                                                        |
| ---- | --------- | ------------------------------------------------------------------------- |
| 1    | 이메일    | `TextField type=email autocomplete="email"`                               |
| 2    | 비밀번호  | `TextField type=password autocomplete="new-password"` + 보기 토글         |
| 3    | 매장 이름 | `TextField autocomplete="organization"`                                   |
| 4    | 업종      | 칩 `radiogroup` 5개 (카페·디저트·베이커리·음식점·기타), 모바일 2열 그리드 |

가입 화면 하단 링크: `TEXT.auth.signup.toLogin`.

## 3. 데이터

| 항목      | 내용                                                                                                                                                                                                                                                                                                                                                                  |
| --------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 로그인    | `POST /auth/login` `{ email, password }` → `SessionSchema`                                                                                                                                                                                                                                                                                                            |
| 가입      | `POST /auth/signup` `{ email, password, storeName, businessType }` → 201 `SessionSchema` (기본 카테고리 6개 서버가 생성)                                                                                                                                                                                                                                              |
| 세션 확인 | 화면 가드는 Next `proxy`가 세션 쿠키로 해요 (API를 부르지 않아요). 조회·저장이 `UNAUTHORIZED`면(로그인 요청 제외) 브라우저 QueryClient가 캐시를 비우고 `POST /auth/logout`(쿠키 정리) 후 `/login?expired=1`로 보내요. 개발 중 `?__error=UNAUTHORIZED`로 오류를 흉내 내도 같은 흐름이라 로그아웃돼요. `GET /auth/me`(`['auth','me']`)는 세션 정보가 필요한 화면이 써요 |
| 성공 후   | 전체 캐시 초기화(이전 사용자 데이터 제거) + `['auth','me']`에 새 세션 → `router.replace('/dashboard')` (뒤로가기로 폼에 돌아오지 않게)                                                                                                                                                                                                                                |
| 로그아웃  | [SETTINGS](SETTINGS.md)                                                                                                                                                                                                                                                                                                                                               |

## 4. 상태

| 상태        | 처리                                                                                                                                                                                                                                                            |
| ----------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 로딩        | 제출 중 버튼 `loading` + 필드 `readOnly`(`disabled`면 실패 직후 포커스를 못 옮겨요), 성공 후 이동할 때까지 유지. 세션 확인은 proxy가 요청 단계에서 해서 따로 로딩 화면이 없어요                                                                                 |
| 빈 상태     | 해당 없음                                                                                                                                                                                                                                                       |
| 에러        | 로그인 실패(`UNAUTHORIZED`): 폼 상단 알림(`danger-tint`, `role="alert"`) `ERR.LOGIN_FAILED`. 이메일 중복(`CONFLICT`): 이메일 필드 `ERR.CONFLICT_EMAIL`. 서버·네트워크 오류: 폼 상단 알림 `ERR.INTERNAL`/`ERR.NETWORK` + "다시 시도"는 제출 버튼 재클릭으로 대체 |
| 마감된 날   | 해당 없음                                                                                                                                                                                                                                                       |
| 이미 로그인 | `/login`·`/signup` 접근 시 `/dashboard`로 이동 ([USER-FLOWS (e)](../USER-FLOWS.md#e-인증-가드))                                                                                                                                                                 |

## 5. 인터랙션 · 검증

| 필드      | 규칙                                   | 오류 키                                      |
| --------- | -------------------------------------- | -------------------------------------------- |
| 이메일    | 필수, 이메일 형식                      | `VAL.email.required` `VAL.email.format`      |
| 비밀번호  | 필수 (가입은 8자 이상 — 초안, M2 확정) | `VAL.password.required` `VAL.password.min`   |
| 매장 이름 | 필수, 1~30자                           | `VAL.storeName.required` `VAL.storeName.max` |
| 업종      | 필수, 5개 중 선택                      | `VAL.businessType.required`                  |

| 항목           | 내용                                                                                                                                                                                                                                           |
| -------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 검증 시점      | 제출 시도 후 + 필드 blur. 첫 오류 필드로 포커스 이동                                                                                                                                                                                           |
| 제출           | Enter로 제출, 중복 제출 방지 (`loading`)                                                                                                                                                                                                       |
| 로그인 실패 후 | 비밀번호만 비우고 이메일은 유지. 알림은 `role="alert"`로 읽히고 포커스는 비밀번호 필드로 가요                                                                                                                                                  |
| 비밀번호 보기  | 토글 `BTN.showPassword`/`BTN.hidePassword`(`aria-label`), `aria-pressed`                                                                                                                                                                       |
| 포커스 순서    | (가입) 이메일 → 비밀번호 → 보기 토글 → 매장 이름 → 업종 → 가입하기 → 로그인 링크. (로그인) 이메일 → 비밀번호 → 토글 → 로그인 → 가입 링크                                                                                                       |
| 첫 진입 포커스 | 이메일 필드 (모바일은 자동 포커스하지 않고 사용자가 탭 — 키보드가 로고를 가리는 걸 피해요)                                                                                                                                                     |
| 키보드(모바일) | 이메일 `inputMode=email`, 소프트 키보드가 열려도 CTA가 보이도록 `scroll-padding`                                                                                                                                                               |
| M1 mock        | 형식이 맞으면 서버가 항상 성공시켜요. 가입 후 대시보드는 **신규 매장 빈 상태** (`EMPTY.dashboard`), 로그인은 지금 목업 데이터 그대로. 오류 화면 확인용 예외: 비밀번호 `wrong-password` → 로그인 실패, 이메일 `taken@example.com` → 이메일 중복 |

### 가입 없이 둘러보기 (로그인 화면)

로그인 카드 안, 로그인 버튼 아래에 `secondary lg` 버튼 "가입 없이 둘러보기"(`Eye`)가 있어요 (화면당 primary는 로그인 하나). 누르면 `POST /auth/demo`로 읽기 전용 데모 세션을 열고 `/dashboard`로 `replace`해요. 진행 중에는 버튼이 로딩 상태예요. 서버가 둘러보기를 꺼 두면(404) 버튼 위에 "지금은 둘러볼 수 없어요…" 알림(`role="alert"`)이 떠요. 그 밖의 오류는 공통 `ERR.*` 문구예요. 로그인 폼과 상태를 나누지 않아요 (이메일·비밀번호는 그대로 남아요).

## 6. 문구

| 위치             | 문구                                                                                 |
| ---------------- | ------------------------------------------------------------------------------------ |
| 로그인 제목·보조 | `TEXT.auth.login.title` · `TEXT.auth.login.sub`                                      |
| 가입 제목·보조   | `TEXT.auth.signup.title` · `TEXT.auth.signup.sub`                                    |
| 필드 라벨        | 이메일 · 비밀번호 · 매장 이름 · 업종                                                 |
| 업종             | 카페 · 디저트 · 베이커리 · 음식점 · 기타                                             |
| placeholder      | 이메일 "owner@example.com" · 매장 이름 "예) 민지네 카페"                             |
| 링크             | `TEXT.auth.login.toSignup` · `TEXT.auth.signup.toLogin`                              |
| 버튼             | `BTN.login` · `BTN.signup` · `TEXT.auth.login.demo` (둘러보기)                       |
| 오류             | `VAL.*` · `ERR.LOGIN_FAILED` · `ERR.CONFLICT_EMAIL` · `ERR.INTERNAL` · `ERR.NETWORK` |

## 7. 접근성 체크

- [ ] 페이지당 `h1`(제목), 폼 `<form>` + `noValidate`(자체 검증), 모든 입력 `label` 연결 (placeholder로 라벨 대체 금지).
- [ ] 오류 `aria-invalid` + `aria-describedby`, 폼 상단 알림 `role="alert"`, 제출 실패 시 첫 오류로 포커스.
- [ ] 비밀번호 토글 버튼 `aria-pressed` + 동적 `aria-label`. `autocomplete` 속성으로 비밀번호 관리자 지원.
- [ ] 업종 `radiogroup`, 선택 `aria-checked`, 화살표 이동.
- [ ] 로그인 실패 메시지는 어떤 필드가 틀렸는지 노출하지 않아요 (`ERR.LOGIN_FAILED`).
- [ ] `focus-visible`, 터치 ≥ 48px(필드·버튼), 대비 AA, 확대 시 레이아웃 유지.

## 8. 관련 FR

FR-AUTH-01 ~ 04 (FR-AUTH-03 로그아웃은 [SETTINGS](SETTINGS.md), FR-AUTH-04 가드는 [USER-FLOWS (e)](../USER-FLOWS.md#e-인증-가드)) · FR-CAT-01 (가입 시 기본 카테고리 6개)
