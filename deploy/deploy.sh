#!/bin/bash
# 서버(EC2)에서 도는 배포 스크립트. GitHub Actions(deploy.yml)가 SSM으로 root 권한으로 실행해요.
#   deploy.sh <커밋 SHA 40자>
# 하는 일: 그 커밋의 compose 파일 받기 → .env.prod의 TAG 바꾸기 → pull → up --wait(migrate 포함)
# 실패하면 직전 compose·TAG로 되돌려 다시 띄우고 실패로 끝나요.
# 주의: DB 마이그레이션은 되돌리지 않아요. 그래서 마이그레이션은 이전 이미지와도 맞게(컬럼 추가 먼저, 삭제는 나중) 만들어요.
set -euo pipefail

SHA="${1:?커밋 SHA가 필요해요}"
if ! [[ "$SHA" =~ ^[0-9a-f]{40}$ ]]; then
  echo "SHA 형식이 아니에요: $SHA" >&2
  exit 2
fi

APP_DIR="${CHAGOK_DIR:-/opt/chagok}"
REPO_RAW=https://raw.githubusercontent.com/dongwook98/chagok
cd "$APP_DIR"
test -f .env.prod || { echo ".env.prod가 없어요 (SERVER-SETUP 6단계)" >&2; exit 2; }

# 동시에 두 배포가 돌지 않게 잠가요
exec 9> "$APP_DIR/.deploy.lock"
flock -n 9 || { echo "다른 배포가 진행 중이에요" >&2; exit 3; }

dc() { docker compose -f docker-compose.prod.yml --env-file .env.prod "$@"; }
set_tag() { sed -i "s/^TAG=.*/TAG=$1/" .env.prod; }

PREV_TAG="$(sed -n 's/^TAG=//p' .env.prod)"
echo "배포: ${PREV_TAG:-없음} → $SHA"
if [ "$PREV_TAG" = "$SHA" ]; then
  echo "이미 이 커밋이에요. 컨테이너 상태만 맞춰요"
fi

cp docker-compose.prod.yml docker-compose.prod.yml.prev
cp .env.prod .env.prod.prev

rollback() {
  echo "실패해서 ${PREV_TAG}로 되돌려요" >&2
  cp docker-compose.prod.yml.prev docker-compose.prod.yml
  cp .env.prod.prev .env.prod
  dc up -d --no-build --remove-orphans --wait --wait-timeout 180 || echo "되돌리기도 실패했어요. RUNBOOK을 봐요" >&2
  dc ps -a >&2 || true
  exit 1
}

curl -fsSL -o docker-compose.prod.yml.new "$REPO_RAW/$SHA/docker-compose.prod.yml" || rollback
mv docker-compose.prod.yml.new docker-compose.prod.yml
set_tag "$SHA"

dc pull --quiet || rollback
# --wait: db·api·web이 healthy가 되고 migrate가 끝날 때까지 기다려요 (migrate 실패면 api가 안 떠서 실패로 잡혀요)
dc up -d --no-build --remove-orphans --wait --wait-timeout 300 || rollback

dc ps -a
# 안 쓰는 옛 이미지 정리 (디스크 20GB). until은 이미지를 빌드한 시각 기준이라 직전 버전도 지워질 수 있어요. 되돌리면 GHCR에서 다시 받아요
docker image prune -af --filter "until=72h" >/dev/null || true
echo "배포 완료: $SHA"
