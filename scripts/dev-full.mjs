// `pnpm dev:full`: 실제 NestJS api(4001) + web(3000)을 같이 띄워요. 목업 API는 띄우지 않아요 (목업은 `pnpm dev`).
// DB가 필요해서 `pnpm db:up` 먼저. 데이터가 필요하면 `pnpm db:seed` (데모 계정은 apps/api/README.md).
import { spawn, spawnSync } from "node:child_process";
import { existsSync } from "node:fs";

// api는 apps/api/.env의 API_PORT로 떠요. 같은 값을 읽어야 web이 엉뚱한 포트로 가지 않아요
if (process.env.API_PORT === undefined && existsSync("apps/api/.env")) {
  process.loadEnvFile("apps/api/.env");
}
const apiPort = process.env.API_PORT ?? "4001";

const webEnv = {
  ...process.env,
  // web의 rewrites와 서버 fetch가 목업(4000) 대신 api로 가요
  API_ORIGIN: `http://localhost:${apiPort}`,
  // 실제 세션 쿠키(chagok_session)가 있어야 로그인된 것으로 봐요 (목업의 "쿠키 없으면 데모 로그인" 끄기)
  AUTH_REQUIRE_SESSION: "1",
};

const children = [
  {
    name: "api",
    args: ["--filter", "@chagok/api", "dev"],
    env: { ...process.env, API_PORT: apiPort },
  },
  { name: "web", args: ["--filter", "@chagok/web", "dev:next"], env: webEnv },
].map(({ name, args, env }) => ({
  name,
  // Windows 밖에서는 프로세스 그룹으로 띄워서 종료 때 손자(next·nest)까지 같이 끝내요
  child: spawn("pnpm", args, {
    stdio: "inherit",
    env,
    shell: process.platform === "win32",
    detached: process.platform !== "win32",
  }),
}));

let stopping = false;

/** pnpm 아래 손자 프로세스까지 끝내요 (Windows는 프로세스 트리를 통째로) */
function stopAll(code = 0) {
  if (stopping) return;
  stopping = true;
  for (const { child } of children) {
    if (child.exitCode !== null || child.pid === undefined) continue;
    if (process.platform === "win32") {
      spawnSync("taskkill", ["/pid", String(child.pid), "/T", "/F"], { stdio: "ignore" });
    } else {
      try {
        process.kill(-child.pid, "SIGTERM");
      } catch {
        child.kill("SIGTERM");
      }
    }
  }
  process.exitCode = code;
}

for (const { name, child } of children) {
  child.on("exit", (code) => {
    if (!stopping)
      console.error(`[dev:full] ${name}이(가) 끝났어요 (code ${code}). 나머지도 끝낼게요.`);
    stopAll(code ?? 1);
  });
}
process.on("SIGINT", () => stopAll(0));
process.on("SIGTERM", () => stopAll(0));
