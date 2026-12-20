#!/bin/bash
# EC2 첫 부팅 스크립트 (Ubuntu 24.04 LTS arm64). 인스턴스 생성 화면 "고급 세부 정보 → 사용자 데이터"에 붙여 넣어요.
# 하는 일: 스왑 2GB, Docker Engine + compose 플러그인 설치, /opt/chagok 준비.
# SSM 에이전트는 Ubuntu 공식 AMI에 이미 들어 있어요(snap). 비밀 값은 여기에 넣지 않아요.
# 결과 로그: /var/log/cloud-init-output.log
set -euxo pipefail

# 메모리 2GB라 빌드는 안 하지만, 컨테이너 여러 개가 한꺼번에 뜰 때를 대비해 스왑을 둬요
if [ ! -f /swapfile ]; then
  fallocate -l 2G /swapfile
  chmod 600 /swapfile
  mkswap /swapfile
  swapon /swapfile
  echo '/swapfile none swap sw 0 0' >> /etc/fstab
fi

# 첫 부팅엔 apt-daily가 dpkg 잠금을 잡고 있을 수 있어서 apt-get마다 최대 5분 기다려요
# Docker 공식 apt 저장소 (https://docs.docker.com/engine/install/ubuntu/)
apt-get -o DPkg::Lock::Timeout=300 update
apt-get -o DPkg::Lock::Timeout=300 install -y ca-certificates curl
install -m 0755 -d /etc/apt/keyrings
curl -fsSL https://download.docker.com/linux/ubuntu/gpg -o /etc/apt/keyrings/docker.asc
chmod a+r /etc/apt/keyrings/docker.asc
. /etc/os-release
echo "deb [arch=$(dpkg --print-architecture) signed-by=/etc/apt/keyrings/docker.asc] https://download.docker.com/linux/ubuntu ${VERSION_CODENAME} stable" \
  > /etc/apt/sources.list.d/docker.list
apt-get -o DPkg::Lock::Timeout=300 update
apt-get -o DPkg::Lock::Timeout=300 install -y docker-ce docker-ce-cli containerd.io docker-compose-plugin
systemctl enable --now docker

# 컨테이너 로그가 디스크를 채우지 않게 크기 제한
cat > /etc/docker/daemon.json <<'JSON'
{ "log-driver": "json-file", "log-opts": { "max-size": "10m", "max-file": "3" } }
JSON
systemctl restart docker

# 앱 폴더: docker-compose.prod.yml과 .env.prod를 여기에 둬요 (SSM 세션에서 root로 작업)
install -d -m 0700 /opt/chagok
