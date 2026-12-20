# DB 백업과 복원 (003 6단계)

EC2 안의 PostgreSQL을 매일 새벽 4시(KST)에 덤프해서 **Cloudflare R2**에 올려요. 서버와 다른 회사에 두니 EC2가 통째로 사라져도 복구할 수 있어요. R2는 30일 지난 백업을 알아서 지워요.

## 구성

- `backup` 컨테이너 ([`deploy/backup/`](../../deploy/backup/)): `postgres:17-alpine` + aws-cli. db와 같은 버전의 `pg_dump`를 써요
- `backup-loop.sh`: 매일 `BACKUP_HOUR`시에 `backup.sh`를 불러요. 실패해도 컨테이너는 살아 있고 다음 날 다시 해요
- `backup.sh`: `pg_dump -Fc`(압축 포함) → `pg_restore --list`로 파일 검사 → R2 `daily/chagok-YYYYMMDD-HHMMSS.dump`
- `restore-check.sh`: R2 백업을 임시 DB에 복원 → 테이블별 행 수를 운영 DB와 비교 → 임시 DB 삭제 (운영 DB는 읽기만)
- 이미지는 web·api처럼 CI가 arm64로 만들어 GHCR(`chagok-backup:<SHA>`)에 올리고, 자동 배포가 같이 바꿔요
- 서버에서만 켜요: `.env.prod`의 `COMPOSE_PROFILES=tunnel,backup`

## 한 번만 하는 설정 (사용자)

### 1. R2 버킷

Cloudflare 대시보드 → **R2 Object Storage** → (처음이면 R2 구독 시작, 무료 한도 안에서는 0원) → **Create bucket**

- 이름: `chagok-backups`, 위치: Automatic, 저장 클래스: **Standard** (무료 한도는 Standard만)
- 버킷 → Settings → **Object lifecycle rules** → Add rule: 접두사 `daily/`, **30일 후 삭제**
- 버킷 → Settings → **Bucket lock rules** → Add rule: 접두사 `daily/`, **7일 보존**. 서버가 털려 키가 새도 최근 7일 백업은 지울 수 없어요 (30일 삭제 규칙과 같이 써도 돼요)

### 2. R2 API 토큰

R2 → **Manage API tokens** → Create API token

- 권한: **Object Read & Write**, 버킷: **`chagok-backups`만**
- 만들면 `Access Key ID`, `Secret Access Key`, 엔드포인트(`https://<계정ID>.r2.cloudflarestorage.com`)가 나와요. 비밀 키는 이때만 보여요

### 3. 서버 `.env.prod`

SSM 터미널에서 (`sudo -i`, `cd /opt/chagok`). 비밀 키는 화면·기록에 남지 않게 입력만 받아요. **한 줄씩** 붙여 넣어요:

```bash
sed -i 's/^COMPOSE_PROFILES=.*/COMPOSE_PROFILES=tunnel,backup/' .env.prod
printf 'BACKUP_HOUR=4\nR2_BUCKET=chagok-backups\n' >> .env.prod
read -rp 'R2 endpoint (https://...r2.cloudflarestorage.com): ' v; echo "R2_ENDPOINT=$v" >> .env.prod; unset v
read -rp 'R2 Access Key ID: ' v; echo "R2_ACCESS_KEY_ID=$v" >> .env.prod; unset v
read -rsp 'R2 Secret Access Key: ' v; echo; [ -n "$v" ] && echo "R2_SECRET_ACCESS_KEY=$v" >> .env.prod; unset v
```

그다음 띄우고 바로 한 번 백업해 봐요 (`dc`는 [SERVER-SETUP](SERVER-SETUP.md) 6단계의 alias):

```bash
dc pull backup && dc up -d --no-build backup
dc run --rm backup backup.sh          # [backup] 올렸어요: daily/... 가 나오면 성공
dc logs backup | tail -3              # 다음 백업: 내일 04:00
```

## 복원 리허설 (설정 직후 한 번, 그 뒤 분기마다)

백업은 **복원해 봐야** 믿을 수 있어요. 운영 DB를 건드리지 않고 확인해요.

```bash
dc run --rm backup restore-check.sh                 # 가장 최근 백업
dc run --rm backup restore-check.sh daily/chagok-20270101-040000.dump
```

테이블마다 `백업 수 / 지금 운영 DB 수`가 나와요. 백업 뒤에 생긴 데이터만큼 운영 쪽이 클 수 있어요. 0이 아니고 비슷하면 정상이에요. 결과는 아래 기록에 남겨요.

| 날짜 | 백업 파일 | 결과 | 한 사람 |
| ---- | --------- | ---- | ------- |
|      |           |      |         |

## 진짜로 복원하기 (장애 때)

운영 DB를 백업 시점으로 **덮어써요**. 그 뒤에 들어온 데이터는 사라져요.

```bash
cd /opt/chagok
dc stop web api                                     # 쓰기 멈춤
# public 스키마를 통째로 비우고 복원해요. --clean은 덤프에 있는 것만 지워서, 백업 뒤에 생긴 테이블이 남아 migrate가 실패해요
dc run --rm backup sh -c '
  aws s3 cp "s3://$R2_BUCKET/daily/<파일 이름>" /tmp/r.dump --endpoint-url "$R2_ENDPOINT" &&
  psql -v ON_ERROR_STOP=1 -c "DROP SCHEMA public CASCADE; CREATE SCHEMA public;" &&
  pg_restore --no-owner --no-privileges --exit-on-error -d "$PGDATABASE" /tmp/r.dump'
dc up -d --no-build --wait                          # migrate가 다시 돌아 스키마를 맞춰요
```

EC2가 통째로 사라졌다면: [SERVER-SETUP](SERVER-SETUP.md)으로 새 서버를 만들고 `.env.prod`(R2 값 포함)를 다시 채운 뒤, 위 명령으로 복원해요.

## 로컬에서 확인하기

R2 대신 S3 호환 테스트 서버(adobe/s3mock)로 똑같이 돌려볼 수 있어요 (이 PR에서 그렇게 검증했어요). [DOCKER.md](DOCKER.md)대로 web·api·db를 띄운 뒤:

```bash
export R2_ENDPOINT=http://s3:9090 R2_BUCKET=test R2_ACCESS_KEY_ID=x R2_SECRET_ACCESS_KEY=y
docker run -d --name s3 --network chagok-prod_default -e COM_ADOBE_TESTING_S3MOCK_STORE_INITIAL_BUCKETS=test adobe/s3mock
dc --profile backup build backup
dc --profile backup run --rm --no-deps backup backup.sh
dc --profile backup run --rm --no-deps backup restore-check.sh
docker rm -f s3
```

WSL에서 Windows 폴더(`/mnt/c`)로 빌드하면 빌드 컨텍스트 전송이 아주 느려요. 그래서 backup 이미지는 레포 루트가 아니라 `deploy/backup` 폴더만 컨텍스트로 써요.

## 문제 해결

| 증상                                | 확인                                                                       |
| ----------------------------------- | -------------------------------------------------------------------------- |
| `R2_ENDPOINT가 필요해요`            | `.env.prod`에 R2 값이 있는지, `COMPOSE_PROFILES`에 `backup`이 있는지       |
| `AccessDenied` / `InvalidAccessKey` | 토큰 권한이 Object Read & Write인지, 버킷이 `chagok-backups`인지           |
| `pg_dump: server version mismatch`  | db와 backup 이미지의 PostgreSQL 메이저 버전이 같아야 해요 (둘 다 17)       |
| 백업 시간이 이상해요                | 컨테이너 `TZ=Asia/Seoul`이에요. `dc logs backup`의 "다음 백업" 시각을 봐요 |
