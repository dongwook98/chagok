# 자동 배포와 되돌리기 (003 4단계)

main에 머지하면 사람 손 없이 서버에 배포돼요. 서버 만들기는 [SERVER-SETUP](SERVER-SETUP.md)이 먼저예요.

## 흐름

```
main 머지 → CI(verify + build)
          → Images: arm64 이미지 빌드 → GHCR push (태그 = 커밋 SHA)
          → Deploy: GitHub OIDC로 AWS 임시 권한 → SSM send-command
                    → 서버에서 deploy/deploy.sh <SHA>
                       compose 파일 받기 → TAG 바꾸기 → pull → up --wait (migrate 포함)
                       실패하면 직전 compose·TAG로 되돌리고 실패로 끝나요
```

- AWS 액세스 키를 GitHub에 저장하지 않아요. Actions가 실행될 때마다 OIDC로 30분짜리 임시 권한을 받아요.
- 서버에 들어오는 포트를 열지 않아요. SSM 에이전트가 AWS에서 명령을 받아 와요.
- 자동 배포는 **main 최신 커밋**만 해요. 연달아 머지하면 이미지 빌드가 끝나는 순서가 섞일 수 있어서, 최신이 아닌 커밋은 건너뛰어요(회색 아니고 초록, 로그에 "건너뛰어요").
- main push로 이 레포에서 돈 Images만 배포해요. PR(포크 포함)의 이미지 빌드는 배포를 부르지 않아요.
- 워크플로: [`.github/workflows/deploy.yml`](../../.github/workflows/deploy.yml), 서버 스크립트: [`deploy/deploy.sh`](../../deploy/deploy.sh)

## 한 번만 하는 설정 (사용자)

### 1. AWS: GitHub OIDC 공급자

IAM → 자격 증명 공급자 → 공급자 추가

- 유형: **OpenID Connect**
- 공급자 URL: `https://token.actions.githubusercontent.com`
- 대상(Audience): `sts.amazonaws.com`

### 2. AWS: 배포 역할 `chagok-github-deploy`

IAM → 역할 → 역할 생성 → **웹 자격 증명** → 공급자 `token.actions.githubusercontent.com`, 대상 `sts.amazonaws.com`. 만든 뒤 **신뢰 관계**를 아래로 바꿔요 (`<계정ID>`는 오른쪽 위 계정 번호 12자리).

```json
{
  "Version": "2012-10-17",
  "Statement": [
    {
      "Effect": "Allow",
      "Principal": {
        "Federated": "arn:aws:iam::<계정ID>:oidc-provider/token.actions.githubusercontent.com"
      },
      "Action": "sts:AssumeRoleWithWebIdentity",
      "Condition": {
        "StringEquals": {
          "token.actions.githubusercontent.com:aud": "sts.amazonaws.com",
          "token.actions.githubusercontent.com:sub": "repo:dongwook98/chagok:environment:production"
        }
      }
    }
  ]
}
```

`sub` 조건 때문에 **이 레포의 `production` 환경에서 도는 job만** 이 역할을 쓸 수 있어요 (PR·포크는 못 써요).

권한은 **인라인 정책**으로 이것만 줘요 (`<인스턴스ID>`는 `i-`로 시작):

```json
{
  "Version": "2012-10-17",
  "Statement": [
    {
      "Effect": "Allow",
      "Action": "ssm:SendCommand",
      "Resource": [
        "arn:aws:ec2:ap-northeast-2:<계정ID>:instance/<인스턴스ID>",
        "arn:aws:ssm:ap-northeast-2::document/AWS-RunShellScript"
      ]
    },
    {
      "Effect": "Allow",
      "Action": ["ssm:GetCommandInvocation", "ssm:ListCommandInvocations"],
      "Resource": "*"
    }
  ]
}
```

### 3. GitHub: 환경과 변수

레포 → Settings → Environments → **New environment** `production`

- Deployment branches and tags: **Selected branches** → `main`만
- (선택) Required reviewers에 본인을 넣으면 배포 전에 승인 버튼을 눌러야 해요. 자동 배포가 목표라 기본은 끄고 써요

레포 → Settings → Secrets and variables → Actions → **Variables** 탭 (비밀 값이 아니라서 Variables예요)

| 이름                  | 값                                                |
| --------------------- | ------------------------------------------------- |
| `AWS_DEPLOY_ROLE_ARN` | `arn:aws:iam::<계정ID>:role/chagok-github-deploy` |
| `EC2_INSTANCE_ID`     | `i-...`                                           |
| `PUBLIC_URL`          | `https://<도메인>` (Actions 화면에 링크로 보여요) |

두 변수(`AWS_DEPLOY_ROLE_ARN`, `EC2_INSTANCE_ID`)가 없으면 Deploy는 건너뛰어요. 그래서 설정 전에 머지해도 실패하지 않아요.

### 4. 첫 확인

Actions → **Deploy** → Run workflow → main의 최신 커밋 SHA(40자) → 초록색이면 끝. 로그 마지막에 `배포 완료: <SHA>`가 보여요.

## 되돌리기

1. 되돌릴 커밋을 골라요. GitHub → Actions → **Images**에서 성공한 main 실행의 커밋이어야 해요 (그 태그로 이미지가 있어요).
2. Actions → **Deploy** → Run workflow → 그 SHA 40자 입력.

배포 중 실패하면 `deploy.sh`가 **직전 버전으로 알아서 되돌려요**. 그때 Deploy는 빨간색이고 로그에 이유가 남아요.

### DB 마이그레이션은 되돌리지 않아요

이미지는 되돌려도 DB 구조는 그대로예요. 그래서 마이그레이션은 **이전 버전 코드와도 맞게** 만들어요.

- 컬럼·테이블 추가는 한 번에 해도 돼요 (옛 코드는 모르는 컬럼을 무시해요)
- 이름 바꾸기·삭제는 두 번에 나눠요: ① 새 컬럼 추가 + 코드가 새 컬럼 사용 → 배포 ② 다음 PR에서 옛 컬럼 삭제

## 문제 해결

| 증상                                        | 확인                                                                                                 |
| ------------------------------------------- | ---------------------------------------------------------------------------------------------------- |
| Deploy가 회색(skipped)                      | 변수 `AWS_DEPLOY_ROLE_ARN`·`EC2_INSTANCE_ID`가 있는지, Images가 성공했는지                           |
| `Not authorized to perform sts:AssumeRole…` | 신뢰 관계의 `sub`가 `repo:dongwook98/chagok:environment:production`인지, job이 `production` 환경인지 |
| `InvalidInstanceId`                         | 인스턴스가 Fleet Manager에서 Online인지, 리전이 서울인지                                             |
| `다른 배포가 진행 중이에요`                 | 앞 배포가 끝난 뒤 다시 실행해요 (서버의 `/opt/chagok/.deploy.lock`)                                  |
| 되돌리기도 실패                             | SSM으로 접속해 `dc ps -a`, `dc logs migrate api web` (SERVER-SETUP 6단계의 `dc`)                     |
