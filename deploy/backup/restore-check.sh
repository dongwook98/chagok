#!/bin/sh
# 복원 리허설: R2의 백업을 임시 DB에 복원해서 테이블별 행 수를 운영 DB와 나란히 보여주고, 임시 DB를 지워요.
# 운영 DB는 읽기만 해요.
#   docker compose ... run --rm backup restore-check.sh              # 가장 최근 백업
#   docker compose ... run --rm backup restore-check.sh daily/chagok-20270101-040000.dump
# 백업 이후 생긴 데이터만큼 운영 DB 쪽 수가 더 클 수 있어요. 0이 아니고 비슷하면 정상이에요.
set -eu

: "${R2_ENDPOINT:?R2_ENDPOINT가 필요해요}" "${R2_BUCKET:?R2_BUCKET이 필요해요}"
# 이름에 프로세스 번호를 붙여서 리허설 두 개가 겹쳐도 서로의 DB를 지우지 않아요
check_db="chagok_restore_check_$$"
file="/tmp/restore-check.dump"
trap 'rm -f "$file"; dropdb --if-exists "$check_db" >/dev/null 2>&1 || true' EXIT

key="${1:-}"
if [ -z "$key" ]; then
  key="$(aws s3 ls "s3://${R2_BUCKET}/daily/" --endpoint-url "$R2_ENDPOINT" | awk '{print $4}' | sort | tail -n 1)"
  [ -n "$key" ] || { echo "백업이 없어요" >&2; exit 1; }
  key="daily/${key}"
fi

echo "[restore] ${key} 내려받기"
aws s3 cp "s3://${R2_BUCKET}/${key}" "$file" --endpoint-url "$R2_ENDPOINT" --only-show-errors

createdb "$check_db"
pg_restore --no-owner --no-privileges --exit-on-error --dbname="$check_db" "$file"
echo "[restore] 복원 성공. 테이블별 행 수 (백업 / 지금 운영 DB)"

tables="$(psql -d "$check_db" -At -c "select table_name from information_schema.tables where table_schema = 'public' and table_type = 'BASE TABLE' order by 1")"
for t in $tables; do
  restored="$(psql -d "$check_db" -At -c "select count(*) from public.\"${t}\"")"
  live="$(psql -d "$PGDATABASE" -At -c "select count(*) from public.\"${t}\"" 2>/dev/null || echo '-')"
  printf '  %-28s %8s / %s\n' "$t" "$restored" "$live"
done
echo "[restore] 끝. 임시 DB(${check_db})는 지워요"
