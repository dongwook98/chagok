<img src="assets/icon.svg" width="64" height="64" alt="">

# 차곡 (chagok)

소상공인을 위한 무료 매장 운영 관리 웹앱. 하루하루 매장 기록이 차곡차곡 쌓여요.

**바로 써보기**: 배포 주소는 서버를 연 뒤에 여기 적어요 · 로그인 화면의 **가입 없이 둘러보기**로 30일치 예시 매장을 볼 수 있어요 (읽기 전용)

```mermaid
flowchart LR
  U["브라우저"] -- HTTPS --> CF["Cloudflare<br/>DNS · HTTPS · Tunnel"]
  CF --> WEB
  subgraph EC2["AWS EC2 t4g.small · docker compose"]
    WEB["web<br/>Next.js 16"] -- "/api/v1" --> API["api<br/>NestJS 11 + Prisma 7"]
    API --> DB[("PostgreSQL 17")]
    BK["backup<br/>매일 pg_dump"] --> DB
  end
  BK --> R2[("Cloudflare R2")]
  GH["GitHub Actions<br/>CI · ARM64 이미지 · 배포"] -- "GHCR + OIDC → SSM" --> EC2
```

- 인바운드 포트 0개: 서버가 Cloudflare로 터널을 열고, 배포·접속은 AWS SSM으로 해요
- main 머지 → 검사 → 이미지 빌드 → 자동 배포, 실패하면 직전 버전으로 돌아가요
- 운영: [런북](docs/ops/RUNBOOK.md) · [배포](docs/ops/DEPLOY.md) · [백업·복원](docs/ops/BACKUP.md) · [서버 만들기](docs/ops/SERVER-SETUP.md)

- 확정된 제품·디자인 결정: [docs/design/DECISIONS.md](docs/design/DECISIONS.md)
- 작업 규칙: [AGENTS.md](AGENTS.md) / 실행 계획: [docs/exec-plans/](docs/exec-plans/README.md)

## 실행 방법

필요한 것: pnpm (Node 26은 `pnpm install` 때 pnpm이 받아요)

```bash
pnpm i        # 의존성 설치
pnpm dev      # http://localhost:3000
pnpm verify   # typecheck + lint + test
```
