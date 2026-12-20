/**
 * `TRUST_PROXY` 환경 변수 → express `trust proxy` 값. 로그인·가입 시도 제한이 `X-Forwarded-For`의 원래 IP를 쓰게 해요.
 * - 비어 있음·`false`·`0`: 꺼요 (`undefined`)
 * - 숫자: 믿을 프록시 단계 수 (예: `1`). 권장
 * - `true`: 모든 프록시를 믿어요 (api가 밖에 바로 열려 있으면 헤더로 IP를 꾸밀 수 있어요)
 * - 그 밖: express가 받는 값 그대로 (`loopback`, `10.0.0.0/8` 같은 주소·서브넷 목록). 잘못된 값이면 시작할 때 실패해요
 */
export function parseTrustProxy(value: string | undefined): boolean | number | string | undefined {
  const trimmed = value?.trim().toLowerCase();
  if (!trimmed || trimmed === "false" || trimmed === "0") return undefined;
  if (trimmed === "true") return true;
  if (/^\d+$/.test(trimmed)) return Number(trimmed);
  return value?.trim();
}
