import type { SideName } from "./origins";

export type Reply = {
  status: number;
  /** JSON 본문 (본문이 없으면 `undefined`) */
  body: unknown;
  /** `Set-Cookie` 헤더 그대로 */
  setCookies: string[];
};

export type SendOptions = {
  body?: unknown;
  /** JSON이 아닌 본문을 그대로 보낼 때 (깨진 JSON 검증용) */
  rawBody?: string;
  /** false면 세션 쿠키를 붙이지 않아요 (401 확인용) */
  auth?: boolean;
};

const SESSION_COOKIE = "chagok_session";

/**
 * 한 서버에 요청을 보내는 작은 클라이언트. 쿠키 항아리(세션 하나)와 "이 서버에서 만든 id" 변수를 들고 있어요.
 * 변수는 서버마다 값이 달라서(`sl_70` ↔ cuid) 요청 경로를 `{sale1}`처럼 쓰면 서버별로 채워 넣어요.
 */
export class Side {
  private sessionCookie: string | undefined;
  readonly vars = new Map<string, string>();

  constructor(
    readonly name: SideName,
    readonly origin: string,
  ) {}

  /** 경로의 `{변수}`를 이 서버의 값으로 바꿔요 (경로에 넣을 때는 URL 인코딩) */
  resolve(template: string): string {
    return this.fill(template, encodeURIComponent);
  }

  /** 본문 안 문자열의 `{변수}`를 이 서버의 값으로 바꿔요 (예: `{ categoryId: "{cat1}" }`) */
  resolveBody(value: unknown): unknown {
    if (typeof value === "string") return this.fill(value, (text) => text);
    if (Array.isArray(value)) return value.map((item) => this.resolveBody(item));
    if (value !== null && typeof value === "object") {
      return Object.fromEntries(
        Object.entries(value).map(([key, child]) => [key, this.resolveBody(child)]),
      );
    }
    return value;
  }

  private fill(template: string, encode: (text: string) => string): string {
    return template.replace(/\{(\w+)\}/g, (_, key: string) => {
      const value = this.vars.get(key);
      if (value === undefined) {
        throw new Error(
          `${this.name}에 변수 {${key}}가 없어요. 앞 단계가 실패했거나 순서가 달라요.`,
        );
      }
      return encode(value);
    });
  }

  async send(method: string, path: string, options: SendOptions = {}): Promise<Reply> {
    const headers = new Headers();
    let body: string | undefined;
    if (options.rawBody !== undefined) {
      body = options.rawBody;
      headers.set("content-type", "application/json");
    } else if (options.body !== undefined) {
      body = JSON.stringify(options.body);
      headers.set("content-type", "application/json");
    }
    if (options.auth !== false && this.sessionCookie !== undefined) {
      headers.set("cookie", `${SESSION_COOKIE}=${this.sessionCookie}`);
    }

    const response = await fetch(`${this.origin}/api/v1${path}`, { method, headers, body });
    const setCookies = response.headers.getSetCookie();
    this.rememberCookie(setCookies);

    const text = await response.text();
    let parsed: unknown;
    if (text !== "") {
      try {
        parsed = JSON.parse(text);
      } catch {
        parsed = `<JSON이 아닌 본문: ${text.slice(0, 200)}>`;
      }
    }
    return { status: response.status, body: parsed, setCookies };
  }

  /** 브라우저처럼 `Set-Cookie`로 세션 쿠키를 갱신해요 (지우는 쿠키면 비워요) */
  private rememberCookie(setCookies: string[]): void {
    for (const raw of setCookies) {
      const [pair = "", ...attributes] = raw.split(";").map((part) => part.trim());
      const separator = pair.indexOf("=");
      if (pair.slice(0, separator) !== SESSION_COOKIE) continue;
      const value = pair.slice(separator + 1);
      const maxAge = attributes.find((attribute) => attribute.toLowerCase().startsWith("max-age="));
      const expired = maxAge !== undefined && Number(maxAge.split("=")[1]) <= 0;
      this.sessionCookie = expired || value === "" ? undefined : value;
    }
  }
}
