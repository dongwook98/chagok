// 동등성 테스트 준비: 목업 서버와 실제 api(빌드 산출물)를 빈 포트로 띄우고, 끝나면 둘 다 끝내요.
// api는 테스트 전용 DB(`TEST_DATABASE_URL`, 이름이 `_test`로 끝나야 해요)에 마이그레이션 → 데모 시드 후에 띄워요.
import { type ChildProcess, spawn, spawnSync } from "node:child_process";
import { existsSync } from "node:fs";
import { createRequire } from "node:module";
import { createServer } from "node:net";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";

import type { TestProject } from "vitest/node";

import type { ServerOrigins } from "./origins";

const ROOT = resolve(fileURLToPath(new URL("../../..", import.meta.url)));
const API_DIR = resolve(ROOT, "apps/api");
const WEB_DIR = resolve(ROOT, "apps/web");
const API_MAIN = resolve(API_DIR, "dist/main.js");

const HOST = "127.0.0.1";
const READY_TIMEOUT_MS = 60_000;

type Started = { name: string; child: ChildProcess; output: () => string };

/** 로컬은 apps/api/.env의 TEST_DATABASE_URL을 읽어요 (CI는 환경 변수, 이미 있는 값은 덮어쓰지 않아요) */
function loadApiEnv(): void {
  const envFile = resolve(API_DIR, ".env");
  if (existsSync(envFile)) process.loadEnvFile(envFile);
}

/** 테스트 DB 주소. 개발 DB를 지우지 않도록 이름이 `_test`로 끝나는 DB만 받아요 */
function testDatabaseUrl(): string {
  const url = process.env.TEST_DATABASE_URL;
  if (!url) {
    throw new Error(
      "TEST_DATABASE_URL이 없어요. apps/api/.env.example을 apps/api/.env로 복사하고 `pnpm db:up`을 먼저 해 주세요.",
    );
  }
  let name: string;
  try {
    name = decodeURIComponent(new URL(url).pathname.replace(/^\//, ""));
  } catch {
    throw new Error("TEST_DATABASE_URL 형식이 올바르지 않아요.");
  }
  if (!name.endsWith("_test")) {
    throw new Error(
      `동등성 테스트는 이름이 \`_test\`로 끝나는 DB에서만 돌려요 (지금: \`${name}\`). 데모 시드가 데모 계정을 지우고 다시 만들어서 개발 DB를 쓰지 않도록 막았어요.`,
    );
  }
  return url;
}

function freePort(): Promise<number> {
  return new Promise((resolvePort, reject) => {
    const server = createServer();
    server.once("error", reject);
    server.listen(0, HOST, () => {
      const address = server.address();
      const port = typeof address === "object" && address ? address.port : 0;
      server.close(() => resolvePort(port));
    });
  });
}

/** 자식 프로세스를 띄우고 출력을 모아 둬요 (시작에 실패했을 때만 보여줘요) */
function start(
  name: string,
  args: string[],
  options: { cwd: string; env: NodeJS.ProcessEnv },
): Started {
  const child = spawn(process.execPath, args, {
    cwd: options.cwd,
    env: options.env,
    stdio: ["ignore", "pipe", "pipe"],
  });
  let buffer = "";
  const collect = (chunk: Buffer) => {
    buffer = (buffer + chunk.toString()).slice(-8_000);
  };
  child.stdout?.on("data", collect);
  child.stderr?.on("data", collect);
  return { name, child, output: () => buffer };
}

/** 같은 명령을 끝까지 돌려요 (마이그레이션·시드). 실패하면 출력을 그대로 보여줘요 */
function runToEnd(label: string, args: string[], options: { cwd: string; env: NodeJS.ProcessEnv }) {
  const result = spawnSync(process.execPath, args, { ...options, encoding: "utf8" });
  if (result.status !== 0) {
    throw new Error(
      `${label}이(가) 실패했어요 (code ${result.status}).\n${result.stdout}\n${result.stderr}`,
    );
  }
}

async function waitUntilHealthy(server: Started, origin: string): Promise<void> {
  const deadline = Date.now() + READY_TIMEOUT_MS;
  while (Date.now() < deadline) {
    if (server.child.exitCode !== null) {
      throw new Error(
        `${server.name} 서버가 먼저 끝났어요 (code ${server.child.exitCode}).\n${server.output()}`,
      );
    }
    try {
      const response = await fetch(`${origin}/api/v1/health`, {
        signal: AbortSignal.timeout(2_000),
      });
      if (response.ok) return;
    } catch {
      // 아직 안 떴어요
    }
    await new Promise((done) => setTimeout(done, 200));
  }
  throw new Error(
    `${server.name} 서버가 ${READY_TIMEOUT_MS / 1000}초 안에 뜨지 않았어요.\n${server.output()}`,
  );
}

async function stop(server: Started): Promise<void> {
  const { child } = server;
  if (child.exitCode !== null) return;
  await new Promise<void>((done) => {
    const timer = setTimeout(() => {
      child.kill("SIGKILL");
      done();
    }, 5_000);
    child.once("exit", () => {
      clearTimeout(timer);
      done();
    });
    child.kill();
  });
}

// vitest가 globalSetup의 default export를 요구해서 규칙을 이 줄만 꺼요
// eslint-disable-next-line no-restricted-exports
export default async function setup(project: TestProject): Promise<() => Promise<void>> {
  loadApiEnv();
  const databaseUrl = testDatabaseUrl();
  if (!existsSync(API_MAIN)) {
    throw new Error(
      "apps/api/dist/main.js가 없어요. 먼저 `pnpm --filter @chagok/api build`를 해 주세요 (`pnpm verify:full`은 빌드 뒤에 이 테스트를 돌려요).",
    );
  }

  // 두 번 받은 빈 포트가 같을 수 있어서 다를 때까지 다시 받아요
  const mockPort = await freePort();
  let apiPort = await freePort();
  while (apiPort === mockPort) apiPort = await freePort();
  let demoApiPort = await freePort();
  while (demoApiPort === mockPort || demoApiPort === apiPort) demoApiPort = await freePort();
  const dbEnv = { ...process.env, DATABASE_URL: databaseUrl };

  // 1) 테스트 DB: 마이그레이션 → 데모 시드 (다시 실행하면 데모 계정만 새로 만들어요)
  const prismaCli = createRequire(resolve(API_DIR, "package.json")).resolve(
    "prisma/build/index.js",
  );
  runToEnd("테스트 DB 마이그레이션", [prismaCli, "migrate", "deploy"], {
    cwd: API_DIR,
    env: dbEnv,
  });
  runToEnd("데모 시드", ["--import", "tsx", "scripts/seed.ts"], { cwd: API_DIR, env: dbEnv });

  // 2) 서버 둘. 목업은 지연 없이(NODE_ENV=test). AUTH_REQUIRE_SESSION=1은 목업 `/auth/me`가 쓰는 `isSignedIn`을
  // 실제 api처럼 "세션 쿠키가 있어야 로그인"으로 바꿔요. 다른 목업 조회는 세션을 확인하지 않아요 (허용 목록 noSessionRead)
  const servers = [
    start("mock", ["--import", "tsx", "scripts/mock-api.ts"], {
      cwd: WEB_DIR,
      env: {
        ...process.env,
        NODE_ENV: "test",
        AUTH_REQUIRE_SESSION: "1",
        // 일반 api(DEMO_ENABLED 없음)와 짝: 비밀번호로 demo@chagok.app에 로그인해도 읽기 전용이 아니에요 (/auth/demo는 그대로)
        DEMO_ENABLED: "0",
        MOCK_API_PORT: String(mockPort),
      },
    }),
    start("api", [API_MAIN], {
      cwd: API_DIR,
      env: { ...dbEnv, API_PORT: String(apiPort) },
    }),
    // 둘러보기(`DEMO_ENABLED=1`)를 켠 api. 켜면 데모 계정(`demo@chagok.app`)이 읽기 전용이라, 그 계정으로 쓰기를 하는
    // 다른 시나리오는 위의 일반 api를 쓰고, 둘러보기 시나리오(`05-demo`)만 이 api를 써요. DB는 같아요
    start("demo-api", [API_MAIN], {
      cwd: API_DIR,
      env: { ...dbEnv, API_PORT: String(demoApiPort), DEMO_ENABLED: "1", DEMO_RESET_DISABLED: "1" },
    }),
  ];
  const origins: ServerOrigins = {
    mock: `http://${HOST}:${mockPort}`,
    api: `http://${HOST}:${apiPort}`,
  };
  const demoOrigins: ServerOrigins = { mock: origins.mock, api: `http://${HOST}:${demoApiPort}` };
  const healthOrigin = (name: string) =>
    name === "demo-api" ? demoOrigins.api : origins[name as keyof ServerOrigins];

  const stopAll = async () => {
    await Promise.all(servers.map(stop));
  };
  try {
    await Promise.all(servers.map((server) => waitUntilHealthy(server, healthOrigin(server.name))));
  } catch (error) {
    await stopAll();
    throw error;
  }

  // vitest 5는 `provide` 키 타입을 넓힐 수 없어서 느슨한 시그니처로 불러요 (받는 쪽은 `injectOrigins`가 모양을 확인해요)
  (project.provide as (key: string, value: unknown) => void)("origins", origins);
  (project.provide as (key: string, value: unknown) => void)("demoOrigins", demoOrigins);
  return stopAll;
}
