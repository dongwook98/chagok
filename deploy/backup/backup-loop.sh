#!/bin/sh
# backup 컨테이너의 본체: 매일 BACKUP_HOUR시(KST, 기본 4시)에 backup.sh를 돌려요.
# cron 대신 잠자기 루프를 써요. 컨테이너 환경 변수를 그대로 쓰고, 로그가 docker logs에 바로 남아요.
# 실패해도 컨테이너는 계속 살아 있고 다음 날 다시 해요. 실패 알림은 하트비트가 안 오는 것으로 받아요 (8단계 모니터링).
set -u
# docker stop이 바로 끝나게: sleep을 백그라운드로 두고 wait해야 셸이 TERM을 곧바로 처리해요.
# 백업(backup.sh)이 도는 중이면 셸이 TERM을 미루고 백업을 끝낸 뒤 멈춰요 (compose stop_grace_period가 기다려 줘요)
trap 'echo "[backup] 멈춰요"; exit 0' TERM INT

# 설정이 빠졌으면 다음 날 새벽이 아니라 지금 실패해요 (restart로 계속 재시작되어 dc ps에서 바로 보여요)
: "${R2_ENDPOINT:?R2_ENDPOINT가 필요해요}" "${R2_BUCKET:?R2_BUCKET이 필요해요}"
: "${AWS_ACCESS_KEY_ID:?R2_ACCESS_KEY_ID가 필요해요}" "${AWS_SECRET_ACCESS_KEY:?R2_SECRET_ACCESS_KEY가 필요해요}"

# 0~23만 받아요. 08·09처럼 앞에 0이 있어도 10진수로 읽어요
raw="${BACKUP_HOUR:-4}"
case "$raw" in '' | *[!0-9]*) echo "BACKUP_HOUR는 0~23 숫자예요: $raw" >&2; exit 2 ;; esac
h="$(echo "$raw" | sed 's/^0*//')"
h="${h:-0}"
[ "$h" -le 23 ] || { echo "BACKUP_HOUR는 0~23이에요: $raw" >&2; exit 2; }
hour="$(printf %02d "$h")"
echo "[backup] 매일 ${hour}시(${TZ:-UTC})에 백업해요"

while true; do
  now="$(date +%s)"
  target="$(date -d "$(date +%Y-%m-%d) ${hour}:00:00" +%s)"
  [ "$target" -le "$now" ] && target=$((target + 86400))
  echo "[backup] 다음 백업: $(date -d "@${target}" '+%Y-%m-%d %H:%M')"
  sleep $((target - now)) &
  wait $!
  backup.sh || echo "[backup] 실패했어요. 내일 다시 해요" >&2
done
