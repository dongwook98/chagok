#!/bin/sh
# DB를 한 번 백업해서 R2에 올려요. backup-loop.sh가 매일 부르고, 손으로도 돌릴 수 있어요:
#   docker compose ... run --rm backup backup.sh
# 형식은 pg_dump 사용자 지정 형식(-Fc, 압축 포함)이에요. 복원은 pg_restore로 해요 (restore-check.sh).
# 필요한 환경 변수: PGHOST PGUSER PGPASSWORD PGDATABASE, R2_ENDPOINT R2_BUCKET AWS_ACCESS_KEY_ID AWS_SECRET_ACCESS_KEY
# 선택: BACKUP_HEARTBEAT_URL (성공하면 GET으로 알려요. 가동률 모니터링의 하트비트 주소)
set -eu

: "${R2_ENDPOINT:?R2_ENDPOINT가 필요해요}" "${R2_BUCKET:?R2_BUCKET이 필요해요}"
: "${PGHOST:?}" "${PGUSER:?}" "${PGDATABASE:?}"

stamp="$(date +%Y%m%d-%H%M%S)"
file="/tmp/chagok-${stamp}.dump"
key="daily/chagok-${stamp}.dump"
trap 'rm -f "$file"' EXIT

echo "[backup] ${stamp} 시작 (${PGDATABASE}@${PGHOST})"
pg_dump --format=custom --compress=9 --no-owner --no-privileges --file="$file"

# 덤프가 읽히는지 먼저 확인해요 (깨진 파일을 올리지 않게)
pg_restore --list "$file" > /dev/null
size="$(wc -c < "$file")"

aws s3 cp "$file" "s3://${R2_BUCKET}/${key}" --endpoint-url "$R2_ENDPOINT" --only-show-errors
echo "[backup] 올렸어요: ${key} (${size} bytes)"

if [ -n "${BACKUP_HEARTBEAT_URL:-}" ]; then
  wget -q -O /dev/null "$BACKUP_HEARTBEAT_URL" || echo "[backup] 하트비트 알림 실패 (백업은 성공)" >&2
fi
