# 서버 처음 만들기 (003 3단계)

AWS EC2 한 대에 Docker로 차곡을 띄우고, Cloudflare Tunnel로 `https://<도메인>`에 공개해요. 한 번만 하는 작업이에요. 배포 계획은 [003](../exec-plans/active/003-deploy.md), 이미지·compose는 [DOCKER.md](DOCKER.md).

> 표시: **(사용자)** 는 계정·결제가 필요해서 직접 하는 일이에요. 비밀 값(비밀번호·토큰)은 채팅·이슈·커밋에 붙이지 않아요.

## 순서 한눈에

1. AWS 계정과 예산 알림 (사용자)
2. SSM용 IAM 역할
3. EC2 만들기 (들어오는 포트 0개)
4. Cloudflare 계정·도메인·Tunnel (사용자)
5. GHCR 이미지 공개 확인
6. 서버에서 `.env.prod` 만들고 띄우기
7. 확인

## 1. AWS 계정 (사용자)

1. https://aws.amazon.com 에서 가입하고 **무료 플랜(Free plan)** 을 골라요. 크레딧·기간은 003의 "비용" 절.
2. 루트 계정에 MFA를 켜요 (IAM → 보안 자격 증명).
3. 오른쪽 위 리전을 **아시아 태평양(서울) ap-northeast-2** 로 바꿔요. 아래 작업은 전부 서울 리전이에요.
4. Billing → Budgets → 예산 만들기: 월 USD 5, 80%·100%에 이메일 알림. 크레딧이 줄어드는 속도를 알 수 있어요.

## 2. IAM 역할 (SSM 접속용)

SSH 키와 22번 포트 대신 AWS 콘솔의 Session Manager로 접속해요.

1. IAM → 역할 → 역할 생성 → 신뢰할 엔터티: **AWS 서비스 / EC2**
2. 권한 정책: `AmazonSSMManagedInstanceCore` 하나만
3. 이름: `chagok-ec2-ssm`

## 3. EC2 만들기

EC2 → 인스턴스 시작:

| 항목                         | 값                                                                                 |
| ---------------------------- | ---------------------------------------------------------------------------------- |
| 이름                         | `chagok-prod`                                                                      |
| AMI                          | **Ubuntu Server 24.04 LTS**, 아키텍처 **64비트(Arm)**                              |
| 인스턴스 유형                | `t4g.small`                                                                        |
| 키 페어                      | **키 페어 없이 계속** (SSM으로 접속해요)                                           |
| 네트워크                     | 기본 VPC, **퍼블릭 IP 자동 할당: 활성화** (Tunnel이 밖으로 나가려면 필요해요)      |
| 보안 그룹                    | 새로 만들기 `chagok-no-inbound`, **인바운드 규칙을 전부 삭제** (SSH 규칙도 지워요) |
| 스토리지                     | 20 GiB `gp3`                                                                       |
| 고급 → IAM 인스턴스 프로파일 | `chagok-ec2-ssm`                                                                   |
| 고급 → 메타데이터 버전       | V2만 (기본값)                                                                      |
| 고급 → 사용자 데이터         | [`deploy/ec2-user-data.sh`](../../deploy/ec2-user-data.sh) 내용을 그대로 붙여 넣기 |

시작하고 3~5분 뒤:

- Systems Manager → Fleet Manager에 `chagok-prod`가 **Online** 으로 보이면 SSM 준비 끝이에요.
- EC2 → 인스턴스 → 연결 → **Session Manager** → 연결. 터미널에서 `sudo docker version`, `sudo docker compose version`이 나오면 사용자 데이터가 잘 돈 거예요. 안 나오면 `sudo tail -50 /var/log/cloud-init-output.log`.

## 4. Cloudflare (사용자)

1. https://dash.cloudflare.com 가입 → **Domain Registration → Register Domains** 에서 도메인을 사요. 사면 DNS 영역이 자동으로 생겨요.
2. 그 도메인 → SSL/TLS → Edge Certificates → **Always Use HTTPS** 켜기.
3. **Zero Trust → Networks → Tunnels → Create a tunnel** → `Cloudflared` → 이름 `chagok-prod`.
4. 설치 방법 화면에서 **Docker** 를 고르면 `... --token eyJ...` 명령이 보여요. `eyJ`로 시작하는 **토큰 부분만** 6단계에서 서버에 넣어요. 다른 곳에 저장하지 않아요.
5. Public hostname 추가: 서브도메인 비움(또는 `www`), 도메인 선택, Service **HTTP**, URL **`web:3000`**.

## 5. GHCR 이미지 공개 확인

main에 머지되면 `Images` 워크플로가 이미지를 올려요. 레포가 공개라서 패키지도 **공개로 생겨요** (2026-12-21 로그인 없이 받아지는 것 확인). 혹시 비공개로 바뀌었다면:

1. GitHub → 내 프로필 → **Packages** → `chagok-web` → Package settings → Danger Zone → **Change visibility → Public**
2. `chagok-api`도 똑같이

이미지에는 비밀 값이 없어서 공개해도 돼요. 공개해 두면 서버에 GitHub 토큰을 둘 필요가 없어요.

## 6. 서버에서 띄우기

Session Manager 터미널에서 블록을 **하나씩** 붙여 넣어요. 토큰 입력(②)은 꼭 따로 해요.

① 준비: compose 파일과 `.env.prod` (토큰 빼고)

```bash
sudo -i
cd /opt/chagok
# GitHub → Actions → Images의 main 실행이 성공한 커밋 SHA 전체(40자). compose 파일도 같은 커밋에서 받아요
SHA=<커밋 SHA 40자>
curl -fsSL -o docker-compose.prod.yml "https://raw.githubusercontent.com/dongwook98/chagok/$SHA/docker-compose.prod.yml"

# DB 비밀번호는 서버에서 만들어요
umask 077
cat > .env.prod <<EOF
POSTGRES_USER=chagok
POSTGRES_DB=chagok
POSTGRES_PASSWORD=$(openssl rand -hex 24)
TRUST_PROXY=1
TAG=$SHA
COMPOSE_PROFILES=tunnel
EOF
```

② Tunnel 토큰: 이 줄만 붙여 넣고 Enter → 토큰을 붙여 넣고 Enter (화면·셸 기록에 남지 않아요)

```bash
read -rsp 'Tunnel token: ' t; echo; if [ -n "$t" ]; then echo "TUNNEL_TOKEN=$t" >> /opt/chagok/.env.prod; echo 저장했어요; else echo '토큰이 비었어요. 다시 해요'; fi; unset t
```

③ 띄우기

```bash
cd /opt/chagok
grep -q '^TUNNEL_TOKEN=.' .env.prod || echo 'TUNNEL_TOKEN이 없어요. ②를 다시 해요'
alias dc='docker compose -f docker-compose.prod.yml --env-file .env.prod'
dc pull
dc up -d --no-build
dc ps -a        # migrate Exited (0), db·api·web healthy, cloudflared Up
```

버전을 바꿀 때는 ①처럼 compose 파일과 `TAG`를 **같은 SHA**로 맞춰요. 4단계부터는 자동 배포가 이 일을 맡아요.

## 7. 확인

- [ ] Cloudflare Tunnels 화면에서 `chagok-prod`가 **HEALTHY**
- [ ] `https://<도메인>` 에서 가입 → 매출 → 지출 → 마감 (휴대폰·PC)
- [ ] EC2 보안 그룹 인바운드 규칙 0개
- [ ] 서버의 `.env.prod`는 `-rw-------` (`ls -l /opt/chagok`)
- [ ] 다음 날 Billing에서 크레딧 차감 확인 (T4g 무료 체험 적용 여부도 여기서 봐요)

## 문제 해결

| 증상                      | 확인                                                                                   |
| ------------------------- | -------------------------------------------------------------------------------------- |
| Fleet Manager에 안 보여요 | IAM 인스턴스 프로파일이 붙었는지, 퍼블릭 IP가 있는지 (SSM도 밖으로 나가야 연결돼요)    |
| `dc pull`이 `denied`      | 패키지가 비공개예요(5단계)거나 `TAG`에 해당하는 이미지가 없어요                        |
| Tunnel이 DOWN             | `dc logs cloudflared`. 토큰이 잘렸는지, `COMPOSE_PROFILES=tunnel`인지                  |
| 도메인에서 502            | Public hostname URL이 `web:3000`인지 (`localhost` 아님), `dc ps`에서 web이 healthy인지 |
| 로그인이 바로 풀려요      | `http://`로 접속했어요. Always Use HTTPS를 켜요                                        |
