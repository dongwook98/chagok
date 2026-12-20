#!/bin/sh
# backup 컨테이너의 본체: 매일 BACKUP_HOUR시(KST, 기본 4시)에 backup.sh를 돌려요.
# cron 대신 잠자기 루프를 써요. 컨테이너 환경 변수를 그대로 쓰고, 로그가 docker logs에 바로 남아요.
# 실패해도 컨테이너는 계속 살아 있고 다음 날 다시 해요. 실패 알림은 하트비트가 안 오는 것으로 받아요 (8단계 모니터링).
set -u
# docker stop이 바로 끝나게: sleep을 백그라운드로 두고 wait해야 셸이 TERM을 곧바로 처리해요
trap 'echo "[backup] 멈춰요"; exit 0' TERM INT

hour="$(printf %02d "${BACKUP_HOUR:-4}")"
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
