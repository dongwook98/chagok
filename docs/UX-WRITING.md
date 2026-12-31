# 차곡 문구 가이드 (UX Writing)

> 기준: [DECISIONS.md](design/DECISIONS.md) "문구 톤" · 오류 코드: [API-SPEC](api/API-SPEC.md#오류-envelope) · 화면별 사용처: [screens/README.md](screens/README.md)
> 화면 설계서는 문구를 여기 **키**(`ERR.*`, `VAL.*`, `EMPTY.*`, `TOAST.*`, `CONFIRM.*`, `LABEL.*`, `BTN.*`, `CMP.*`)로 참조해요. 문구를 바꿀 때는 이 문서만 고쳐요.
> 구현 시 이 문서의 키를 `shared/config/copy.ts` 한 곳에 상수로 옮겨요 (화면 코드에 문구를 흩뿌리지 않아요).

## 1. 톤 규칙

| 규칙                   | 설명                                                                                   |
| ---------------------- | -------------------------------------------------------------------------------------- |
| 담백한 해요체          | 짧고 정중하게. "~해요", "~했어요", "~예요"                                             |
| 결과를 먼저            | 무엇이 됐는지를 말해요. "매출을 저장했어요"                                            |
| 오류는 원인 + 해결     | "마감된 날은 수정할 수 없어요. 마감을 다시 열어주세요"                                 |
| 사용자를 탓하지 않아요 | "잘못 입력했어요" 대신 "금액은 0보다 커야 해요"                                        |
| 마침표                 | 문장형 안내·오류·토스트는 마침표를 쓰지 않아요. 버튼·라벨·제목도 마찬가지예요          |
| 느낌표·이모지          | 쓰지 않아요. 아이콘은 Lucide 선 아이콘만                                               |
| 전문 용어              | 회계 용어는 풀어 써요. "시재" 대신 화면에서는 "현금"을 먼저 쓰고, 제목에만 "현금 시재" |

| 금지                                     | 이유                  | 대신                                               |
| ---------------------------------------- | --------------------- | -------------------------------------------------- |
| "저장하십시오", "입력해 주시기 바랍니다" | 딱딱한 시스템 문구    | "저장해 주세요" / 버튼은 "저장"                    |
| "저장했어용~", "짠! 완료했어요"          | 과한 친근함           | "저장했어요"                                       |
| "저장에 실패하였습니다!!"                | 과한 느낌표, 합쇼체   | "저장하지 못했어요. 다시 시도해 주세요"            |
| "오류가 발생했습니다 (500)"              | 코드·시스템 말투 노출 | `ERR.INTERNAL`                                     |
| "잘못된 입력입니다"                      | 원인이 없어요         | 필드별 `VAL.*`                                     |
| 이모지 (축하·체크·돈 모양 등)            | 브랜드 규칙 위반      | Lucide 아이콘                                      |
| "고객님", "사용자님"                     | 거리감                | 주어를 생략하거나 "사장님" (가입·안내에만, 드물게) |

## 2. 숫자·금액·날짜 표기

| 대상      | 규칙                                                                                                | 예시                                       |
| --------- | --------------------------------------------------------------------------------------------------- | ------------------------------------------ |
| 금액      | 천 단위 쉼표 + `원`, 붙여 씀. `formatWon`                                                           | `482,000원`                                |
| 음수·증감 | `-12,000원`, `+52,000원`. `formatSignedWon`                                                         | `-2,000원`                                 |
| 0원       | 그대로 표기                                                                                         | `0원`                                      |
| 차트 축   | 1만 이상은 `만` 단위로 줄여요 (툴팁은 전체 금액)                                                    | `48만`                                     |
| 수량      | 숫자 + 단위, 붙여 씀. 소수는 필요한 자리까지만 (끝의 0 제거)                                        | `1.5kg` `2개` `10L` (`1.50kg` ✕)           |
| 단위 라벨 | `ea` → 개, `kg` → kg, `L` → L                                                                       |                                            |
| 날짜      | `M월 D일 (요일)`. 올해가 아니면 연도를 앞에                                                         | `12월 18일 (금)` / `2025년 12월 18일 (금)` |
| 기간      | `M월 D일 ~ M월 D일`                                                                                 | `12월 1일 ~ 12월 18일`                     |
| 월        | `M월`                                                                                               | `12월`                                     |
| 오늘·어제 | 가까운 날은 이름으로                                                                                | `오늘`, `어제`                             |
| 시각      | 12시간제, 한국어                                                                                    | `오후 2:12`                                |
| 상대 시간 | 1분 미만 `방금 전`, 1시간 미만 `N분 전`, 오늘 `오후 2:12`, 어제 `어제 오후 2:12`, 그 외 `12월 17일` |                                            |
| 비율      | 정수 %                                                                                              | `38%`                                      |
| 개수      | 숫자 + 단위                                                                                         | `3개`, `5건`                               |

모든 금액·수량은 `tabular-nums` (`Amount`, `.num`). 영업일·날짜 기준은 KST예요.

## 3. 버튼 문구

| 규칙                                                     | 예시                                       |
| -------------------------------------------------------- | ------------------------------------------ |
| 동사(또는 동작 명사)로 끝내요. 무엇을 하는지 바로 보여요 | "저장", "삭제", "추가", "마감하기"         |
| 2~6자 안팎. 조사·존댓말 없이                             | "다시 시도" (○) / "다시 시도해 주세요" (✕) |
| 화면의 primary 버튼 하나만 강조                          |                                            |
| 취소는 항상 "취소"                                       | 닫기 아이콘 버튼은 `aria-label="닫기"`     |
| 되돌리기 어려운 동작은 `danger` + 구체적인 동사          | "삭제"                                     |

| 키                                      | 문구                                           |
| --------------------------------------- | ---------------------------------------------- |
| `BTN.save`                              | 저장                                           |
| `BTN.cancel`                            | 취소                                           |
| `BTN.delete`                            | 삭제                                           |
| `BTN.add`                               | 추가                                           |
| `BTN.retry`                             | 다시 시도                                      |
| `BTN.close`                             | 닫기                                           |
| `BTN.quickEntry`                        | ＋ 입력 (모바일 탭 라벨 "입력")                |
| `BTN.addSale`                           | 매출 입력                                      |
| `BTN.addExpense`                        | 지출 입력                                      |
| `BTN.adjustStock`                       | 재고 조정                                      |
| `BTN.addItem`                           | 품목 추가                                      |
| `BTN.addFixedCost`                      | 고정비 추가                                    |
| `BTN.closeDay`                          | 마감하기                                       |
| `BTN.closeDayAgain`                     | 다시 마감하기                                  |
| `BTN.reopen`                            | 마감 다시 열기                                 |
| `BTN.reopenConfirm`                     | 다시 열기                                      |
| `BTN.login`                             | 로그인                                         |
| `BTN.signup`                            | 가입하기                                       |
| `BTN.logout`                            | 로그아웃                                       |
| `BTN.viewAll`                           | 모두 보기                                      |
| `BTN.goClosing`                         | 마감하러 가기                                  |
| `BTN.showPassword` / `BTN.hidePassword` | 비밀번호 보기 / 비밀번호 숨기기 (`aria-label`) |

## 4. 오류 문구

API `message`는 서버가 해요체로 내려줘요. UI는 아래 표의 문구를 기본으로 쓰고, 서버 `message`가 있으면 그것을 우선해요 (필드 오류는 `details[].path`에 맞춰 필드 아래에 표시).
표시 위치: 필드 오류 = 필드 아래 `text-danger` `caption`, 폼 전체·조회 오류 = 인라인 알림(`danger-tint`) 또는 에러 상태, 동작 실패(삭제·조정 등) = 오류 토스트(`role="alert"`).

| 키                            | 코드 (HTTP)                       | 문구                                                               | 표시·동작                                                                     |
| ----------------------------- | --------------------------------- | ------------------------------------------------------------------ | ----------------------------------------------------------------------------- |
| `ERR.VALIDATION_ERROR`        | `VALIDATION_ERROR` (400)          | 입력한 내용을 다시 확인해 주세요                                   | 필드별 `VAL.*` 우선. 필드로 매핑 안 되면 폼 상단 알림                         |
| `ERR.UNAUTHORIZED`            | `UNAUTHORIZED` (401)              | 로그인이 필요해요                                                  | `(app)` 조회 시 `/login`으로 이동                                             |
| `ERR.LOGIN_FAILED`            | `UNAUTHORIZED` (로그인 요청)      | 이메일 또는 비밀번호를 확인해 주세요                               | 로그인 폼 상단 알림                                                           |
| `ERR.FORBIDDEN`               | `FORBIDDEN` (403)                 | 이 작업을 할 수 없어요                                             | 오류 토스트                                                                   |
| `ERR.DEMO_READ_ONLY`          | `DEMO_READ_ONLY` (403)            | 둘러보기에서는 저장할 수 없어요. 가입하면 내 매장으로 쓸 수 있어요 | 서버 message를 그대로. 폼 상단 알림·오류 토스트 (둘러보기 배너가 같이 보여요) |
| `ERR.NOT_FOUND`               | `NOT_FOUND` (404)                 | 찾을 수 없어요. 이미 삭제됐을 수 있어요                            | 오류 토스트 + 목록 새로고침                                                   |
| `ERR.CONFLICT`                | `CONFLICT` (409)                  | 이미 처리된 요청이에요. 새로고침한 뒤 다시 해 주세요               | 아래 세부 문구가 없을 때의 기본값                                             |
| `ERR.CONFLICT_EMAIL`          | `CONFLICT` (가입)                 | 이미 가입된 이메일이에요                                           | 이메일 필드 오류                                                              |
| `ERR.CONFLICT_CATEGORY_NAME`  | `CONFLICT` (카테고리 이름)        | 이미 있는 카테고리예요                                             | 이름 필드 오류                                                                |
| `ERR.CONFLICT_LAST_CATEGORY`  | `CONFLICT` (마지막 카테고리 보관) | 카테고리는 하나 이상 있어야 해요                                   | 오류 토스트                                                                   |
| `ERR.CONFLICT_ALREADY_CLOSED` | `CONFLICT` (재마감)               | 이미 마감한 날이에요                                               | 오류 토스트 + `closings` 새로고침                                             |
| `ERR.CONFLICT_NOT_CLOSED`     | `CONFLICT` (재오픈)               | 마감하지 않은 날이에요                                             | 오류 토스트 + `closings` 새로고침                                             |
| `ERR.DAY_CLOSED`              | `DAY_CLOSED` (409)                | 마감된 날은 수정할 수 없어요. 마감을 다시 열어주세요               | 폼 안 알림(`warning-tint`) + "마감 화면으로" 링크. 저장·삭제 버튼 비활성      |
| `ERR.INSUFFICIENT_STOCK`      | `INSUFFICIENT_STOCK` (409)        | 재고가 부족해서 줄일 수 없어요                                     | 낙관적 갱신 롤백 + 오류 토스트                                                |
| `ERR.TOO_MANY_REQUESTS`       | `TOO_MANY_REQUESTS` (429)         | 시도가 너무 많아요. 잠시 후 다시 시도해 주세요                     | 로그인·가입 폼 상단 알림                                                      |
| `ERR.INTERNAL`                | `INTERNAL` (500)                  | 문제가 생겼어요. 잠시 후 다시 시도해 주세요                        | 조회: 에러 상태 + "다시 시도" / 동작: 오류 토스트                             |
| `ERR.NETWORK`                 | (응답 없음, fetch 실패)           | 연결이 불안정해요. 인터넷 연결을 확인하고 다시 시도해 주세요       | `INTERNAL`과 같은 방식                                                        |
| `ERR.LOAD`                    | (조회 실패 공통 제목)             | 불러오지 못했어요                                                  | 에러 상태 제목. 화면별 제목은 각 설계서 참고                                  |

## 5. 필드 검증 문구

검증 규칙은 contracts·[DATA-MODEL](architecture/DATA-MODEL.md)과 같아요. 폼은 `zodResolver`로 contracts 스키마를 쓰고, 문구는 스키마의 `message`에 이 표를 넣어요. 오류는 제출 시도 후와 필드 blur 후에 보여줘요.

| 키                              | 필드                  | 규칙                     | 문구                                                                  |
| ------------------------------- | --------------------- | ------------------------ | --------------------------------------------------------------------- |
| `VAL.email.required`            | 이메일                | 필수                     | 이메일을 입력해 주세요                                                |
| `VAL.email.format`              | 이메일                | 이메일 형식              | 이메일 형식을 확인해 주세요                                           |
| `VAL.password.required`         | 비밀번호              | 필수                     | 비밀번호를 입력해 주세요                                              |
| `VAL.password.min`              | 비밀번호 (가입)       | 8자 이상                 | 비밀번호는 8자 이상으로 입력해 주세요                                 |
| `VAL.storeName.required`        | 매장 이름             | 필수                     | 매장 이름을 입력해 주세요                                             |
| `VAL.storeName.max`             | 매장 이름             | 1~30자                   | 매장 이름은 30자까지 쓸 수 있어요                                     |
| `VAL.businessType.required`     | 업종                  | 5개 중 선택              | 업종을 선택해 주세요                                                  |
| `VAL.taxType.required`          | 과세 유형             | 4개 중 선택              | 과세 유형을 선택해 주세요                                             |
| `VAL.date.required`             | 날짜                  | 필수                     | 날짜를 선택해 주세요                                                  |
| `VAL.date.future`               | 날짜                  | 오늘 이후 불가 (UI 규칙) | 오늘 이후 날짜는 선택할 수 없어요                                     |
| `VAL.range.order`               | 기간                  | from ≤ to                | 시작일이 종료일보다 늦어요                                            |
| `VAL.range.max`                 | 기간                  | 최대 92일                | 기간은 92일까지 볼 수 있어요                                          |
| `VAL.sale.amount.min`           | 매출 금액 (각)        | 0 이상 정수              | 금액은 0원 이상이어야 해요                                            |
| `VAL.sale.amount.max`           | 모든 금액             | ≤ 9,999,999,999          | 9,999,999,999원까지 입력할 수 있어요                                  |
| `VAL.sale.anyPositive`          | 매출 네 금액          | 하나 이상 > 0            | 금액을 하나 이상 입력해 주세요                                        |
| `VAL.expense.amount.positive`   | 지출 금액             | > 0                      | 금액은 0보다 커야 해요                                                |
| `VAL.expense.category.required` | 지출 카테고리         | 필수                     | 카테고리를 선택해 주세요                                              |
| `VAL.memo.max`                  | 메모                  | ≤ 200자                  | 메모는 200자까지 쓸 수 있어요                                         |
| `VAL.categoryName.required`     | 카테고리 이름         | 필수                     | 이름을 입력해 주세요                                                  |
| `VAL.categoryName.max`          | 카테고리 이름         | 1~20자                   | 이름은 20자까지 쓸 수 있어요                                          |
| `VAL.fixedCostName.required`    | 고정비 이름           | 필수                     | 이름을 입력해 주세요                                                  |
| `VAL.fixedCostName.max`         | 고정비 이름           | 1~20자                   | 이름은 20자까지 쓸 수 있어요                                          |
| `VAL.itemName.required`         | 품목 이름             | 필수                     | 품목 이름을 입력해 주세요                                             |
| `VAL.itemName.max`              | 품목 이름             | 1~30자                   | 품목 이름은 30자까지 쓸 수 있어요                                     |
| `VAL.unit.required`             | 단위                  | 개·kg·L 중 선택          | 단위를 선택해 주세요                                                  |
| `VAL.quantity.min`              | 현재 수량             | ≥ 0                      | 수량은 0 이상이어야 해요                                              |
| `VAL.minQuantity.min`           | 최소 수량             | ≥ 0                      | 최소 수량은 0 이상이어야 해요                                         |
| `VAL.quantity.decimals`         | 수량·최소 수량·조정량 | 소수 둘째 자리까지       | 소수 둘째 자리까지 입력할 수 있어요                                   |
| `VAL.quantity.max`              | 수량·최소 수량·조정량 | ≤ 99,999,999.99          | 수량이 너무 커요                                                      |
| `VAL.update.empty`              | 수정 요청 (API)       | 바꿀 필드 하나 이상      | 수정할 내용을 입력해 주세요                                           |
| `VAL.delta.required`            | 조정량                | ≠ 0                      | 조정할 수량을 입력해 주세요                                           |
| `VAL.delta.insufficient`        | 조정 미리보기         | 결과 ≥ 0                 | 재고가 부족해서 줄일 수 없어요 (`ERR.INSUFFICIENT_STOCK`와 같은 문구) |
| `VAL.startingCash.min`          | 시작 시재             | 0 이상 정수              | 시작 시재는 0원 이상이어야 해요                                       |
| `VAL.cashCounted.required`      | 실제 현금             | 필수                     | 실제 현금을 입력해 주세요                                             |
| `VAL.cashCounted.min`           | 실제 현금             | 0 이상 정수              | 실제 현금은 0원 이상이어야 해요                                       |
| `VAL.defaultStartingCash.min`   | 기본 시작 시재        | 0 이상 정수              | 기본 시작 시재는 0원 이상이어야 해요                                  |

## 6. 상태 라벨·비교 문구

| 키                         | 문구                      | 쓰임                                   |
| -------------------------- | ------------------------- | -------------------------------------- |
| `LABEL.closing.open`       | 마감 전                   | 마감 상태 (기록 없음)                  |
| `LABEL.closing.closed`     | 마감했어요                | 마감 완료 배지 (읽기 전용 표시)        |
| `LABEL.closing.reopened`   | 다시 열었어요             | 재오픈 상태                            |
| `LABEL.lowStock`           | 재고 부족                 | 배지                                   |
| `LABEL.lowStock.remaining` | {quantity}{unit} 남았어요 | 예) "2L 남았어요", "2개 남았어요"      |
| `LABEL.lowStock.min`       | 최소 {minQuantity}{unit}  | 보조 텍스트                            |
| `LABEL.insights`           | 오늘의 한 줄              | 대시보드 인사이트 카드 제목            |
| `LABEL.today`              | 오늘                      |                                        |
| `LABEL.loading`            | 불러오고 있어요           | `LoadingState` 기본                    |
| `LABEL.saving`             | 저장하고 있어요           | 버튼 `loading` 중 보조 라벨(`sr-only`) |

대시보드 어제 비교 (`CMP.*`). 어제 매출 = 오늘 매출 − `compareYesterday.salesDiff`.

| 키                | 조건               | 문구                                              |
| ----------------- | ------------------ | ------------------------------------------------- |
| `CMP.more`        | 어제 > 0, diff > 0 | 어제보다 {diff}원 더 벌었어요                     |
| `CMP.less`        | 어제 > 0, diff < 0 | 어제보다 {abs(diff)}원 적게 벌었어요              |
| `CMP.equal`       | 어제 > 0, diff = 0 | 어제와 똑같이 벌었어요                            |
| `CMP.noYesterday` | 어제 = 0, 오늘 > 0 | 어제는 매출 기록이 없어요                         |
| `CMP.noToday`     | 오늘 = 0, 어제 > 0 | 아직 오늘 매출이 없어요. 어제는 {어제}원 벌었어요 |
| `CMP.none`        | 오늘 = 0, 어제 = 0 | 아직 오늘 매출이 없어요                           |

금액은 `482,000원` 형식 (예: "어제보다 52,000원 더 벌었어요").

## 7. 빈 상태 문구

`EmptyState`의 `title` / `description` / `action`. 필터 결과가 없는 경우(`.filtered`)는 액션 없이 필터를 바꾸라고 안내해요.

| 키                           | title                                                                      | description                              | action                                    |
| ---------------------------- | -------------------------------------------------------------------------- | ---------------------------------------- | ----------------------------------------- |
| `EMPTY.dashboard`            | 아직 기록이 없어요                                                         | 오늘 첫 매출을 입력해 보세요             | 매출 입력                                 |
| `EMPTY.dashboard.trend`      | 아직 매출 기록이 없어요                                                    | 매출을 입력하면 추이가 그려져요          | 매출 입력                                 |
| `EMPTY.dashboard.categories` | 이번 달 지출이 없어요                                                      | 지출을 입력하면 카테고리별로 보여드려요  | 지출 입력                                 |
| `EMPTY.dashboard.lowStock`   | 재고가 모두 충분해요                                                       | 최소 수량보다 적어지면 여기에 알려드려요 | -                                         |
| `EMPTY.dashboard.activity`   | 아직 운영 기록이 없어요                                                    | 입력하거나 마감하면 여기에 쌓여요        | -                                         |
| `EMPTY.sales`                | 아직 매출 기록이 없어요                                                    | 오늘 첫 매출을 입력해 보세요             | 매출 입력                                 |
| `EMPTY.sales.filtered`       | 이 기간에는 매출이 없어요                                                  | 기간을 바꿔 보세요                       | -                                         |
| `EMPTY.expenses`             | 아직 지출 기록이 없어요                                                    | 오늘 쓴 비용을 기록해 보세요             | 지출 입력                                 |
| `EMPTY.expenses.filtered`    | 조건에 맞는 지출이 없어요                                                  | 기간이나 카테고리를 바꿔 보세요          | -                                         |
| `EMPTY.inventory`            | 아직 등록한 품목이 없어요                                                  | 자주 확인하는 재료부터 등록해 보세요     | 품목 추가                                 |
| `EMPTY.inventory.lowStock`   | 재고 부족 품목이 없어요                                                    | 모든 품목이 최소 수량 이상이에요         | -                                         |
| `EMPTY.stockPicker`          | 등록한 품목이 없어요                                                       | 먼저 재고 화면에서 품목을 추가해 주세요  | 품목 추가 (재고 화면으로)                 |
| `EMPTY.fixedCosts`           | 등록한 고정비가 없어요                                                     | -                                        | - (카드 아래 "고정비 추가" 버튼이 있어요) |
| `EMPTY.closing.noRecords`    | 오늘 입력한 기록이 없어요 (지난 날짜는 "{M월 D일}에 입력한 기록이 없어요") | 기록이 없어도 마감할 수 있어요           | - (인라인 안내, 마감 버튼 유지)           |

## 8. 토스트 문구

`Toast`: 4초, 성공 `role="status"`, 오류 `role="alert"`. 오류 토스트는 `ERR.*`를 그대로 써요.

| 키                        | 문구                                               |
| ------------------------- | -------------------------------------------------- |
| `TOAST.sale.created`      | 매출을 저장했어요                                  |
| `TOAST.sale.updated`      | 매출을 수정했어요                                  |
| `TOAST.sale.deleted`      | 매출을 삭제했어요                                  |
| `TOAST.expense.created`   | 지출을 저장했어요                                  |
| `TOAST.expense.updated`   | 지출을 수정했어요                                  |
| `TOAST.expense.deleted`   | 지출을 삭제했어요                                  |
| `TOAST.stock.increased`   | {name} 수량을 {delta}{unit} 늘렸어요               |
| `TOAST.stock.decreased`   | {name} 수량을 {delta}{unit} 줄였어요               |
| `TOAST.item.created`      | 품목을 추가했어요                                  |
| `TOAST.item.updated`      | 품목을 수정했어요                                  |
| `TOAST.item.deleted`      | 품목을 삭제했어요                                  |
| `TOAST.closing.closed`    | {date}을 마감했어요 (예: "12월 18일을 마감했어요") |
| `TOAST.closing.reopened`  | 마감을 다시 열었어요                               |
| `TOAST.category.created`  | 카테고리를 추가했어요                              |
| `TOAST.category.updated`  | 카테고리 이름을 바꿨어요                           |
| `TOAST.category.deleted`  | 카테고리를 삭제했어요                              |
| `TOAST.fixedCost.created` | 고정비를 추가했어요                                |
| `TOAST.fixedCost.updated` | 고정비를 수정했어요                                |
| `TOAST.fixedCost.deleted` | 고정비를 삭제했어요                                |
| `TOAST.store.updated`     | 매장 정보를 저장했어요                             |

재고 조정 토스트는 조사 문제를 피하려고 "{name} 수량을"로 써요. 예) "우유 수량을 3L 줄였어요".

## 9. 확인 다이얼로그

`role="alertdialog"`. 제목은 질문, 본문은 결과 설명, 버튼은 `BTN.cancel` + 구체적 동사(`danger`는 삭제에만). 기본 포커스는 "취소"예요.

| 키                        | 제목                          | 본문                                                                       | 확인 버튼                      |
| ------------------------- | ----------------------------- | -------------------------------------------------------------------------- | ------------------------------ |
| `CONFIRM.deleteSale`      | 이 매출을 삭제할까요?         | 삭제하면 되돌릴 수 없어요                                                  | 삭제 (`danger`)                |
| `CONFIRM.deleteExpense`   | 이 지출을 삭제할까요?         | 삭제하면 되돌릴 수 없어요                                                  | 삭제 (`danger`)                |
| `CONFIRM.deleteItem`      | {name} 품목을 삭제할까요?     | 목록에서 사라져요. 지난 기록은 그대로 남아요                               | 삭제 (`danger`)                |
| `CONFIRM.deleteCategory`  | {name} 카테고리를 삭제할까요? | 새 지출에는 쓸 수 없어요. 지난 지출에는 이름이 그대로 남아요               | 삭제 (`danger`)                |
| `CONFIRM.deleteFixedCost` | {name} 고정비를 삭제할까요?   | 목록에서 사라져요. 지출 기록에는 영향이 없어요                             | 삭제 (`danger`)                |
| `CONFIRM.reopen`          | 마감을 다시 열까요?           | 다시 열면 {date} 기록을 수정할 수 있어요. 수정한 뒤에는 다시 마감해 주세요 | 다시 열기 (`primary`)          |
| `CONFIRM.discardSheet`    | 입력한 내용을 닫을까요?       | 지금 닫으면 입력한 내용이 사라져요                                         | 닫기 / "계속 입력" (취소 자리) |

## 10. 기타 고정 문구

| 키                                                                            | 문구                                                                                             |
| ----------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------ |
| `TEXT.auth.login.title`                                                       | 로그인                                                                                           |
| `TEXT.auth.login.sub`                                                         | 이메일과 비밀번호를 입력해 주세요                                                                |
| `TEXT.auth.login.toSignup`                                                    | 처음이세요? 가입하기                                                                             |
| `TEXT.auth.login.demo`                                                        | 가입 없이 둘러보기 (`secondary` 버튼, 로그인 아래)                                               |
| `TEXT.auth.login.demoHint`                                                    | 예시 매장을 보기만 할 수 있어요                                                                  |
| `TEXT.auth.login.demoUnavailable`                                             | 지금은 둘러볼 수 없어요. 가입하고 시작해 주세요 (둘러보기가 꺼진 서버, 404)                      |
| `TEXT.auth.demoBanner.text`                                                   | 둘러보기 중이에요. 저장은 되지 않아요 (앱 위 안내 띠)                                            |
| `TEXT.auth.demoBanner.signup`                                                 | 가입하기 (로그아웃 뒤 가입 화면으로)                                                             |
| `TEXT.auth.signup.title`                                                      | 가입하기                                                                                         |
| `TEXT.auth.signup.sub`                                                        | 매장 정보만 알려주시면 바로 시작할 수 있어요                                                     |
| `TEXT.auth.signup.toLogin`                                                    | 이미 계정이 있어요. 로그인                                                                       |
| `TEXT.closing.noteHelp`                                                       | 차액이 있으면 이유를 남겨 두세요                                                                 |
| `TEXT.closing.diff.zero`                                                      | 현금이 딱 맞아요                                                                                 |
| `TEXT.closing.diff.minus`                                                     | {abs}원 부족해요                                                                                 |
| `TEXT.closing.diff.plus`                                                      | {abs}원 남아요                                                                                   |
| `TEXT.closing.closedAt`                                                       | {date} {time}에 마감했어요                                                                       |
| `TEXT.closing.cashNotice`                                                     | 현금 지출은 예상 현금에 반영하지 않아요                                                          |
| `TEXT.dayClosed.link`                                                         | 마감 화면으로                                                                                    |
| `TEXT.nav.home` / `sales` / `expenses` / `inventory` / `closing` / `settings` | 홈 / 매출 / 지출 / 재고 / 마감 / 설정 (사이드바는 "대시보드")                                    |
| `TEXT.settings.label.taxType`                                                 | 과세 유형 (매장 정보 카드, 칩: 모름·일반·간이·면세)                                              |
| `TEXT.settings.taxTypeHint`                                                   | 사업자등록증에서 확인할 수 있어요 (과세 유형 아래 도움말)                                        |
| `TEXT.settings.categoriesHint`                                                | 세금계산서나 카드 전표를 받는 지출은 부가세 공제 대상을 켜 주세요 (지출 카테고리 카드 제목 아래) |
| `TEXT.settings.category.vatDeductible`                                        | 부가세 공제 대상 (카테고리 행 둘째 줄, 스위치 옆)                                                |
| `TEXT.settings.category.vatDeductibleOf`                                      | {이름} 부가세 공제 대상 (스위치 `aria-label`). 저장 성공 토스트는 없어요                         |
| `TEXT.nav.records`                                                            | 기록 (모바일 탭, 매출·지출 전환)                                                                 |
