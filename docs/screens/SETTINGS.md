# 설정 `/settings`

> 공통: [README](README.md) · 문구: [UX-WRITING](../UX-WRITING.md)
> 모바일 진입: 헤더 우상단 매장 아이콘(`Store`). 데스크탑 진입: 사이드바 "설정".

## 1. 목적 · 핵심 숫자 · 핵심 CTA

| 항목 | 내용 |
|---|---|
| 목적 | 매장 정보·기본 시작 시재를 바꾸고, 지출 카테고리를 관리하고, 로그아웃해요 |
| 핵심 숫자 | 해당 없음 (설정 화면). 대신 **매장 이름**을 `title-1`로 크게 보여줘요. 기본 시작 시재 값은 폼 필드 |
| 핵심 CTA | **저장** (매장 정보 카드의 `Button primary`). 로그아웃은 `secondary`, 카테고리 추가는 `ghost`/`secondary` |

## 2. 레이아웃

### 모바일 (&lt;768) — 카드 1열

```
┌ header: 설정                                   ┐
│ 민지네 카페   title-1          [카페] Badge     │
├ 1 매장 정보 ─────────────────────────────────┐ │
│ 매장 이름   [ 민지네 카페        ]              │
│ 업종        ( 카페 )( 디저트 )( 베이커리 )…     │
│ 기본 시작 시재 [ 50,000원 ] 마감할 때 미리 채워져요 │
│ [                  저장  (primary)           ] │
├ 2 지출 카테고리 ─────────────────────────────┤ │
│ 재료비      [↑][↓] [수정] [삭제]                 │
│ …                                              │
│ [ 새 카테고리 이름 ] [추가]                      │
├ 3 계정 ──────────────────────────────────────┤ │
│ owner@example.com                              │
│ [ 로그아웃 (secondary) ]                         │
└ 하단 탭 ───────────────────────────────────────┘
```

### 데스크탑 (≥1024)

본문 폭 최대 720px(설정은 읽기 쉬운 폭), 카드 3개 세로 배치. 헤더에 매장 이름 `title-1`. (넓은 화면에서 2열로 늘리지 않아요.)

| 카드 | 컴포넌트·토큰 |
|---|---|
| 1 매장 정보 | `Card`, `TextField`(이름), 업종 선택(칩 `radiogroup`, 5개), `MoneyField`(기본 시작 시재), `Button primary` 저장 |
| 2 지출 카테고리 | `Card`, 행 = 이름 `body-strong` + `Badge neutral` "기본"(시드 6개) + 버튼 `ChevronUp` `ChevronDown` `Pencil` `Trash2` (모두 아이콘 버튼 + `aria-label`), 하단 추가 입력 + "추가" |
| 3 계정 | `Card`, 이메일 `label text-sub`, `Button secondary` 로그아웃 |

## 3. 데이터

| 항목 | 내용 |
|---|---|
| 매장 조회 | `GET /store` → `['store']` (`name`, `businessType`, `defaultStartingCash`) |
| 매장 수정 | `PATCH /store` `{ name, businessType, defaultStartingCash }` → invalidate `store`, `closings` (마감 미리보기의 시작 시재 기본값). 성공하면 헤더 매장 표시가 바로 바뀌어요 (FR-SET-01) |
| 카테고리 조회 | `GET /expense-categories` → `['expense-categories']` (보관 제외, `sortOrder` 순) |
| 카테고리 추가 | `POST /expense-categories` `{ name }` → invalidate `expense-categories`, `expenses`, `dashboard` |
| 이름 변경·순서 | `PATCH /expense-categories/:id` `{ name }` 또는 `{ sortOrder }` → 같은 invalidate |
| 삭제(보관) | `DELETE /expense-categories/:id` → 같은 invalidate |
| 이메일 | `['auth', 'me']` (`SessionSchema.user.email`) |
| 로그아웃 | `POST /auth/logout` → 전체 캐시 초기화 → `/login` |

## 4. 상태

| 상태 | 처리 |
|---|---|
| 로딩 | 카드별 `LoadingState` (매장 정보 폼은 로드 후에 기본값 채움 — 로딩 중 입력 비활성) |
| 빈 상태 | 카테고리는 항상 1개 이상이라 빈 상태가 없어요 (마지막 하나는 삭제 불가) |
| 에러 | 조회 실패: 카드별 `ErrorState` "설정을 불러오지 못했어요" + 다시 시도. 저장 실패: 카드 안 알림 `ERR.*` (입력값 보존) |
| 마감된 날 | 해당 없음 |

## 5. 인터랙션 · 검증

### 매장 정보 (`UpdateStoreInput`)

| 필드 | 규칙 | 오류 키 |
|---|---|---|
| 매장 이름 `name` | 필수, 1~30자 | `VAL.storeName.required` `VAL.storeName.max` |
| 업종 `businessType` | 카페·디저트·베이커리·음식점·기타 중 하나 | `VAL.businessType.required` |
| 기본 시작 시재 `defaultStartingCash` | 0 이상 정수, ≤ 9,999,999,999, 기본 0 | `VAL.defaultStartingCash.min` `VAL.sale.amount.max` |

- 변경이 없으면 "저장" 비활성(`isDirty`). 성공 시 `TOAST.store.updated`.
- 기본 시작 시재는 이후 [마감 화면](CLOSING.md)의 시작 시재 기본값이에요. 이미 마감한 날은 바뀌지 않아요. 도움말 `caption`: "마감할 때 시작 시재에 미리 채워져요".

### 지출 카테고리 (`ExpenseCategoryInput`)

| 동작 | 규칙 | 오류 키·문구 |
|---|---|---|
| 추가 | 이름 1~20자, 보관 안 된 카테고리와 중복 불가. 성공 `TOAST.category.created` | `VAL.categoryName.required` `VAL.categoryName.max` / `ERR.CONFLICT_CATEGORY_NAME` |
| 이름 변경 | 행 `Pencil` → 인라인 `TextField`, Enter 저장 · Esc 취소. 시드 카테고리도 변경 가능. 성공 `TOAST.category.updated` | 같음 |
| 순서 | `ChevronUp`/`ChevronDown` 버튼 (`sortOrder` 변경). 첫 행의 위, 마지막 행의 아래는 비활성. 드래그는 쓰지 않아요 (키보드 접근성) | - |
| 삭제(보관) | `CONFIRM.deleteCategory` → 성공 `TOAST.category.deleted`. 마지막 하나는 삭제 버튼이 비활성 + 서버 `CONFLICT`면 | `ERR.CONFLICT_LAST_CATEGORY` |

과거 지출은 보관된 카테고리 이름을 유지해요 (FR-EXP-04). 복구는 M1 범위 밖.

### 계정

| 동작 | 규칙 |
|---|---|
| 로그아웃 | `BTN.logout` → 확인 없이 즉시 → 캐시 초기화 → `/login` (FR-AUTH-03) |

### 키보드·포커스

Tab 순서: 매장 이름 → 업종(화살표로 이동) → 기본 시작 시재 → 저장 → 카테고리 행(위·아래·수정·삭제 버튼 순) → 새 카테고리 입력 → 추가 → 로그아웃. 인라인 수정 시작 시 입력창으로 포커스, 종료 시 `Pencil` 버튼으로 복귀. 삭제 확인 후 포커스는 같은 위치의 다음 행(없으면 추가 입력창).

## 6. 문구

| 위치 | 문구 |
|---|---|
| 제목 | {매장 이름} (페이지 `h1`), 카드 제목 "매장 정보" · "지출 카테고리" · "계정" |
| 라벨 | 매장 이름 · 업종 · 기본 시작 시재 · 새 카테고리 이름 |
| 업종 | 카페 · 디저트 · 베이커리 · 음식점 · 기타 |
| 도움말 | 마감할 때 시작 시재에 미리 채워져요 |
| 카테고리 | "기본" 배지 · `aria-label` "{이름} 위로 이동" / "아래로 이동" / "이름 수정" / "삭제" |
| 버튼 | 저장 · 추가 · 삭제 · 취소 · 로그아웃(`BTN.logout`) |
| 오류·토스트·확인 | `VAL.*` · `ERR.*` · `TOAST.store.updated` `TOAST.category.*` · `CONFIRM.deleteCategory` |

## 7. 접근성 체크

- [ ] `h1` 매장 이름, 카드 제목 `h2`. 각 폼 필드 `label` 연결, 오류 `aria-invalid` + `aria-describedby`.
- [ ] 업종 `radiogroup`(좌우 화살표), 아이콘 버튼은 모두 `aria-label`로 대상 이름 포함.
- [ ] 저장·추가·순서 변경 결과는 토스트(`role="status"`) + 순서 변경 후 `aria-live="polite"` "재료비를 2번째로 옮겼어요".
- [ ] 삭제 확인 `role="alertdialog"`, 기본 포커스 "취소". 마지막 카테고리 삭제 버튼 `aria-disabled` + 이유 연결.
- [ ] `focus-visible`, 터치 영역 ≥ 44px(아이콘 버튼), 로그아웃은 `danger`가 아닌 `secondary`.

## 8. 관련 FR

FR-SET-01 ~ 04 · FR-CAT-01 ~ 03 · FR-AUTH-03 · FR-EXP-04
