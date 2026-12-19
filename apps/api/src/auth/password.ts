import { randomBytes, scrypt, timingSafeEqual } from "node:crypto";

// 형식: scrypt$N$r$p$salt(base64)$hash(base64). 매개변수가 해시 안에 있어서 나중에 올려도 옛 해시를 검증할 수 있어요.
const N = 16384;
const R = 8;
const P = 1;
const KEY_LENGTH = 64;
const SALT_LENGTH = 16;

function derive(
  password: string,
  salt: Buffer,
  n: number,
  r: number,
  p: number,
  keyLength: number,
) {
  return new Promise<Buffer>((resolve, reject) => {
    scrypt(password.normalize("NFKC"), salt, keyLength, { N: n, r, p }, (error, key) =>
      error ? reject(error) : resolve(key),
    );
  });
}

/** 비밀번호를 무작위 salt와 함께 scrypt로 해시해요 */
export async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(SALT_LENGTH);
  const key = await derive(password, salt, N, R, P, KEY_LENGTH);
  return ["scrypt", N, R, P, salt.toString("base64"), key.toString("base64")].join("$");
}

/** 저장된 해시와 비교해요 (상수 시간). 형식이 깨진 해시는 false */
export async function verifyPassword(password: string, stored: string): Promise<boolean> {
  const parts = stored.split("$");
  if (parts.length !== 6 || parts[0] !== "scrypt") return false;
  const [n, r, p] = [Number(parts[1]), Number(parts[2]), Number(parts[3])];
  const salt = Buffer.from(parts[4] ?? "", "base64");
  const expected = Buffer.from(parts[5] ?? "", "base64");
  if (![n, r, p].every(Number.isSafeInteger) || salt.length === 0 || expected.length === 0) {
    return false;
  }
  try {
    const actual = await derive(password, salt, n, r, p, expected.length);
    return actual.length === expected.length && timingSafeEqual(actual, expected);
  } catch {
    return false;
  }
}

/** 없는 사용자에게도 같은 비용의 비교를 해서 응답 시간으로 가입 여부를 짐작하지 못하게 해요 */
let dummyHash: Promise<string> | undefined;
function getDummyHash(): Promise<string> {
  // 실패하면 캐시를 비워서 다음 호출이 다시 시도해요 (거부된 Promise가 영구히 남지 않게)
  dummyHash ??= hashPassword("chagok-dummy-password").catch((error: unknown) => {
    dummyHash = undefined;
    throw error;
  });
  return dummyHash;
}
// 모듈을 불러올 때 미리 만들어 둬서 첫 요청도 틀린 비밀번호와 같은 비용(비교 1번)이 들어요
getDummyHash().catch(() => undefined);

export async function verifyDummyPassword(password: string): Promise<void> {
  await verifyPassword(password, await getDummyHash());
}
