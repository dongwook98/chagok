# syntax=docker/dockerfile:1
# 차곡 api 운영 이미지 (NestJS). 빌드 컨텍스트는 레포 루트예요:
#   docker build -f apps/api/Dockerfile -t chagok-api .
# 같은 이미지로 migrate 서비스도 돌려요 (command: prisma migrate deploy).
# 멀티 아키텍처(amd64·arm64)는 buildx가 각 아키텍처에서 설치해서, 호스트 바이너리를 복사하지 않아요.

# alpine(musl)을 써요. prisma schema-engine·swc 모두 musl 빌드가 있고, 런타임에 openssl만 있으면 돼요.
FROM node:26-alpine AS base
# Node 25부터 corepack이 기본 포함이 아니라서 pnpm을 직접 설치해요 (루트 package.json의 packageManager와 같은 버전)
RUN npm install -g pnpm@12.29.0
RUN apk add --no-cache openssl
WORKDIR /repo

# 1) 의존성 (api가 쓰는 워크스페이스만)
FROM base AS deps
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY apps/api/package.json apps/api/
COPY packages/contracts/package.json packages/contracts/
COPY packages/domain/package.json packages/domain/
RUN --mount=type=cache,target=/root/.local/share/pnpm/store \
    pnpm install --frozen-lockfile --filter "@chagok/api..."

# 2) 빌드: prisma generate + nest build (@chagok/*는 번들에 들어가고 나머지는 런타임에 require해요)
FROM deps AS build
COPY tsconfig.base.json ./
COPY packages packages
COPY apps/api apps/api
RUN pnpm --filter @chagok/api build
# 운영에 필요한 의존성만 /out에 모아요 (devDependencies 제외)
RUN pnpm --filter @chagok/api deploy --prod /out

# 3) 실행
FROM node:26-alpine AS runner
# prisma schema-engine(migrate deploy)이 libssl을 써요
RUN apk add --no-cache openssl
ENV NODE_ENV=production
WORKDIR /app
COPY --from=build --chown=node:node /out/node_modules ./node_modules
COPY --from=build --chown=node:node /repo/apps/api/dist ./dist
# migrate 서비스용: prisma는 devDependency라 deploy --prod에 빠져요.
# 개발 의존성 전체(vitest·webpack …)를 넣는 대신 prisma CLI만 /opt/prisma에 따로 설치해요.
# 버전과 전이 의존성은 apps/api/docker/prisma-cli의 package-lock.json으로 고정해요 (npm ci).
# prisma.config.ts가 `prisma/config`를 import해서 설정·스키마·마이그레이션도 같은 폴더에 둬요 (실행: working_dir /opt/prisma).
WORKDIR /opt/prisma
COPY apps/api/docker/prisma-cli/package.json apps/api/docker/prisma-cli/package-lock.json ./
RUN npm ci --omit=dev --no-audit --no-fund && chown -R node:node /opt/prisma
WORKDIR /app
COPY --chown=node:node apps/api/prisma /opt/prisma/prisma
COPY --chown=node:node apps/api/prisma.config.ts /opt/prisma/
ENV PATH=/opt/prisma/node_modules/.bin:$PATH
USER node
ENV API_PORT=4001
EXPOSE 4001
HEALTHCHECK --interval=15s --timeout=3s --start-period=10s --retries=5 \
  CMD wget -q -O /dev/null "http://127.0.0.1:${API_PORT}/api/v1/health" || exit 1
CMD ["node", "dist/main.js"]
