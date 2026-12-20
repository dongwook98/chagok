# syntax=docker/dockerfile:1
# 차곡 web 운영 이미지 (Next standalone). 빌드 컨텍스트는 레포 루트예요:
#   docker build -f apps/web/Dockerfile -t chagok-web .
# 멀티 아키텍처(amd64·arm64)는 buildx가 각 아키텍처에서 설치해서, 호스트 바이너리를 복사하지 않아요.

# alpine(musl)을 써요: 이미지가 작고, Next(SWC·sharp)가 musl 빌드를 제공해요.
FROM node:26-alpine AS base
# Node 25부터 corepack이 기본 포함이 아니라서 pnpm을 직접 설치해요 (루트 package.json의 packageManager와 같은 버전)
RUN npm install -g pnpm@12.29.0
WORKDIR /repo

# 1) 의존성: web이 쓰는 워크스페이스만 설치해요 (매니페스트만 복사해서 소스가 바뀌어도 캐시가 남아요)
FROM base AS deps
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY apps/web/package.json apps/web/
COPY packages/contracts/package.json packages/contracts/
COPY packages/domain/package.json packages/domain/
RUN --mount=type=cache,target=/root/.local/share/pnpm/store \
    pnpm install --frozen-lockfile --filter "@chagok/web..."

# 2) 빌드
FROM deps AS build
COPY tsconfig.base.json ./
COPY packages packages
COPY apps/web apps/web
# next.config.ts의 rewrites는 빌드할 때 routes-manifest에 굳어요. 그래서 api 주소는 빌드 인자예요.
# compose 네트워크 안의 서비스 이름(api)이 기본값이에요.
ARG API_ORIGIN=http://api:4001
ENV API_ORIGIN=${API_ORIGIN} NEXT_TELEMETRY_DISABLED=1
RUN pnpm --filter @chagok/web build

# 3) 실행: standalone 결과물만 담아요
FROM node:26-alpine AS runner
ENV NODE_ENV=production NEXT_TELEMETRY_DISABLED=1 PORT=3000 HOSTNAME=0.0.0.0
WORKDIR /repo
# standalone은 outputFileTracingRoot(레포 루트) 기준 경로를 유지해서 server.js는 apps/web 아래에 있어요
COPY --from=build --chown=node:node /repo/apps/web/.next/standalone ./
COPY --from=build --chown=node:node /repo/apps/web/.next/static apps/web/.next/static
COPY --from=build --chown=node:node /repo/apps/web/public apps/web/public
USER node
EXPOSE 3000
HEALTHCHECK --interval=15s --timeout=3s --start-period=10s --retries=5 \
  CMD wget -q -O /dev/null http://127.0.0.1:3000/login || exit 1
CMD ["node", "apps/web/server.js"]
