# 로컬에서 운영 이미지 띄우기

운영과 같은 이미지(web·api)와 `docker-compose.prod.yml`을 내 컴퓨터에서 확인하는 방법이에요. 배포 계획은 [003](../exec-plans/active/003-deploy.md).

## 구성

- `db` postgres:17-alpine (볼륨 `pgdata`, 밖에 포트를 열지 않아요)
- `migrate` api 이미지로 `prisma migrate deploy`를 한 번 돌리고 끝나요. api는 이게 성공해야 떠요
- `api` NestJS (4001, 밖에 포트를 열지 않아요)
- `web` Next standalone (3000). 밖에 여는 건 `127.0.0.1:3000` 하나예요. `/api/v1`은 Next rewrites가 `http://api:4001`로 넘겨요

## 띄우기

```bash
cp .env.prod.example .env.prod          # POSTGRES_PASSWORD를 바꿔요 (DATABASE_URL은 compose가 만들어요)
docker compose -f docker-compose.prod.yml --env-file .env.prod up -d --build
docker compose -f docker-compose.prod.yml --env-file .env.prod ps -a   # migrate는 Exited (0)이 정상
```

http://localhost:3000 에서 가입 → 매출 → 마감을 해봐요. 로그만 볼 때는 `logs -f api`.

## 확인하기 (브라우저 없이)

```bash
curl -s http://localhost:3000/api/v1/health            # {"ok":true,...}
curl -s -c jar -H 'Content-Type: application/json' http://localhost:3000/api/v1/auth/signup \
  -d '{"email":"a@b.com","password":"pass1234!","storeName":"테스트 카페","businessType":"cafe"}'
```

개발 시드(`pnpm db:seed`)는 운영 DB에 넣지 않아요. 데모 데이터는 7단계에서 따로 다뤄요.

## 내리기

```bash
docker compose -f docker-compose.prod.yml --env-file .env.prod down       # 데이터는 남아요
docker compose -f docker-compose.prod.yml --env-file .env.prod down -v    # 볼륨(DB)까지 지워요
```

## CI가 만드는 이미지 (GHCR)

`.github/workflows/images.yml`이 ARM 러너(`ubuntu-24.04-arm`)에서 `linux/arm64` 이미지를 빌드해요. 서버(EC2 t4g)와 같은 아키텍처예요.

- PR: 빌드만 해요 (Dockerfile이 깨졌는지 확인, push 없음)
- main은 커밋마다 따로 실행해서 머지된 커밋마다 SHA 태그가 생겨요. 그래도 되돌릴 땐 GHCR에 그 태그가 있는지 먼저 봐요
- main push: `ghcr.io/dongwook98/chagok-web`, `chagok-api`에 push. 태그는 **커밋 SHA 전체**(배포·되돌리기 기준)와 `main`(가장 최근)
- 서버에서 특정 커밋으로 띄우기: `.env.prod`의 `TAG=<커밋 SHA>` → `pull` → `up -d --no-build`
- 첫 push 뒤 GHCR 패키지는 비공개라서 3단계에서 **공개로 바꿔요**(이미지에 비밀 값이 없어서 괜찮아요). 그러면 서버에 GHCR 로그인 토큰을 둘 필요가 없어요
- migrate용 prisma CLI는 `apps/api/docker/prisma-cli`의 lockfile로 고정해요. api의 prisma를 올리면 그 폴더에서 `npm install prisma@<버전> --package-lock-only`도 같이 해요. 폴더의 `.npmrc`(`save-exact=true`)가 `^` 없이 정확한 버전으로 적고, CI가 버전 불일치를 막아요

## 알아둘 것

- 세션 쿠키는 `NODE_ENV=production`이라 `secure`예요. `http://localhost`는 브라우저가 안전한 출처로 봐서 동작해요. 다른 주소(IP 등)로 http 접속하면 쿠키가 버려져 로그인이 안 돼요. 운영은 HTTPS(Cloudflare)라 문제없어요.
- `API_ORIGIN`은 web 이미지를 **빌드할 때** rewrites에 굳어요. 주소를 바꾸려면 `--build`(또는 `build --build-arg API_ORIGIN=...`)로 다시 빌드해요.
- `AUTH_DEMO_SESSION`은 운영에서 설정하지 않아요 (쿠키가 없으면 로그아웃 상태).
- 이미지 안에는 비밀 값이 없어요. 비밀은 `.env.prod`에서 실행할 때만 들어가요.
- api 이미지에는 prisma CLI가 따로 들어 있어요(`/opt/prisma`, migrate 서비스용). 그래서 web보다 훨씬 커요.

## 문제 해결

| 증상                                       | 확인                                                                                                                   |
| ------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------- |
| `POSTGRES_PASSWORD가 필요해요`             | `--env-file .env.prod`를 빼먹었거나 값이 비었어요                                                                      |
| migrate가 `password authentication failed` | 볼륨을 만든 뒤 비밀번호를 바꿨어요. `down -v`로 볼륨을 지우고 다시 띄워요 (운영에선 DB 안에서 비밀번호를 바꿔요)       |
| web이 `unhealthy`                          | `logs web`. api가 먼저 healthy여야 떠요 (`logs api`, `logs migrate`)                                                   |
| 가입은 되는데 로그인 풀림                  | http가 아닌 곳에서 접속 중이에요 (위 "알아둘 것" 첫 항목)                                                              |
| 포트 3000이 이미 쓰여요                    | `pnpm dev`를 끄거나 compose의 `ports`를 바꿔요                                                                         |
| 처음 빌드 때 `migrate ... denied`          | 무시해도 돼요. migrate는 api와 같은 이미지라 빌드 설정이 없어 GHCR에서 먼저 받아 보려다 실패하고, api 빌드 결과를 써요 |
