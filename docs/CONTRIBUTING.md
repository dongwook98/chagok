# 작업 흐름

이 레포에서 사람과 에이전트가 같은 순서로 일해요.

## 1. 이슈 먼저

- 작업 하나 = 이슈 하나. 성격이 다른 작업은 이슈를 나눠요.
- 템플릿: `.github/ISSUE_TEMPLATE/` (기능·작업 / 버그). 범위, 범위 밖, 완료 기준을 채워요.
- **이슈를 만들면 사용자 검토를 받고 시작해요.** 사용자가 정할 것은 추천안과 함께 이슈에 모두 적어요. 승인되면 머지까지 따로 묻지 않아요.
- 라벨: `feature` 기능·작업, `bug` 버그, `docs` 문서, `chore` 설정·도구

## 2. 브랜치

`main`에서 따요. 이름은 `<종류>/<짧은-설명>`.

| 종류     | 예                       |
| -------- | ------------------------ |
| `feat/`  | `feat/dashboard-summary` |
| `fix/`   | `fix/closing-cash-diff`  |
| `docs/`  | `docs/screens`           |
| `chore/` | `chore/verify-review`    |

앞 PR에 의존하면 그 브랜치에서 따고 PR base를 그 브랜치로 둬요. 앞 PR을 머지한 뒤에는 **base 브랜치를 지우기 전에** 뒤 PR의 base를 `main`으로 바꿔요. 먼저 지우면 GitHub가 뒤 PR을 닫아요.

## 3. 커밋

- 형식: `<종류>: <한국어 요약>` (예: `feat: 대시보드 요약 카드`). 종류는 feat, fix, docs, chore, refactor, test
- 커밋할 때 `pnpm check`가 자동으로 돌아요 (Prettier → ESLint 자동 수정 → 관련 테스트). 실패하면 고치고 다시 커밋해요.
- 코드 규칙은 [conventions](conventions/README.md)를 따라요. 규칙을 바꾸려면 PR로 해요.

## 4. PR

- 템플릿: `.github/pull_request_template.md` (왜 · 어떻게 · 선택과 이유 · 문제 해결 · 검증). 본문에 `Closes #이슈번호`
- 올리기 전에 `pnpm verify` (포맷 검사 + 타입 + lint + 테스트). 포맷 오류는 `pnpm format`으로 고쳐요
- CI(GitHub Actions, `.github/workflows/ci.yml`)가 verify + 빌드를 돌려요
- `main` 브랜치 보호: 필수 체크 `verify + build`, 관리자에게도 적용, force push·삭제 금지. PR 브랜치를 최신 `main`으로 맞추는 건 강제하지 않아요(충돌이 나면 그때 맞춰요)

## 5. 리뷰와 머지

[AGENTS.md "리뷰와 머지"](../AGENTS.md#리뷰와-머지)를 따라요. 요약: CI 통과 → 독립 `/code-review` → 지적 반영 → (UI면 스크린샷) → 머지 커밋으로 머지 → 브랜치 삭제.

## 스크린샷

UI가 바뀐 PR은 `apps/web/scripts/screenshot.mjs`로 찍어요 (Chrome이 설치돼 있어야 하고, `CHROME_PATH`로 위치를 바꿀 수 있어요). 먼저 `pnpm dev`를 띄우고:

```bash
pnpm exec node apps/web/scripts/screenshot.mjs --url http://localhost:3000/dashboard --out docs/screenshots/<이름>/dashboard-mobile.png --width 390
pnpm exec node apps/web/scripts/screenshot.mjs --url http://localhost:3000/dashboard --out docs/screenshots/<이름>/quick-entry-desktop.png --width 1280 --click "입력"
```

옵션: `--height`(기본 844), `--full`(전체 높이), `--cookie 이름=값`(여러 번 가능, 실제 api 모드(`pnpm dev:full`)에서 로그인된 화면을 찍을 때 `chagok_session` 값을 넣어요), `--click "<버튼 이름>"`(여러 번 가능, 접근성 이름이 같은 버튼을 순서대로 눌러요), `--wait <ms>`(기본 1500, 목업 API 지연 때문에 실제 시간을 기다려요). 로딩·빈·에러 상태는 `POST /__mock/scenario`로 바꾼 뒤 찍어요.

## 서버 prefetch 확인

화면이 서버에서 데이터를 미리 받아 HTML에 싣는지 헤드리스 Chrome으로 확인해요 (#68, [RENDERING 1](conventions/RENDERING.md)). 쿼리·`staleTime`·`page.tsx`의 prefetch를 바꾼 PR에서 돌려요. 서버가 떠 있어야 해서 CI에는 없어요.

```bash
pnpm dev                                   # 목업 모드
pnpm check:prefetch

pnpm dev:full                              # 실제 api 모드: 로그인한 세션 쿠키를 넣어요
pnpm check:prefetch --cookie chagok_session=<값>
```

- 확인 1: 대시보드·매출·지출·재고·마감·설정을 처음 열었을 때 브라우저가 `/api/v1`을 **0건** 요청해요 (서버가 prefetch한 쿼리를 다시 받지 않아요). 개발 모드는 StrictMode라 실패하면 같은 요청이 2번씩 찍혀요
- 확인 2: 브라우저에서 매출을 하나 추가하고 `/sales`를 새로고침하면, 서버가 보낸 HTML 그대로에 그 매출이 있어요 (확인용 매출을 하나 추가했다가 바로 지워요. 개발 DB·목업에서만 돌려요). 오늘을 이미 마감한 계정이면 추가가 막혀서 "건너뜀"으로 나와요
- 옵션: `--origin`(기본 `http://localhost:3000`), `--route /sales`(여러 번 가능, 확인 1의 화면만 바꿔요), `--settle <ms>`(기본 4000, 첫 로드 뒤 늦은 요청을 기다려요)
- Git Bash에서 `--route /sales`처럼 `/`로 시작하는 값은 `MSYS_NO_PATHCONV=1`을 앞에 붙여요 (경로로 바뀌어요)
- 빈 화면에서만 읽는 쿼리도 있어요 (매출이 0건이면 지난 달). 새로 가입한 계정으로도 한 번 돌려 봐요

## 환경 메모

- Node 26 LTS (`.nvmrc`). 시스템에 Node가 없거나 낮아도 루트 `package.json`의 `devEngines.runtime`(`onFail: download`) 덕분에 `pnpm install` 뒤 `pnpm run …` 스크립트는 pnpm이 받은 Node 26으로 돌아요. 직접 `node`를 부를 땐 `pnpm exec node`를 써요
- DB: PostgreSQL 17을 `docker-compose.yml`로 띄워요. `pnpm db:up`(헬스체크까지 기다려요) · `pnpm db:down` · `pnpm db:logs` · `pnpm db:reset`(볼륨 삭제 후 다시 생성). 개발 DB `chagok`, e2e 테스트 DB `chagok_test`, 접속 정보는 `.env.example`
  - Windows에 `docker`가 없으면 `scripts/db.mjs`가 WSL 안의 docker로 실행해요. WSL Ubuntu 준비: `wsl -u root -e bash -c "apt-get install -y docker.io docker-compose-v2 && usermod -aG docker $USER && systemctl enable --now docker"` (WSL2 + systemd). 포트 5432는 Windows `localhost`로 열려요
  - Docker Desktop을 쓰면 그대로 `docker compose`가 불려요
  - WSL은 아무 프로세스도 없으면 몇 분 뒤 꺼지면서 컨테이너도 같이 멈춰요. 오래 작업할 땐 다른 터미널에서 `wsl -e sleep infinity`를 켜 두거나 `pnpm db:up`을 다시 해요
- 목업과 실제 api가 같은 응답을 주는지는 `pnpm test:parity`로 확인해요 (api 빌드와 DB가 먼저 필요해서 `pnpm verify`에는 없고 `pnpm verify:full`·CI에서 돌아요). 응답을 바꾸는 PR은 로컬에서도 돌려 보고, 어긋나면 목업이 기준이라 api를 고쳐요 (명세와 다르면 명세부터). 시나리오·허용 목록은 [tests/parity/README.md](../tests/parity/README.md)
- 실제 api에 web을 붙여 보려면 `pnpm dev:full`(api 4001 + web 3000, 목업 없음), 데모 데이터는 `pnpm db:seed` (데모 계정은 [apps/api/README.md](../apps/api/README.md))
- api(`pnpm dev:api`)와 api 테스트(`pnpm test`·`pnpm verify`)는 DB가 필요해서 **`pnpm db:up`을 먼저** 해요. 처음엔 `cp apps/api/.env.example apps/api/.env` 하고 `pnpm --filter @chagok/api db:migrate`. 자세한 건 [apps/api/README.md](../apps/api/README.md). 커밋 hook은 api의 unit 테스트만 돌려서 DB 없이도 커밋돼요 (e2e는 `pnpm verify`와 CI)
- Windows 체크아웃은 CRLF일 수 있어서 Prettier는 `endOfLine: "auto"`예요 (저장소 내용은 LF).
- hook은 `pnpm install` 때 `prepare` 스크립트로 설치돼요. 안 걸리면 `pnpm prepare`
