import { describe, expect, it } from "vitest";

import { hashPassword, verifyDummyPassword, verifyPassword } from "./password";

describe("password", () => {
  it("해시는 scrypt 형식이고 원문을 담지 않아요", async () => {
    const hash = await hashPassword("pass1234!");
    expect(hash.split("$")).toHaveLength(6);
    expect(hash.startsWith("scrypt$16384$8$1$")).toBe(true);
    expect(hash).not.toContain("pass1234!");
  });

  it("같은 비밀번호도 salt가 달라 해시가 매번 달라요", async () => {
    expect(await hashPassword("pass1234!")).not.toBe(await hashPassword("pass1234!"));
  });

  it("맞는 비밀번호는 true, 틀리면 false", async () => {
    const hash = await hashPassword("pass1234!");
    expect(await verifyPassword("pass1234!", hash)).toBe(true);
    expect(await verifyPassword("pass1234?", hash)).toBe(false);
    expect(await verifyPassword("", hash)).toBe(false);
  });

  it("깨진 해시는 던지지 않고 false", async () => {
    for (const bad of ["", "plain", "scrypt$a$b$c$d$e", "bcrypt$1$2$3$4$5", "scrypt$16384$8$1$$"]) {
      expect(await verifyPassword("x", bad)).toBe(false);
    }
  });

  it("더미 비교는 던지지 않아요", async () => {
    await expect(verifyDummyPassword("anything")).resolves.toBeUndefined();
  });
});
