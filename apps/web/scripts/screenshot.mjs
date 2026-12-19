// 헤드리스 Chrome으로 화면을 찍어요. 사용법은 docs/CONTRIBUTING.md "스크린샷".
// 예) node apps/web/scripts/screenshot.mjs --url http://localhost:3000/dashboard --out out.png --width 390 --click "입력"
import { spawn } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { parseArgs } from "node:util";

import WebSocket from "ws";

const { values } = parseArgs({
  options: {
    url: { type: "string" },
    out: { type: "string" },
    width: { type: "string", default: "390" },
    height: { type: "string", default: "844" },
    wait: { type: "string", default: "1500" },
    click: { type: "string", multiple: true, default: [] },
    full: { type: "boolean", default: false },
    // `이름=값` (여러 번 가능). 실제 api 모드에서 로그인된 화면을 찍을 때 세션 쿠키를 넣어요
    cookie: { type: "string", multiple: true, default: [] },
  },
});

if (!values.url || !values.out) {
  console.error("필수: --url <주소> --out <저장할 png 경로>");
  process.exit(1);
}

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
const width = Number(values.width);
const height = Number(values.height);
const port = 9300 + Math.floor(Math.random() * 500);
const profile = mkdtempSync(join(tmpdir(), "chagok-shot-"));
const chrome = spawn(
  chromePath,
  [
    "--headless=new",
    `--remote-debugging-port=${port}`,
    `--user-data-dir=${profile}`,
    "--no-first-run",
    "--disable-gpu",
    "--hide-scrollbars",
    `--window-size=${width},${height}`,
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
    // 프로필 폴더를 못 지워도 결과에는 영향이 없어요
  }
}

async function pageSocketUrl() {
  for (let i = 0; i < 50; i += 1) {
    try {
      const list = await (await fetch(`http://127.0.0.1:${port}/json`)).json();
      const page = list.find((t) => t.type === "page");
      if (page) return page.webSocketDebuggerUrl;
    } catch {
      // Chrome이 아직 뜨는 중이에요
    }
    await sleep(200);
  }
  throw new Error("Chrome 디버깅 포트에 연결하지 못했어요");
}

try {
  const ws = new WebSocket(await pageSocketUrl());
  await new Promise((r, j) => {
    ws.on("open", r);
    ws.on("error", j);
  });
  let seq = 0;
  const pending = new Map();
  ws.on("message", (raw) => {
    const msg = JSON.parse(String(raw));
    const waiter = msg.id ? pending.get(msg.id) : undefined;
    if (!waiter) return;
    pending.delete(msg.id);
    if (msg.error) waiter.reject(new Error(msg.error.message));
    else waiter.resolve(msg.result);
  });
  const send = (method, params = {}) =>
    new Promise((resolve, reject) => {
      seq += 1;
      pending.set(seq, { resolve, reject });
      ws.send(JSON.stringify({ id: seq, method, params }));
    });
  const evaluate = async (expression) =>
    (await send("Runtime.evaluate", { expression, returnByValue: true, awaitPromise: true })).result
      .value;

  await send("Page.enable");
  await send("Emulation.setDeviceMetricsOverride", {
    width,
    height,
    deviceScaleFactor: 2,
    mobile: width < 768,
  });
  for (const pair of values.cookie) {
    const index = pair.indexOf("=");
    if (index <= 0) throw new Error(`--cookie는 이름=값 형식이어야 해요: ${pair}`);
    await send("Network.setCookie", {
      name: pair.slice(0, index),
      value: pair.slice(index + 1),
      url: values.url,
      path: "/",
      httpOnly: true,
    });
  }
  await send("Page.navigate", { url: values.url });
  // 목업 API 지연(300~600ms)이 있어서 타이머가 아니라 실제 시간을 기다려요
  await sleep(Number(values.wait));

  for (const name of values.click) {
    // 보이는 요소 중 접근성 이름(aria-label 또는 글자)이 같은 버튼·링크를 눌러요
    const clicked = await evaluate(`(() => {
      const wanted = ${JSON.stringify(name)};
      const els = [...document.querySelectorAll("button, a, [role=button]")].filter((el) => {
        const r = el.getBoundingClientRect();
        const label = (el.getAttribute("aria-label") ?? el.textContent ?? "").trim();
        return r.width > 0 && r.height > 0 && label === wanted;
      });
      if (!els[0]) return false;
      els[0].click();
      return true;
    })()`);
    if (!clicked) throw new Error(`"${name}" 버튼을 찾지 못했어요`);
    await sleep(800);
  }

  let clip;
  if (values.full) {
    const metrics = await send("Page.getLayoutMetrics");
    const size = metrics.cssContentSize ?? metrics.contentSize;
    clip = { x: 0, y: 0, width: size.width, height: size.height, scale: 1 };
  }
  const shot = await send("Page.captureScreenshot", {
    format: "png",
    captureBeyondViewport: Boolean(values.full),
    ...(clip ? { clip } : {}),
  });
  const out = resolve(values.out);
  mkdirSync(dirname(out), { recursive: true });
  writeFileSync(out, Buffer.from(shot.data, "base64"));
  console.log(`저장했어요: ${out}`);
  ws.close();
} catch (error) {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
} finally {
  await cleanup();
}
