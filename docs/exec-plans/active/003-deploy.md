# 003 — 배포 (M3: AWS EC2 + Docker + Cloudflare)

> 상태: **진행 중** (2026-12-21 시작). 결정은 아래 "결정" 절.

## 목표

차곡을 실제 주소로 공개해요. 사장님이 쓸 수 있고, 포트폴리오 링크로도 언제든 열려야 해요.

- 성공 기준: `https://<도메인>`에서 가입 → 매출 입력 → 마감까지 실제로 동작하고, main에 머지하면 사람 손 없이 배포돼요.
- 로그인은 이메일만 써요. 카카오 로그인은 이번 계획에서 빼요 (PRD 비목표 유지).
- 차별화 기능([004](004-insights.md))은 이 계획이 끝난 뒤에 시작해요.

## 구성

```
사용자 → Cloudflare (DNS · HTTPS · 프록시)
           │ Tunnel (EC2가 바깥으로 먼저 연결, 들어오는 포트 없음)
           ▼
         EC2 한 대 · docker compose (docker-compose.prod.yml)
           ├ cloudflared  → web
           ├ web    Next.js standalone (3000) → /api/v1 rewrites → api
           ├ api    NestJS (4001)
           ├ db     postgres:17 (볼륨, 외부 비공개)
           └ backup 매일 새벽 pg_dump → gzip → Cloudflare R2 (30일 보관)

GitHub Actions: main 머지 → web·api 이미지 빌드 → 레지스트리(GHCR) push
               → EC2에 배포 명령 → pull → prisma migrate deploy → 컨테이너 교체
```

| 항목       | 결정                                                                                                                        |
| ---------- | --------------------------------------------------------------------------------------------------------------------------- |
| 서버       | AWS EC2 한 대(ARM `t4g.small` 정도, 서울 리전). 신규 계정 무료 플랜 크레딧으로 운영해요                                     |
| 실행       | Docker + docker compose. 로컬 `docker-compose.yml`과 같은 `postgres:17`                                                     |
| 이미지     | GitHub Actions에서 빌드해요(EC2 2GB에서 Next 빌드는 메모리가 모자라요). 태그는 커밋 SHA, 되돌릴 때 이전 태그로              |
| 레지스트리 | GHCR. 컨테이너 이미지 저장·전송은 현재 무료예요(아래 "비용"). 유료로 바뀌면 ECR로 옮겨요                                    |
| 앞단       | Cloudflare: 도메인(Cloudflare Registrar), DNS, HTTPS, Tunnel. EC2 보안 그룹 인바운드는 전부 닫고 접속은 SSM Session Manager |
| 백업       | R2(S3 호환, 무료 10GB). 수명 규칙으로 30일 지난 백업 삭제. 서버와 다른 회사라 EC2가 통째로 사라져도 복구 가능               |
| 모니터링   | 외부 가동률 체크(UptimeRobot 등 무료)로 `/api/v1/health`와 첫 화면을 보고, 장애 알림을 받아요                               |
| 데모       | "가입 없이 둘러보기": 시드 데이터가 든 읽기 전용 데모 계정, 매일 초기화                                                     |
| 비밀 값    | `.env.prod`는 EC2에만(레포 제외). GitHub Actions 비밀 값은 레지스트리·배포 권한만. 세션·DB 비밀번호는 서버에서 생성         |

## 비용 (0단계 확인, 2026-12-21)

공식 문서 기준이에요. 요금은 바뀔 수 있어서 3단계에서 서버를 만든 뒤 **첫 달 청구서(Billing 콘솔)**로 다시 확인해요.

| 항목               | 확인한 내용                                                                                                                                                                           | 출처                                                                                                   |
| ------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------ |
| AWS 무료 플랜      | 가입 크레딧 USD 100 + 활동 보상 최대 USD 100. "계정 생성일로부터 6개월 또는 크레딧 소진 중 먼저 오는 때"에 끝나요. 무료 플랜에선 한도를 넘을 수 없어요(초과 과금 대신 제한)           | [EC2 Free Tier usage](https://docs.aws.amazon.com/AWSEC2/latest/UserGuide/ec2-free-tier-usage.html)    |
| 무료 대상 인스턴스 | `t3.micro` `t3.small` `t4g.micro` **`t4g.small`** `t8i.*` `t9g.*` `c7i-flex.large` `m7i-flex.large`, EBS `gp3` 포함                                                                   | 같은 문서                                                                                              |
| t4g.small 요금     | 서울 온디맨드 시간당 약 USD 0.021 (월 약 USD 15). 제3자 집계값이라 콘솔에서 재확인                                                                                                    | [cloudprice](https://cloudprice.net/aws/ec2/instances/t4g.small)                                       |
| T4g 무료 체험      | EC2 FAQ: 2027-12-31까지 모든 고객에게 t4g.small 월 750시간 무료. **원문을 직접 확인하지 못했고, 신규 무료 플랜 계정에도 크레딧과 별개로 적용되는지 불명확**해요 → 첫 달 청구서로 확인 | [EC2 FAQs](https://aws.amazon.com/ec2/faqs/)                                                           |
| 그 밖의 AWS        | 퍼블릭 IPv4 시간당 USD 0.005(월 약 3.6, Tunnel이 바깥으로 나가려면 필요. NAT 게이트웨이보다 훨씬 싸요), EBS gp3 20GB 월 약 2                                                          | AWS 요금 페이지                                                                                        |
| GHCR               | 컨테이너 이미지 저장·전송은 "현재 무료", 바뀌면 최소 한 달 전에 알려줘요. 레포는 공개예요                                                                                             | [GitHub Packages billing](https://docs.github.com/en/billing/concepts/product-billing/github-packages) |
| Cloudflare R2      | 매달 저장 10GB, Class A(쓰기) 100만 회, Class B(읽기) 1,000만 회 무료, 내려받기(egress) 무료. Standard 저장소만 해당                                                                  | [R2 pricing](https://developers.cloudflare.com/r2/pricing/)                                            |
| Cloudflare Tunnel  | 이름 있는 터널은 무료 플랜에서 사용 가능. 무료 플랜 전용 한도는 공식 문서에서 찾지 못했어요. 임시 터널(TryCloudflare)은 운영용이 아니라서 쓰지 않아요                                 | [Tunnel docs](https://developers.cloudflare.com/cloudflare-one/networks/connectors/cloudflare-tunnel/) |
| 도메인             | Cloudflare Registrar 원가, `.com` 기준 연 약 USD 10~15                                                                                                                                | Cloudflare Registrar                                                                                   |

**예상**: 크레딧이 남아 있는 동안 현금 지출은 도메인뿐이에요. 크레딧 차감은 월 약 USD 20(T4g 체험이 적용되면 약 USD 6)이라 가입 크레딧 USD 100만이면 약 5개월이고, 활동 보상 크레딧이나 T4g 체험이 있으면 6개월을 버텨요. 6개월 뒤에는 유료 플랜으로 올리거나 "전환 기준"대로 옮겨요.

## 진행 순서

각 단계는 이슈 → 브랜치 → PR → `/code-review` → 사용자 승인 후 머지예요. 계정 생성·결제 수단·도메인 구매처럼 사용자만 할 수 있는 일은 단계 안에 "사용자"로 표시해요.

- [x] 0. 사전 확인: AWS 무료 플랜 크레딧·기간과 `t4g.small` 서울 요금, GHCR 용량, R2 무료 한도, Cloudflare Tunnel 무료 조건을 공식 문서로 확인해서 이 문서의 "비용" 절에 적어요
- [x] 1. 이미지: `apps/web`(Next `output: "standalone"`)·`apps/api` Dockerfile(멀티 스테이지, ARM64), `.dockerignore`, 로컬에서 `docker-compose.prod.yml`로 web·api·db를 띄워 가입 → 매출 → 마감 확인
- [x] 2. CI 이미지 빌드: main 머지 시 ARM64 이미지 빌드 → GHCR push (PR에서는 빌드만)
- [ ] 3. 서버 (사용자: AWS 계정, Cloudflare 계정·도메인. GHCR 패키지는 공개로 생겨서 할 일 없음): EC2 생성, Docker 설치, SSM 접속, 보안 그룹 인바운드 없음, Tunnel 연결, `.env.prod`. 절차: [SERVER-SETUP](../../ops/SERVER-SETUP.md) (Ubuntu 24.04 arm64, 사용자 데이터 [`deploy/ec2-user-data.sh`](../../../deploy/ec2-user-data.sh), cloudflared는 compose `tunnel` 프로필)
- [ ] 4. 자동 배포: Images 성공 → Deploy(GitHub OIDC 임시 권한 → SSM `send-command`) → 서버 `deploy/deploy.sh <SHA>`(pull → migrate → `up --wait`, 실패 시 직전 버전으로 자동 복귀). 수동 되돌리기는 Deploy를 이전 SHA로 실행. 설정·절차: [DEPLOY](../../ops/DEPLOY.md) (사용자: OIDC 공급자·IAM 역할·`production` 환경·변수)
- [ ] 5. 실제 IP: Cloudflare → cloudflared → web(rewrites) → api 경로에서 #73 시도 제한이 사용자 IP를 제대로 세는지 확인. `TRUST_PROXY` 홉 수 또는 `CF-Connecting-IP` 사용 중 하나로 정하고 테스트 추가
- [ ] 6. 백업: backup 컨테이너(매일 KST 04:00), R2 버킷·수명 규칙, **복원 리허설**(빈 DB에 덤프를 복원해 데이터 확인)을 README에 기록. 절차: [BACKUP](../../ops/BACKUP.md) (코드·로컬 검증 완료, 사용자: R2 버킷·토큰, 서버에서 첫 백업과 복원 리허설 기록)
- [x] 7. 데모 계정: 둘러보기 버튼(로그인 화면), 데모 세션의 쓰기 요청 차단(api에서, 해요체 안내), 매일 시드 초기화. 데모 계정으로 지표가 오염되지 않게 구분
- [x] 8. 운영 마무리: 가동률 모니터링·알림, 루트 README 맨 위에 배포 링크와 아키텍처 그림, ARCHITECTURE 11절을 결정으로 갱신, 운영 런북(`docs/ops/RUNBOOK.md`: 배포·되돌리기·복원·로그 보기). health가 DB까지 확인해요. 남은 일(사용자): UptimeRobot·Healthchecks.io 계정과 감시 등록 ([RUNBOOK](../../ops/RUNBOOK.md#감시와-알림-한-번만-설정-사용자)), 3단계 뒤 README에 배포 주소

## 완료 기준

- [ ] `https://<도메인>`에서 가입 → 매출 → 지출 → 마감이 390·1280 폭에서 동작
- [ ] main 머지 → 자동 배포, 이전 태그로 되돌리기 확인
- [ ] 백업이 R2에 쌓이고 복원 리허설 성공
- [ ] 로그인 시도 제한이 사용자 IP별로 동작 (테스트 포함)
- [ ] EC2 인바운드 포트 0개, 비밀 값이 레포·이미지에 없음
- [ ] 데모 둘러보기 동작, 데모에서 쓰기 차단
- [ ] `pnpm verify:full` + CI 통과

## 전환 기준 (언제 바꾸나)

| 상황                                                           | 할 일                                                                                   |
| -------------------------------------------------------------- | --------------------------------------------------------------------------------------- |
| 크레딧 종료 한 달 전                                           | EC2 유료 유지 / Oracle Always Free VM / 집 PC 중 비교해 정해요. compose·Tunnel은 그대로 |
| 실사용 매장이 생기고 하루 이상 데이터 손실을 감당할 수 없을 때 | DB를 RDS로 분리 (`DATABASE_URL`만 바뀜). 시점 복구가 필요해지면 같은 조건               |
| 메모리·CPU가 상시 70%를 넘을 때                                | 인스턴스 한 단계 키우기 → 그래도 부족하면 api를 컨테이너 서비스(ECS 등)로 분리          |

## 결정 (2026-12-21, 사용자 grill 세션)

| 질문          | 결정                                       | 이유                                                                                                                                                         |
| ------------- | ------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| 배포 대상     | AWS EC2 한 대 + docker compose             | 사용자 0~수백 명 단계에서 가장 싸고 단순해요. 로컬과 같은 구조라 디버깅이 쉽고, 다른 서버로 옮기기 쉬워요. 포트폴리오 키워드(AWS·Docker·CI/CD)               |
| DB            | EC2 안 Docker PG, RDS는 전환 기준에 닿으면 | 신규 계정은 RDS 12개월 무료가 없어요. EC2 + RDS면 크레딧이 빠듯하고 이후 비용이 두 배예요. 대신 백업(R2)과 복원 리허설을 직접 해요                           |
| 앞단          | Cloudflare (DNS · HTTPS · Tunnel · R2)     | 무료, 인바운드 포트를 열지 않아도 돼요. 서버를 옮겨도 설정이 그대로예요                                                                                      |
| 제외한 후보   | Vercel, 서버리스(Lambda), Workers, 집 PC   | Vercel은 이미 많이 써봤어요. Lambda·Workers는 NestJS·메모리 기반 시도 제한·CPU 한도와 맞지 않아요. 집 PC는 꺼지면 장애이고 실사용자 데이터를 두기 부담이에요 |
| 순서          | 배포 먼저, 차별화 기능(004)은 그다음       | 실사용·포트폴리오 모두 링크가 있어야 하고, 웹푸시는 HTTPS 배포 환경이 필요해요                                                                               |
| 카카오 로그인 | 이번에도 미뤄요                            | 배포를 작게 유지해요                                                                                                                                         |

## Do Not Touch

- `docs/design/DECISIONS.md` — 사용자 승인 없이 수정하지 않아요
- web UI·api 업무 로직 — 배포를 위해 바꿀 건 설정(`output: "standalone"`, 환경 변수, 프록시 IP)뿐이에요. 데모 쓰기 차단(7단계)만 예외
- 비밀 값은 레포·이미지·로그에 남기지 않아요
- 이유 없이 새 의존성을 추가하지 않아요
