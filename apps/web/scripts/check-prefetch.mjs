// 서버 prefetch 확인 (#68). 헤드리스 Chrome으로 각 화면을 처음 열고, 브라우저가 보낸 `/api/v1` 요청을 기록해요.
// prefetch가 제대로 되면 첫 화면에서는 브라우저가 데이터를 다시 요청하지 않아요.
// 예) node apps/web/scripts/check-prefetch.mjs --origin http://localhost:3000 [--cookie chagok_session=...]
import { spawn } from "node:child_process";
import { existsSync, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { parseArgs } from "node:util";

import WebSocket from "ws";

const { values } = parseArgs({
  options: {
    origin: { type: "string", default: "http://localhost:3000" },
    route: { type: "string", multiple: true, default: [] },
    cookie: { type: "string", multiple: true, default: [] },
    // 첫 로드 뒤 늦게 나가는 요청(지연 refetch)까지 잡으려고 기다리는 시간
    settle: { type: "string", default: "4000" },
  },
});

const settleMs = Number(values.settle);
if (!Number.isFinite(settleMs) || settleMs < 0) {
  console.error(`--settle은 0 이상의 밀리초여야 해요: ${values.settle}`);
  process.exit(1);
}

const ROUTES = values.route.length
  ? values.route
  : ["/dashboard", "/sales", "/expenses", "/inventory", "/closing", "/settings"];

const CHROME_CANDIDATES = [
  process.env.CHROME_PATH,
  "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe",
  "C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe",
  "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
  "/usr/bin/google-chrome",
  "/usr/bin/chromium",
];
const chromePath = CHROME_CANDIDATES.find((p) => p && existsSync(p));
if (!chromePath) {
  console.error("Chrome을 찾지 못했어요. CHROME_PATH 환경변수로 알려 주세요.");
  process.exit(1);
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const port = 9300 + Math.floor(Math.random() * 500);
const profile = mkdtempSync(join(tmpdir(), "chagok-prefetch-"));
const chrome = spawn(
  chromePath,
  [
    "--headless=new",
    `--remote-debugging-port=${port}`,
    `--user-data-dir=${profile}`,
    "--no-first-run",
    "--disable-gpu",
    "--window-size=390,844",
    "about:blank",
  ],
  { stdio: "ignore" },
);

async function cleanup() {
  chrome.kill();
  await sleep(300);
  try {
    rmSync(profile, { recursive: true, force: true });
  } catch {
    // 결과와 무관해요
  }
}

async function pageSocketUrl() {
  for (let i = 0; i < 50; i += 1) {
    try {
      const list = await (await fetch(`http://127.0.0.1:${port}/json`)).json();
      const page = list.find((t) => t.type === "page");
      if (page) return page.webSocketDebuggerUrl;
    } catch {
      // Chrome이 아직 안 떴어요
    }
    await sleep(200);
  }
  throw new Error("Chrome 디버깅 포트에 연결하지 못했어요");
}

let failed = false;
try {
  const ws = new WebSocket(await pageSocketUrl());
  await new Promise((resolve, reject) => {
    ws.once("open", resolve);
    ws.once("error", reject);
  });
  let seq = 0;
  /** id → { resolve, reject, timer } */
  const pending = new Map();
  const listeners = new Set();
  const failPending = (error) => {
    for (const { reject, timer } of pending.values()) {
      clearTimeout(timer);
      reject(error);
    }
    pending.clear();
  };
  ws.on("message", (raw) => {
    const msg = JSON.parse(String(raw));
    if (msg.id && pending.has(msg.id)) {
      const { resolve, timer } = pending.get(msg.id);
      clearTimeout(timer);
      pending.delete(msg.id);
      resolve(msg);
    } else if (msg.method) {
      for (const l of listeners) l(msg);
    }
  });
  // Chrome이 죽거나 연결이 끊기면 기다리던 요청을 실패로 끝내요 (무한 대기 방지)
  ws.on("error", (error) => failPending(error));
  ws.on("close", () => failPending(new Error("Chrome 연결이 끊겼어요")));
  const send = (method, params = {}) =>
    new Promise((resolve, reject) => {
      seq += 1;
      const id = seq;
      const timer = setTimeout(() => {
        pending.delete(id);
        reject(new Error(`${method}: 30초 안에 Chrome이 답하지 않았어요`));
      }, 30_000);
      pending.set(id, { resolve, reject, timer });
      ws.send(JSON.stringify({ id, method, params }));
    });

  await send("Network.enable");
  await send("Page.enable");
  const { hostname } = new URL(values.origin);
  for (const c of values.cookie) {
    const [name, ...rest] = c.split("=");
    await send("Network.setCookie", { name, value: rest.join("="), domain: hostname, path: "/" });
  }

  /** 페이지를 열거나(url) 새로고침하고(load 이벤트 + settle까지) 그동안 브라우저가 보낸 API 요청과 문서 응답을 모아요 */
  async function load(url) {
    const requests = [];
    let document;
    const onEvent = (msg) => {
      if (msg.method === "Network.requestWillBeSent") {
        const { url: u, method } = msg.params.request;
        if (u.includes("/api/v1/")) requests.push(`${method} ${u.replace(values.origin, "")}`);
      }
      if (msg.method === "Network.responseReceived" && msg.params.type === "Document") {
        document = { status: msg.params.response.status, requestId: msg.params.requestId };
      }
    };
    listeners.add(onEvent);
    let onLoad;
    const loaded = new Promise((resolve, reject) => {
      const timer = setTimeout(
        () => reject(new Error(`${url ?? "새로고침"}: 60초 안에 열리지 않았어요`)),
        60_000,
      );
      onLoad = (msg) => {
        if (msg.method === "Page.loadEventFired") {
          clearTimeout(timer);
          resolve();
        }
      };
      listeners.add(onLoad);
    });
    await (url ? send("Page.navigate", { url }) : send("Page.reload", { ignoreCache: true }));
    try {
      await loaded;
    } finally {
      listeners.delete(onLoad);
    }
    // hydrate 뒤 늦게 나가는 요청(마운트 refetch 등)까지 잡아요
    await sleep(settleMs);
    listeners.delete(onEvent);
    const { result } = await send("Runtime.evaluate", {
      expression: "location.pathname",
      returnByValue: true,
    });
    return { requests, document, pathname: result.result.value };
  }

  // 1) 첫 화면에서 브라우저가 데이터를 다시 요청하지 않아야 해요 (서버가 prefetch해서 HTML에 실어 보냈으니까요)
  for (const route of ROUTES) {
    const { requests, document, pathname } = await load(`${values.origin}${route}`);
    const ok = requests.length === 0 && pathname === route;
    if (!ok) failed = true;
    console.log(
      `${ok ? "통과" : "실패"} ${route} (문서 ${document?.status}, 도착 ${pathname}) — 브라우저 API 요청 ${requests.length}건`,
    );
    for (const r of requests) console.log(`    ${r}`);
  }

  // 2) 브라우저에서 매출을 추가하고 /sales를 새로고침하면, 서버가 그린 HTML(문서 응답 그대로)에 그 매출이 있어야 해요
  await load(`${values.origin}/sales`);
  const marker = `prefetch-check-${Date.now().toString(36)}`;
  const { result: created } = await send("Runtime.evaluate", {
    expression: `fetch("/api/v1/sales", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ businessDate: new Date(Date.now() + 9 * 3600e3).toISOString().slice(0, 10), card: 12345, cash: 0, transfer: 0, delivery: 0, memo: ${JSON.stringify(marker)} }),
    }).then(async (r) => ({ status: r.status, id: r.ok ? (await r.json()).id : null }))`,
    awaitPromise: true,
    returnByValue: true,
  });
  if (created.exceptionDetails) {
    failed = true;
    console.log(
      `실패 매출을 추가하지 못했어요: ${created.exceptionDetails.exception?.description ?? created.exceptionDetails.text}`,
    );
  } else if (created.result.value.status === 409) {
    // 오늘을 이미 마감한 계정이에요 (DAY_CLOSED). prefetch와 무관해서 실패로 세지 않아요
    console.log(
      "건너뜀 오늘이 마감돼 있어서 매출을 추가할 수 없어요 (확인 2는 마감 전 계정으로 돌려요)",
    );
  } else {
    const { status, id } = created.result.value;
    const reloaded = await load();
    // 확인용 매출은 지워요 (개발 DB의 데모 계정 화면에 남지 않게)
    if (id) {
      const { result: removed } = await send("Runtime.evaluate", {
        expression: `fetch("/api/v1/sales/${id}", { method: "DELETE" }).then((r) => r.status)`,
        awaitPromise: true,
        returnByValue: true,
      });
      if (removed.result.value !== 204)
        console.log(`  확인용 매출(${id})을 지우지 못했어요: ${removed.result.value}`);
    }
    const { result: body } = await send("Network.getResponseBody", {
      requestId: reloaded.document?.requestId,
    });
    const html = body
      ? body.base64Encoded
        ? Buffer.from(body.body, "base64").toString("utf8")
        : body.body
      : "";
    const inHtml = status === 201 && reloaded.pathname === "/sales" && html.includes(marker);
    if (!inHtml) failed = true;
    console.log(
      `${inHtml ? "통과" : "실패"} /sales 새로고침 후 서버 HTML에 방금 추가한 매출이 ${inHtml ? "있어요" : "없어요"} (추가 응답 ${status}, 도착 ${reloaded.pathname})`,
    );
  }
  ws.close();
} finally {
  await cleanup();
}
process.exitCode = failed ? 1 : 0;
