# tests/parity — 목업 ↔ 실제 api 동등성 테스트

화면은 목업 서버(MSW 핸들러, `apps/web/src/shared/mocks`)를 기준으로 만들었어요. 이 테스트는 **같은 요청을 같은 순서로** 목업과 실제 api(NestJS)에 보내서 응답이 같은지 자동으로 확인해요. 목업이 기준이라 어긋나면 원칙적으로 api를 고쳐요 (API-SPEC이 api 쪽이 맞다고 하면 목업을 고쳐요).

## 실행

```bash
pnpm db:up                                # PostgreSQL (apps/api/.env의 TEST_DATABASE_URL, 이름이 _test로 끝나야 해요)
pnpm --filter @chagok/api build           # 빌드된 api(apps/api/dist/main.js)를 띄워요
pnpm test:parity                          # 약 10초
```

- `pnpm verify`에는 없어요 (api 빌드 산출물과 DB가 필요해서). `pnpm verify:full`(빌드 뒤)과 CI가 돌려요.
- 같은 서버·DB 상태를 이어 쓰는 시나리오라서 파일을 이름순으로 돌려요 (`01-reads` → `02-errors` → `03-writes` → `04-edges` → `05-demo` → `05-rate-limit` → `06-signup`). 새 시나리오는 상태를 바꾸는 정도에 맞는 번호로 추가해요.
- `PARITY_LOG=<파일> pnpm test:parity`: 요청마다 두 서버의 상태 코드를 한 줄씩 적어 줘요.
- 테스트가 끝나면 두 서버를 모두 끝내요. 테스트 DB의 데모 계정은 다음 실행 때 시드가 지우고 다시 만들어요.

## 어떻게 도는지

`src/global-setup.ts`가 먼저 준비해요.

1. `TEST_DATABASE_URL`을 읽고, DB 이름이 `_test`로 끝나는지 확인해요 (아니면 멈춰요: 시드가 데모 계정을 지워요).
2. 그 DB에 `prisma migrate deploy` → 데모 시드(`apps/api/scripts/seed.ts`, 목업과 같은 `createSeedDb`).
3. 목업(`apps/web/scripts/mock-api.ts`, 지연 없이)과 빌드된 api를 빈 포트로 띄우고 `/health`가 열릴 때까지 기다려요. api는 둘이에요: 일반 api(`DEMO_ENABLED` 없음)와 둘러보기를 켠 api(`DEMO_ENABLED=1`, 같은 DB). 켜면 데모 계정이 읽기 전용이라서, 그 계정으로 쓰기를 하는 시나리오는 일반 api를 쓰고 `05-demo`만 둘러보기 api를 써요 (`injectDemoOrigins`).

시나리오는 `Parity.call(...)`(`src/harness.ts`)로 두 서버에 같은 요청을 보내요. 서버마다 달라지는 id는 `capture`로 저장하고 경로·본문에 `{변수}`로 써요.

## 비교 규칙

- 상태 코드가 같아야 해요.
- 오류면 `error.code`·`message`·`details[].path`·`details[].message`가 모두 같아야 해요.
- 성공이면 본문을 정규화한 뒤 deep-equal이에요 (`src/normalize.ts`). 정규화는 서버마다 달라질 수밖에 없는 것만 바꿔요:
  - id(키 `id`·`*Id`, 값이 날짜가 아닐 때): 시드에 있던 id는 `demo_` 접두사와 운영 기록 자릿수 맞춤(`a_00012`)을 빼고 그대로 비교하고, 새로 생긴 id(사용자·매장 포함)는 처음 나온 순서대로 `<id:1>`, `<id:2>` …
  - 시각(`createdAt`·`updatedAt`·`closedAt`·`reopenedAt` 등): `<timestamp>`
  - `nextCursor`: 있는지 없는지만 (`<cursor>` / `null`)
  - 날짜(YYYY-MM-DD)·금액·수량·`summary` 문구는 그대로 비교해요.
- 쿠키(`cookies: true`)는 이름과 속성만 비교해요 (값, `Expires`는 제외).
- 목업은 새 id를 `최대 번호 + 1`로 매겨서, 가장 최근에 만든 것을 지운 뒤 또 만들면 같은 id를 다시 써요 (api는 매번 새 id). 시나리오에서 지울 때는 더 최근에 만든 것이 남아 있는 걸 지워요.

## 허용 목록 (의도된 차이)

`src/allowlist.ts`. 조용히 무시하지 않고 **이유**와 **각 서버가 보여야 하는 모습**(상태·오류 코드)을 적어요. 테스트는 두 서버가 정확히 그 모습일 때만 통과해서, 어느 쪽이든 바뀌면 다시 보게 돼요. 새 항목은 "목업이 기준이니 api를 고칠 수 없는가"를 먼저 따져 보고 추가해요.

## 단위 테스트

`src/normalize.test.ts`(정규화)는 서버 없이 도는 `pnpm test`(→ `pnpm verify`)에 포함돼요.
