# 테스트 결정

Vitest 3 + jsdom + React Testing Library. 전체 전략은 [ARCHITECTURE 10절](../architecture/ARCHITECTURE.md#10-테스트-전략)이에요. 커밋 전에는 `pnpm check`가 관련 테스트만, `pnpm verify`가 전부 돌려요.

## 1. 무엇을 꼭 테스트하나

돈과 날짜가 틀리면 사용자가 바로 손해를 봐요. 아래는 **반드시** 단위 테스트를 둬요.

| 대상                                   | 케이스                                                                                  |
| -------------------------------------- | --------------------------------------------------------------------------------------- |
| `shared/lib/date`                      | `2026-12-17T15:30:00Z` → `"2026-12-18"` (KST 새벽), 월말·연말 `addDays`, `startOfMonth` |
| `parseWon` / `formatWon`               | 쉼표, 소수점·음수·빈 문자열 → `null`, 9,999,999,999 경계, 10자리 초과                   |
| `shared/lib/quantity`                  | `addQuantity(0.1, 0.2) === 0.3`, 2자리 초과 거절, 0 미만 방지                           |
| 마감 계산 (`cashExpected`, `cashDiff`) | 부족·남음·딱 맞음, 음수 차액 부호 (`formatSignedWon`)                                   |
| `getSalesComparison`                   | `CMP.*` 6가지 + 경계 (오늘 0 / 어제 0)                                                  |
| contracts 스키마                       | 경계값과 해요체 오류 메시지 (`safeParse`)                                               |
| `cn` 토큰 목록                         | `FONT_SIZE_TOKENS` ↔ `globals.css` 일치 (이미 있음). 새 토큰 시 케이스 추가             |

## 2. 훅·화면 컴포넌트는 MSW로

- 네트워크가 있는 테스트는 `shared/mocks/server.ts`(`setupServer`)와 **브라우저와 같은 핸들러**를 써요. 생명주기는 `vitest.setup.ts`에서 한 번 (`listen` / `resetHandlers` / `close`), `onUnhandledRequest: "error"`.
- 테스트마다 **새 `QueryClient`**(`retry: false`)와 래퍼를 써요. 핸들러의 `delay`는 테스트에서 0으로 줄여요.
- mutation 테스트는 **무효화까지** 확인해요: 매출 저장 후 `dashboard`·`closings` 쿼리가 다시 요청되는지.
- 도메인 오류는 `server.use(http.post(…, () => HttpResponse.json({ error: { code: "DAY_CLOSED", … } }, { status: 409 })))`로 만들어서 UI 반응(알림·저장 비활성)을 검사해요.
- 데이터는 `shared/mocks/builders.ts`의 빌더로 만들어요 (`buildSale({ card: 120000 })`). 테스트마다 객체를 손으로 늘어놓지 않아요.
- 시각이 필요한 테스트는 `vi.useFakeTimers()` + `vi.setSystemTime("2026-12-17T14:59:59Z")` 후 자정 전환(`useBusinessDate`)을 검사해요.

## 3. 하지 않는 것

- **스냅샷 테스트 금지.** 보이는 텍스트·role·동작을 검사해요.
- 구현 디테일(내부 state, 호출 횟수, CSS 클래스)과 라이브러리 내부 동작(Query 캐시, RHF)은 테스트하지 않아요. 예외: 접근성·토큰을 직접 보장하는 클래스(`Amount`의 `num`).
- `setTimeout`으로 기다리지 않아요 (`findBy*` / `waitFor`).

## 4. 쓰는 방법

- 쿼리 우선순위: `getByRole`(+name) → `getByLabelText` → `getByText` → `getByTestId`(이유 주석). 없음은 `queryBy*`, 비동기는 `findBy*`.
- 테스트 이름은 한국어 해요체 ("금액을 482,000원 형식으로 보여줘요"), `it` 하나에 행동 하나예요. 대상 파일 옆에 `*.test.ts(x)`로 둬요.
- `@testing-library/user-event`는 아직 없어요. 폼·키보드 첫 테스트에서 추가(Node 20.10 호환 확인)하고, 그 전엔 `fireEvent`예요.
- 테스트에도 린트가 적용돼요 (`any`·`!` 금지).
