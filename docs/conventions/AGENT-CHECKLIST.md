# 에이전트가 자주 하는 실수

에이전트(와 처음 오는 사람)가 차곡에서 반복해서 틀리는 패턴이에요. 코드를 쓰기 전에 훑고, PR 전에 아래 체크리스트를 확인해요.

## ❌ → ✅

| ❌ 하지 마요                                                      | ✅ 대신                                                                                                       |
| ----------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------- |
| `<button className="bg-primary …">`, 새 `Card`·`Modal` 만들기     | `shared/ui`의 `Button` `Card` `EmptyState` `LoadingState` (없으면 shadcn으로 추가, [LIBRARIES](LIBRARIES.md)) |
| 이유 없이 의존성 추가 (date-fns, lodash, 상태 라이브러리)         | 있는 도구로 해결. 추가하려면 PR에서 이유 + Node 26 `engines` 확인                                             |
| `useEffect`로 `fetch` 후 `setState`                               | `useSuspenseQuery(xxxQueries.list(...))` + `AsyncBoundary`                                                    |
| `useEffect`로 합계·재고 부족 여부 계산                            | 렌더 중 계산 또는 `select`/`useMemo`                                                                          |
| 서버 데이터(매출 목록, 마감 상태)를 Zustand에 복사                | Query 캐시만 사용. Zustand는 시트 열림·필터 같은 UI 상태                                                      |
| `"카드"`, `"저장했어요"`, `"kg"`를 JSX에 직접 쓰기                | `PAYMENT_METHOD_LABELS`, `shared/config/copy.ts`의 `TOAST.*`, 단위 상수                                       |
| `className="w-[37px] bg-[#0B7D56]"`                               | 토큰 클래스 (`bg-primary`, `p-5`, `rounded-card`). 필요하면 토큰을 먼저 추가                                  |
| `as unknown as Sale`, `// @ts-expect-error`로 타입 회피           | 응답은 `shared/api`에서 contracts 스키마로 `parse`. 타입이 안 맞으면 계약이 틀린 거예요                       |
| 두 번째 사용처가 없는데 제네릭 폼·팩토리 훅 만들기                | 구체적으로 쓰고, 두 번째 사용처가 생기면 공유 위치로 ([STRUCTURE](STRUCTURE.md))                              |
| `DECISIONS.md`·`API-SPEC.md`를 구현하다 말고 고치기               | 계약·결정이 막히면 구현을 멈추고 질문해요. 바꾸려면 문서를 먼저, 별도 PR로                                    |
| api 응답만 바꾸고 목업 서버는 그대로 두기                         | 목업(`shared/mocks`)도 같이 고치고 `pnpm test:parity`로 확인 ([BACKEND](BACKEND.md))                          |
| 데이터가 있을 때 화면만 만들기                                    | **로딩 · 빈 · 에러 · 마감(읽기 전용)** 4상태 모두 ([DOMAIN 5](DOMAIN.md#5-마감한-날은-두-겹으로-막아요))      |
| `new Date().toISOString().slice(0, 10)`, `new Date()`로 날짜 산술 | `todayKst()`, `addDays()` ([DOMAIN 1](DOMAIN.md#1-영업일은-kst-문자열이에요))                                 |
| `Number("12,000")`, `price * 1.1`, `toFixed(0)`로 금액 처리       | `parseWon`, 정수 원, 합계는 서버 값 ([DOMAIN 3](DOMAIN.md#3-금액은-정수-원이에요))                            |
| 재고 수량을 `a + b`로 더하기                                      | `addQuantity` (centi 정수 산술)                                                                               |
| `toMatchSnapshot()`                                               | 보이는 텍스트·role·동작을 검사 ([TESTING](TESTING.md))                                                        |
| 300줄 컴포넌트에 쿼리·폼·표시를 전부                              | 순수 계산 `lib/` → 로직 `model/` 훅 → 하위 컴포넌트                                                           |
| `queryKey: ["sales", from, to]`를 컴포넌트에 직접 쓰기            | `saleKeys.list({ from, to })` (`domains/sales/api`)                                                           |
| 허용 표에 없는 다른 도메인을 import해서 폼 재사용                 | `shared`로 옮기거나 `dashboard`·`app-shell`에서 조립 (AGENTS.md 도메인 표)                                    |
| 에러를 `console.error`만 하고 삼키기                              | `ApiError.code`로 분기해 `ERR.*` 문구 표시, 모르는 코드는 `ERR.INTERNAL`                                      |
| 이모지·일러스트 아이콘                                            | Lucide 선 아이콘만                                                                                            |

## PR 셀프 체크 (PR 설명에 붙여요)

```md
## 셀프 체크

- [ ] `pnpm verify` 통과 (format · typecheck · lint · test)
- [ ] 새 파일은 [STRUCTURE](docs/conventions/STRUCTURE.md)에 맞는 도메인·세그먼트에 있어요
- [ ] 날짜는 `todayKst`/`addDays`만 써요 (UTC `toISOString` 없음)
- [ ] 금액은 정수 원이고 합계를 화면에서 다시 더하지 않아요 (폼 미리보기 제외)
- [ ] 라벨·문구는 contracts 상수와 `copy.ts`에서 가져와요 (하드코딩 없음)
- [ ] 로딩 · 빈 · 에러 · 마감 상태를 모두 만들었어요
- [ ] 저장 중복 제출이 막히고, 실패하면 시트 유지·값 보존이에요 (입력 폼일 때)
- [ ] 서버 데이터는 Query에, Zustand에는 UI 상태만 있어요
- [ ] 임의 hex·임의값 Tailwind 없음, 새 토큰이면 `cn.ts`·`cn.test.ts` 확인
- [ ] 새 의존성 없음 (있으면 이유와 Node 26 확인을 적었어요)
- [ ] 키보드로 조작되고 `focus-visible`이 보이며 터치 영역 ≥ 44px이에요
- [ ] 변경된 도메인 규칙(날짜·금액·수량·마감)에 단위 테스트가 있어요
- [ ] UI 변경이면 모바일(390px)·데스크탑(1280px) 스크린샷과 4상태 화면을 붙였어요
- [ ] `DECISIONS.md`·계약 문서(API-SPEC·contracts)를 의도 없이 건드리지 않았어요
- [ ] api 응답을 바꿨다면 목업 서버도 맞추고 `pnpm test:parity`를 돌렸어요
```
