# 커스텀 훅 규칙

## 1. 언제 훅으로 빼나

아래 중 하나면 훅으로 빼요.

- 같은 **훅 조합**(쿼리 + 상태 + 핸들러)을 컴포넌트 2곳 이상에서 써요.
- 컴포넌트 안 로직(훅 호출 + 핸들러)이 **30줄**을 넘어서 JSX가 안 보여요.
- 테스트하고 싶은 **상태 흐름**이 있어요 (예: 키패드 입력 → 금액 문자열 → 숫자).

빼지 않아요.

- React 훅을 하나도 안 쓰는 계산 → 훅이 아니라 **순수 함수** (`model/`, `shared/lib`). 이름에 `use`를 붙이지 않아요.
- `useSuspenseQuery(xxxQueries.list(date))` 한 줄을 감싸기만 하는 훅 → 컴포넌트에서 `queryOptions`를 바로 써요.
- 한 컴포넌트에서만 쓰는 짧은 `useState` 묶음.

## 2. 종류와 위치

| 종류                 | 위치                           | 이름              | 예                                 |
| -------------------- | ------------------------------ | ----------------- | ---------------------------------- |
| mutation             | `domains/<x>/api/`             | `use<동작><대상>` | `useAddSale`, `useCloseDay`        |
| 쿼리 조합 (2개 이상) | `domains/<x>/api/`             | `use<대상>`       | `useDashboard` (요약 + 추이 묶음)  |
| 폼·UI 흐름           | `domains/<x>/hooks/`           | `use<기능>`       | `useSaleForm`, `useKeypadInput`    |
| Zustand 스토어       | `domains/<x>/model/*.store.ts` | `use<기능>Store`  | `useQuickEntryStore`               |
| 도메인 무관          | `shared/lib`                   | `use<기능>`       | `useBusinessDate`, `useMediaQuery` |

- 파일 이름은 `kebab-case` (`use-add-sale.ts`), 파일당 공개 훅 1개.

## 3. 모양

- **반환은 객체**로 해요 (`{ total, isClosed }`). 배열 튜플은 `useState`처럼 값 2개일 때만.
- 인자가 3개 이상이면 객체 하나로 받아요.
- 훅 안에서 **화면을 직접 바꾸지 않아요** (토스트·이동은 예외: mutation 훅의 `onSuccess`에서 공통 토스트는 OK). 시트 닫기 같은 화면별 동작은 호출하는 쪽이 `mutate(input, { onSuccess })`로 붙여요.
- 훅이 다른 훅을 부르는 깊이는 2단계까지예요. 더 깊어지면 순수 함수로 계산을 빼요.
- `useEffect`는 외부 시스템과 동기화할 때만 (이벤트 리스너, 타이머, `matchMedia`). 파생 값·이벤트 처리에는 쓰지 않아요.
- 이벤트 처리는 이벤트 핸들러에서 해요. "값이 바뀌면 저장" 같은 effect 체인을 만들지 않아요.

## 4. 테스트

- 순수 함수는 단위 테스트, 훅은 `renderHook` + MSW로 테스트해요 ([TESTING](TESTING.md)).
- mutation 훅은 성공 시 무효화되는 키와, 낙관적 업데이트라면 실패 시 롤백까지 확인해요.
