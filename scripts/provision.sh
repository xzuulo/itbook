#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."

if ! command -v git &> /dev/null; then
  sudo apt update
  sudo apt install -y git
fi

if ! command -v curl &> /dev/null; then
  sudo apt update
  sudo apt install -y curl
fi

if ! command -v docker &> /dev/null; then
  sudo apt update
  sudo apt install -y docker.io
fi

if ! docker compose version &> /dev/null; then
  sudo apt update
  sudo apt install -y docker-compose-v2
fi

sudo systemctl enable --now docker
sudo usermod -aG docker "${USER:-$(whoami)}"

if [[ ! -f .env ]]; then
  cp .env.example .env
fi

sudo docker compose up -d --build

for i in {1..30}; do
  if curl -fs http://localhost:3000/api/health; then
    echo ""
    echo "Система готова"
    exit 0
  fi
  sleep 2
done

echo "Сервер не запустился" >&2
exit 1