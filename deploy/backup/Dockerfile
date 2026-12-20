# syntax=docker/dockerfile:1
# 차곡 DB 백업 이미지. db와 같은 postgres:17이라 pg_dump·pg_restore 버전이 맞아요.
# R2(S3 호환) 업로드는 aws-cli를 써요. 빌드 컨텍스트는 이 폴더(deploy/backup)예요.
FROM postgres:17-alpine
RUN apk add --no-cache aws-cli tzdata
ENV TZ=Asia/Seoul
# 버킷 주소를 경로 방식(https://<엔드포인트>/<버킷>)으로 써요. R2와 로컬 S3 대체 서버 모두 되고, 버킷 이름이 DNS에 안 걸려요
RUN mkdir -p /etc/aws && printf '[default]\ns3 =\n  addressing_style = path\n' > /etc/aws/config
ENV AWS_CONFIG_FILE=/etc/aws/config
COPY *.sh /usr/local/bin/
RUN chmod 0755 /usr/local/bin/backup.sh /usr/local/bin/backup-loop.sh /usr/local/bin/restore-check.sh
USER postgres
ENTRYPOINT []
CMD ["backup-loop.sh"]
