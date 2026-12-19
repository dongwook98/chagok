// `pnpm db:up|down|logs|reset` → docker compose.
// Windows에 docker가 없으면 WSL 안의 docker를 써요 (docs/CONTRIBUTING.md 환경 메모).
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("..", import.meta.url));

const COMMANDS = {
  up: ["up", "-d", "--wait"],
  down: ["down"],
  logs: ["logs", "-f", "postgres"],
  // 볼륨까지 지워서 처음 상태(init 스크립트 포함)로 다시 만들어요
  reset: ["down", "-v"],
};

const name = process.argv[2];
const args = COMMANDS[name];
if (!args) {
  console.error(`사용법: node scripts/db.mjs <${Object.keys(COMMANDS).join("|")}>`);
  process.exit(1);
}

function hasNativeDocker() {
  const r = spawnSync("docker", ["compose", "version"], { stdio: "ignore", shell: false });
  return r.status === 0;
}

function compose(composeArgs) {
  if (hasNativeDocker()) {
    return spawnSync("docker", ["compose", ...composeArgs], { cwd: root, stdio: "inherit" });
  }
  if (process.platform === "win32") {
    return spawnSync("wsl", ["--cd", root, "-e", "docker", "compose", ...composeArgs], {
      stdio: "inherit",
    });
  }
  console.error("docker compose를 찾을 수 없어요. Docker를 설치해 주세요.");
  process.exit(1);
}

let result = compose(args);
if (result.status === 0 && name === "reset") result = compose(COMMANDS.up);
process.exit(result.status ?? 1);
