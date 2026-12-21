# 운영 런북

서버가 떠 있는 뒤에 보는 문서예요. 처음 만들기는 [SERVER-SETUP](SERVER-SETUP.md), 자동 배포 설정은 [DEPLOY](DEPLOY.md), 백업 설정은 [BACKUP](BACKUP.md)이에요.

## 한눈에

```mermaid
flowchart LR
  U["사용자 브라우저"] -- HTTPS --> CF["Cloudflare<br/>DNS · HTTPS"]
  CF -- "Tunnel (서버가 밖으로 연결)" --> CFD
  subgraph EC2["EC2 t4g.small · docker compose (/opt/chagok)"]
    CFD["cloudflared"] --> WEB["web :3000<br/>Next standalone"]
    WEB -- "/api/v1 rewrites" --> API["api :4001<br/>NestJS"]
    API --> DB[("db<br/>PostgreSQL 17")]
    BK["backup<br/>매일 04:00 KST"] --> DB
  end
  BK -- "pg_dump" --> R2[("R2<br/>chagok-backups")]
  GH["GitHub Actions"] -- "OIDC → SSM send-command" --> EC2
  GHCR[("GHCR 이미지")] -. pull .-> EC2
```

| 무엇          | 어디                                                                            |
| ------------- | ------------------------------------------------------------------------------- |
| 서버 접속     | AWS 콘솔 → EC2 → 인스턴스 → 연결 → **Session Manager** (SSH 포트 없음)          |
| 작업 폴더     | `/opt/chagok` (`docker-compose.prod.yml`, `.env.prod`, `.deploy.lock`)          |
| 비밀 값       | 서버의 `/opt/chagok/.env.prod`에만 있어요. 레포·채팅·이슈에 붙여 넣지 않아요    |
| 지금 버전     | `.env.prod`의 `TAG` (= 커밋 SHA)                                                |
| 이미지        | `ghcr.io/dongwook98/chagok-{web,api,backup}:<SHA>`                              |
| 가동률 감시   | UptimeRobot (아래 "감시와 알림")                                                |
| 백업 하트비트 | Healthchecks.io (아래 "감시와 알림")                                            |
| 컨테이너 로그 | 컨테이너마다 10MB × 3개까지 남고 오래된 건 지워져요 (`/etc/docker/daemon.json`) |

접속하면 먼저 이렇게 해요. 아래 명령은 모두 이 상태를 가정해요.

```bash
sudo -i
cd /opt/chagok
alias dc='docker compose -f docker-compose.prod.yml --env-file .env.prod'
```

## 감시와 알림 (한 번만 설정, 사용자)

둘 다 무료 플랜으로 충분해요. 알림은 이메일로 받아요. 계정은 사용자가 만들어요.

### 1. 가동률 감시: UptimeRobot

UptimeRobot → Add New Monitor를 두 개 만들어요. 간격은 5분이에요.

| 이름          | 종류    | 주소                             | 조건                             |
| ------------- | ------- | -------------------------------- | -------------------------------- |
| chagok-web    | HTTP(s) | `https://<도메인>/login`         | 200 응답                         |
| chagok-health | Keyword | `https://<도메인>/api/v1/health` | 키워드 `"ok":true`가 있으면 정상 |

- `/api/v1/health`는 web → api → DB까지 거쳐요. 셋 중 하나라도 죽으면 실패해요 (api가 `SELECT 1`을 해요).
- `chagok-web`만 실패하면 web이나 Tunnel 문제, `chagok-health`만 실패하면 api나 DB 문제예요.
- 알림이 오면 아래 "장애 대응"으로 가요.

### 2. 백업 하트비트: Healthchecks.io

백업이 **조용히 멈추는 것**을 잡아요. 백업이 성공할 때마다 주소를 한 번 부르고, 하루 넘게 안 부르면 메일이 와요.

1. Healthchecks.io → New check → 이름 `chagok-backup`, Period **1 day**, Grace **2 hours**
2. 서버에서 주소를 `.env.prod`에 넣어요. 이 주소를 아는 사람은 누구나 "성공"을 보낼 수 있어서 비밀 값처럼 다뤄요.

```bash
read -rsp 'Heartbeat URL: ' u; echo; if [ -n "$u" ]; then echo "BACKUP_HEARTBEAT_URL=$u" >> /opt/chagok/.env.prod; echo 저장했어요; fi; unset u
```

3. 백업 컨테이너를 다시 띄우고, 손으로 한 번 돌려서 Healthchecks.io가 초록색이 되는지 봐요.

```bash
dc up -d --no-build backup
dc run --rm backup backup.sh
```

## 배포와 되돌리기

- 배포: main에 머지하면 끝이에요. Actions → **Deploy**가 초록색이면 서버에 올라간 거예요. 자세히는 [DEPLOY](DEPLOY.md).
- 되돌리기: Actions → **Deploy** → Run workflow → 되돌릴 커밋 SHA(40자). Images가 성공했던 main 커밋이어야 해요.
- 배포 중 실패하면 `deploy.sh`가 직전 버전으로 알아서 돌아가요. Deploy가 빨간색이면 로그 마지막 줄을 봐요.
- DB 마이그레이션은 되돌리지 않아요. 그래서 마이그레이션은 이전 코드와도 맞게 만들어요 ([DEPLOY](DEPLOY.md#db-마이그레이션은-되돌리지-않아요)).

## 로그와 상태 보기

| 보고 싶은 것      | 명령                                                   |
| ----------------- | ------------------------------------------------------ |
| 컨테이너 상태     | `dc ps -a` (migrate는 `Exited (0)`이 정상)             |
| api 로그 (실시간) | `dc logs -f --tail=200 api`                            |
| 최근 1시간 오류만 | `dc logs --since 1h api web \| grep -iE 'error\|warn'` |
| 배포·마이그레이션 | `dc logs migrate`                                      |
| Tunnel            | `dc logs --tail=50 cloudflared`                        |
| 백업              | `dc logs --tail=50 backup`                             |
| 데모 초기화       | `dc logs api \| grep 데모`                             |
| 메모리·CPU        | `docker stats --no-stream`, `free -h`                  |
| 디스크            | `df -h /`, `docker system df`                          |
| 지금 버전         | `grep '^TAG=' .env.prod`                               |

로그에는 비밀번호·토큰·세션 값이 남지 않게 만들었어요. 그래도 로그를 이슈나 채팅에 붙일 때는 한 번 훑어봐요.

## 장애 대응

알림을 받으면 위에서부터 봐요.

| 증상                                      | 먼저 볼 것                                             | 보통 이렇게 해요                                                                                |
| ----------------------------------------- | ------------------------------------------------------ | ----------------------------------------------------------------------------------------------- |
| 둘 다 실패, Cloudflare 오류 화면(1033 등) | Cloudflare Zero Trust → Tunnels에서 `chagok-prod` 상태 | DOWN이면 `dc logs cloudflared`. 서버 자체가 꺼졌으면 EC2 콘솔에서 인스턴스 상태 확인 → 시작     |
| 둘 다 실패, 502                           | `dc ps -a`에서 web 상태                                | `dc up -d --no-build web`                                                                       |
| `chagok-health`만 실패                    | `dc ps -a`, `dc logs --tail=100 api db`                | api가 죽었으면 `dc up -d --no-build api`. DB면 아래 "디스크"부터                                |
| 방금 배포한 뒤부터 이상해요               | Actions → Deploy의 마지막 실행                         | 직전 SHA로 되돌리기 (위 "배포와 되돌리기")                                                      |
| 디스크가 가득 찼어요                      | `df -h /`, `docker system df`                          | `docker image prune -af` (쓰는 이미지는 남아요). 그래도 부족하면 EBS 크기 늘리기                |
| 메모리 부족 (컨테이너가 계속 재시작)      | `docker stats --no-stream`, `dmesg -T \| grep -i oom`  | 스왑 확인 `swapon --show`. 계속되면 003 "전환 기준"의 인스턴스 키우기                           |
| 백업 하트비트 메일                        | `dc logs --tail=50 backup`                             | R2 토큰 만료·권한이면 [BACKUP](BACKUP.md) 2번으로 새 토큰. 손으로 `backup.sh` 한 번 돌려서 확인 |
| 데이터가 망가졌어요                       | 언제부터인지, 마지막 정상 백업이 언제인지              | [BACKUP "진짜로 복원하기"](BACKUP.md#진짜로-복원하기-장애-때)                                   |

서버를 다시 시작해도 컨테이너는 `restart: unless-stopped`라서 저절로 떠요.

## 복원

- 실제 복원 절차: [BACKUP "진짜로 복원하기"](BACKUP.md#진짜로-복원하기-장애-때)
- 리허설(분기마다): [BACKUP "복원 리허설"](BACKUP.md#복원-리허설-설정-직후-한-번-그-뒤-분기마다). 결과는 그 문서의 기록 표에 남겨요.

## 정기 점검

| 언제                 | 할 일                                                                                                 |
| -------------------- | ----------------------------------------------------------------------------------------------------- |
| 매주                 | UptimeRobot 가동률, Healthchecks.io가 초록색인지                                                      |
| 매달                 | AWS Billing에서 크레딧 남은 양과 이번 달 차감액, `df -h /`                                            |
| 분기마다             | 복원 리허설, `cloudflare/cloudflared` 이미지 태그 올리기(compose), Ubuntu 보안 업데이트 `apt upgrade` |
| 크레딧 종료 한 달 전 | 003 계획의 "전환 기준"대로 옮길 곳 정하기                                                             |

## 비밀 값 바꾸기

모두 서버에서 `read -rsp`로 넣어요 (화면·셸 기록에 남지 않아요). 바꾼 뒤 해당 컨테이너만 다시 띄워요.

| 값                     | 새로 받는 곳                                       | 바꾼 뒤                           |
| ---------------------- | -------------------------------------------------- | --------------------------------- |
| `TUNNEL_TOKEN`         | Cloudflare → Tunnels → `chagok-prod` → 토큰 재발급 | `dc up -d --no-build cloudflared` |
| `R2_*` 키              | Cloudflare R2 → API 토큰 새로 만들고 옛 토큰 삭제  | `dc up -d --no-build backup`      |
| `BACKUP_HEARTBEAT_URL` | Healthchecks.io → check → Settings → 새 주소       | `dc up -d --no-build backup`      |

`.env.prod`에서 옛 줄은 `sed -i '/^TUNNEL_TOKEN=/d' .env.prod`처럼 지우고 새 줄을 넣어요. `POSTGRES_PASSWORD`는 DB 안의 비밀번호도 같이 바꿔야 해서 필요할 때만 따로 해요.
