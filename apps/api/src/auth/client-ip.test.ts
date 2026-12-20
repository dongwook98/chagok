import { describe, expect, it } from "vitest";

import { normalizeIp } from "./client-ip";

describe("normalizeIp", () => {
  it("IPv4는 그대로, IPv4가 섞인 IPv6는 IPv4로 풀어요", () => {
    expect(normalizeIp("203.0.113.7")).toBe("203.0.113.7");
    expect(normalizeIp("::ffff:127.0.0.1")).toBe("127.0.0.1");
  });

  it("IPv6는 /64 접두사로 묶어요 (같은 /64면 같은 키)", () => {
    expect(normalizeIp("2001:db8:1:2:aaaa::1")).toBe("2001:db8:1:2::/64");
    expect(normalizeIp("2001:0DB8:0001:0002:ffff:ffff:ffff:ffff")).toBe("2001:db8:1:2::/64");
    expect(normalizeIp("2001:db8::1")).toBe("2001:db8:0:0::/64");
    expect(normalizeIp("::1")).toBe("0:0:0:0::/64");
    expect(normalizeIp("fe80::1%eth0")).toBe("fe80:0:0:0::/64");
  });

  it("주소가 아니면 그대로 둬요", () => {
    expect(normalizeIp("unknown")).toBe("unknown");
  });
});
