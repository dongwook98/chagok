import { createServer, type IncomingMessage, type Server, type ServerResponse } from "node:http";
import { Readable } from "node:stream";

import { getResponse, type RequestHandler } from "msw";

import type { ApiErrorBody } from "@chagok/contracts";

const NOT_FOUND_BODY: ApiErrorBody = {
  error: { code: "NOT_FOUND", message: "요청한 API를 찾을 수 없어요" },
};

function toRequest(req: IncomingMessage): Request {
  const host = req.headers.host ?? "localhost";
  const method = req.method ?? "GET";
  const hasBody = method !== "GET" && method !== "HEAD";
  const headers = new Headers();
  for (const [key, value] of Object.entries(req.headers)) {
    if (value === undefined) continue;
    headers.set(key, Array.isArray(value) ? value.join(", ") : value);
  }
  return new Request(`http://${host}${req.url ?? "/"}`, {
    method,
    headers,
    // Node 20의 Request는 스트림 본문에 duplex를 요구해요 (undici 확장이라 타입에 없어요)
    ...(hasBody ? { body: Readable.toWeb(req) as ReadableStream, duplex: "half" } : {}),
  });
}

async function writeResponse(res: ServerResponse, response: Response): Promise<void> {
  res.statusCode = response.status;
  res.statusMessage = response.statusText;
  // Set-Cookie는 여러 개일 수 있어서 따로 옮겨요
  for (const cookie of response.headers.getSetCookie()) res.appendHeader("set-cookie", cookie);
  response.headers.forEach((value, key) => {
    if (key !== "set-cookie") res.setHeader(key, value);
  });
  res.end(Buffer.from(await response.arrayBuffer()));
}

/**
 * MSW 핸들러를 Node HTTP 서버로 띄워요 (M1 목업 API 서버, 개발 전용).
 * 핸들러가 없는 요청은 API-SPEC의 오류 envelope(NOT_FOUND)으로 404예요.
 * `listen`은 호출한 쪽에서 해요 (테스트는 포트 0).
 */
export function createMockServer(handlers: RequestHandler[]): Server {
  return createServer((req, res) => {
    void (async () => {
      try {
        const response =
          (await getResponse(handlers, toRequest(req))) ??
          Response.json(NOT_FOUND_BODY, { status: 404 });
        await writeResponse(res, response);
      } catch (error) {
        console.error("[mock-api]", error);
        // 이미 응답을 보내기 시작했으면 오류 본문을 덧붙일 수 없어서 연결을 끊어요
        if (res.headersSent) {
          res.destroy();
          return;
        }
        const body: ApiErrorBody = {
          error: { code: "INTERNAL", message: "목업 서버에서 문제가 생겼어요" },
        };
        res.statusCode = 500;
        res.setHeader("content-type", "application/json");
        res.end(JSON.stringify(body));
      }
    })().catch((error: unknown) => {
      // 오류 처리 중에 난 오류도 프로세스를 죽이지 않게 해요
      console.error("[mock-api]", error);
      res.destroy();
    });
  });
}
