import type { Request } from "express";

/**
 * 시도 제한에 쓰는 클라이언트 IP. 프록시 뒤에서는 `TRUST_PROXY`(main.ts → express `trust proxy`)를 켜야
 * `X-Forwarded-For`의 원래 주소가 `req.ip`에 들어와요. 켜지 않으면 프록시 주소 하나로 묶여요.
 */
export function clientIp(req: Request): string {
  return req.ip ?? req.socket.remoteAddress ?? "unknown";
}
