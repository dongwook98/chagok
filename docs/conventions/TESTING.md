# 테스트 컨벤션

도구: **Vitest 3** (+ jsdom) + **React Testing Library**. 전체 전략은 [ARCHITECTURE 10절](../architecture/ARCHITECTURE.md#10-테스트-전략)이에요.

| 명령                                    | 용도                                                    |
| --------------------------------------- | ------------------------------------------------------- |
| `pnpm test`                             | 전체 테스트 (`pnpm verify`에 포함)                      |
| `pnpm --filter @chagok/web exec vitest` | web 테스트를 watch로                                    |
| `pnpm check`                            | 커밋 전: 바뀐 파일과 관련된 테스트만 (`vitest related`) |

## 1. 파일 위치 · 이름

- 테스트는 **대상 파일 옆에** 둬요: `format.ts` ↔ `format.test.ts`, `Button.tsx` ↔ `Button.test.tsx`. 한 슬라이스의 컴포넌트 테스트를 모아 쓸 때는 `ui/ui.test.tsx`처럼 한 파일에 `describe`로 나눠도 돼요 (현재 `shared/ui`).
- 이름은 `*.test.ts` / `*.test.tsx`. web의 vitest 설정은 `src/**/*.test.{ts,tsx}`만 실행해요. contracts는 vitest 기본 설정이에요.
- 공통 설정은 `apps/web/vitest.setup.ts` (jest-dom 매처 등록, 테스트마다 `cleanup`).
- 테스트에서도 린트 규칙이 그대로 적용돼요 (`any`·`!` 금지, import 정렬).

## 2. 무엇을 테스트하나

| 대상                        | 방법                                                                                                               |
| --------------------------- | ------------------------------------------------------------------------------------------------------------------ |
| `packages/contracts` 스키마 | `safeParse`로 통과·실패 케이스, 경계값, 오류 메시지(해요체)                                                        |
| `shared/lib` 순수 함수      | 입출력 표 (금액 포맷, KST 날짜, 계산). 경계(0, 음수, 큰 수, 월말) 포함                                             |
| 컴포넌트                    | **사용자가 보고 하는 것**: 보이는 텍스트, 역할(role), 클릭·입력 후 결과, 접근성 속성(`aria-busy`, `role="status"`) |
| 로딩·빈·에러 상태           | 상태별 문구·역할이 나오는지, "다시 시도"가 refetch를 하는지                                                        |
| 쿼리·mutation 훅            | **MSW로 응답을 흉내내서** 데이터가 오고, mutation 뒤 올바른 쿼리가 무효화되는지                                    |
| 폼                          | 잘못된 입력에 오류 문구가 보이는지, 올바른 입력이 제출되는지                                                       |
| 디자인 토큰                 | `tokens.test.ts`가 CSS와 대비(AA)를 검사해요                                                                       |

## 3. 무엇을 하지 않나

- **스냅샷 테스트 금지** (`toMatchSnapshot`, `toMatchInlineSnapshot`). 의도를 알 수 없고 무심코 갱신돼요.
- 구현 디테일을 검사하지 않아요: 내부 state 값, 함수 호출 횟수, CSS 클래스(예외: 접근성·토큰을 직접 보장하는 클래스, `Amount`의 `num` 등), 컴포넌트 내부 구조.
- 외부 라이브러리 동작(React Query 캐시 알고리즘, RHF 내부)을 테스트하지 않아요.
- 타입으로 이미 보장되는 것을 중복해서 테스트하지 않아요.
- `setTimeout`으로 기다리지 않아요. `findBy*`/`waitFor`를 써요.

## 4. 쿼리 우선순위 (RTL)

사용자가 화면을 찾는 방식과 같게 골라요. 위에 있을수록 먼저 써요.

1. `getByRole` (+ `name`) — 버튼, 입력, 제목 등 접근 가능한 이름이 있는 것
2. `getByLabelText` — 폼 입력
3. `getByText` — 역할이 없는 문구
4. `getByTestId` — 위 방법이 모두 안 될 때만. 쓰면 이유를 주석으로

- 요소가 **없음**을 확인할 때는 `queryBy*`, 비동기로 나타남을 기다릴 때는 `findBy*`예요.
- 매처는 `@testing-library/jest-dom`을 써요 (`toBeInTheDocument`, `toBeDisabled`, `toHaveAttribute`).

```tsx
it("loading이면 aria-busy가 켜지고 비활성화돼요", () => {
  render(<Button loading>저장하기</Button>);
  const button = screen.getByRole("button", { name: "저장하기" });
  expect(button).toHaveAttribute("aria-busy", "true");
  expect(button).toBeDisabled();
});
```

## 5. 사용자 이벤트

- `@testing-library/user-event`는 **아직 설치하지 않았어요.** 지금은 `fireEvent`(`@testing-library/react`)로 클릭·입력을 흉내내요.
- 폼·키보드·타이핑을 다루는 첫 테스트가 생기면 그때 `@testing-library/user-event`를 추가하고(PR에서 Node 20.10 호환을 확인), 이후 사용자 입력은 `userEvent`로 써요. `fireEvent`는 포커스·키보드 흐름을 재현하지 못해요.

## 6. 테스트 이름

- **한국어 해요체**로 써요: `it("금액을 482,000원 형식으로 보여줘요")`. 기존 테스트와 같은 스타일이에요.
- 형식은 "무엇이 / 어떤 조건에서 / 어떻게 돼요". `describe`는 대상(컴포넌트·함수 이름)이에요.
- 한 `it`에는 하나의 행동만 검증해요.

## 7. MSW 테스트 서버

- 훅·위젯처럼 네트워크가 있는 테스트는 **MSW의 `setupServer`** (`msw/node`)를 써요. 서버는 `shared/mocks/server.ts`에서 만들고, 핸들러는 브라우저와 같은 `shared/mocks/handlers`를 재사용해요 ([LIBRARIES.md MSW](LIBRARIES.md#msw)).
- 서버 생명주기는 `vitest.setup.ts`에서 한 번만 해요: `beforeAll(server.listen)`, `afterEach(server.resetHandlers)`, `afterAll(server.close)`. 테스트에서만 필요한 응답은 `server.use(http.get(...))`로 덮어써요 (에러 상태 확인 등).
- 테스트마다 **새 `QueryClient`**를 만들고 `retry: false`로 둬요. 캐시가 테스트끼리 섞이지 않게 해요.
- 쿼리를 쓰는 컴포넌트는 테스트용 래퍼(`QueryClientProvider`)로 감싸서 렌더해요.
- 처리되지 않은 요청은 실패시켜요 (`onUnhandledRequest: "error"`).
