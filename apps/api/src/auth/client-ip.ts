import { isIPv6 } from "node:net";

import type { Request } from "express";

/**
 * IPv6 주소를 /64 접두사로 묶어요. 가정용 회선도 보통 /64를 통째로 받아서, 주소마다 새 한도를 받는 우회를 막아요.
 * IPv4가 섞인 `::ffff:1.2.3.4`는 IPv4로 풀어요.
 */
export function normalizeIp(ip: string): string {
  const mapped = /^::ffff:(\d{1,3}(?:\.\d{1,3}){3})$/i.exec(ip);
  if (mapped?.[1]) return mapped[1];
  const address = ip.split("%")[0] ?? ip; // 영역 id(fe80::1%eth0)는 빼요
  if (!isIPv6(address)) return ip;
  const [head = "", tail] = address.toLowerCase().split("::");
  const headParts = head ? head.split(":") : [];
  const tailParts = tail ? tail.split(":") : [];
  const missing = 8 - headParts.length - tailParts.length;
  const groups =
    tail === undefined ? headParts : [...headParts, ...Array(missing).fill("0"), ...tailParts];
  const prefix = groups.slice(0, 4).map((group) => group.replace(/^0+(?=.)/, ""));
  return `${prefix.join(":")}::/64`;
}

/**
 * 시도 제한에 쓰는 클라이언트 IP(IPv6는 /64). 프록시 뒤에서는 `TRUST_PROXY`(main.ts → express `trust proxy`)를 켜야
 * `X-Forwarded-For`의 원래 주소가 `req.ip`에 들어와요. 켜지 않으면 프록시(예: web의 Next rewrites) 주소 하나로 묶여요.
 */
export function clientIp(req: Request): string {
  return normalizeIp(req.ip ?? req.socket.remoteAddress ?? "unknown");
}
