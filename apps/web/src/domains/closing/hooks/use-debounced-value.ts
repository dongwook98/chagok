import { useEffect, useState } from "react";

/**
 * `delay`ms 동안 바뀌지 않으면 값을 넘겨요. 차액 라이브 영역이 키 입력마다 읽히지 않게 해요 (CLOSING 8, 300ms).
 * 시간 지연(타이머)과 동기화하는 effect라서 "파생 값 effect 금지"의 예외예요 (HOOKS 3).
 * sales 도메인에도 같은 훅이 있어요 (도메인끼리 import할 수 없어서). 세 번째가 생기면 shared/lib로 옮겨요.
 */
export function useDebouncedValue<T>(value: T, delay: number): T {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const id = setTimeout(() => setDebounced(value), delay);
    return () => clearTimeout(id);
  }, [value, delay]);
  return debounced;
}
