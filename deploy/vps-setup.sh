#!/usr/bin/env bash
set -euo pipefail

APP_DIR="/var/www/applestore"
ARCHIVE_PATH="/tmp/applestore-release.tar.gz"
SITE_URL="${1:-http://103.56.160.225}"
SERVER_NAME="${2:-103.56.160.225}"

echo "=========================================="
echo "  Apple Store VPS Deploy"
echo "  SITE_URL   : $SITE_URL"
echo "  SERVER_NAME: $SERVER_NAME"
echo "=========================================="

# 1. Swap 2GB (tranh thieu RAM khi build Vite)
if [ ! -f /swapfile ] && [ -z "$(swapon --show)" ]; then
  echo "[1/7] Tao 2GB swap..."
  fallocate -l 2G /swapfile
  chmod 600 /swapfile
  mkswap /swapfile
  swapon /swapfile
  grep -q '/swapfile' /etc/fstab || echo '/swapfile none swap sw 0 0' >> /etc/fstab
else
  echo "[1/7] Swap da san sang."
fi

# 2. Cai dat curl, nginx, Node.js 20, PM2 (neu chua co)
echo "[2/7] Kiem tra & cai dat moi truong (Node.js 20, Nginx, PM2)..."
export DEBIAN_FRONTEND=noninteractive
if ! command -v nginx >/dev/null 2>&1 || ! command -v curl >/dev/null 2>&1; then
  apt-get update -y
  apt-get install -y curl nginx
fi

NEED_NODE=0
if ! command -v node >/dev/null 2>&1; then
  NEED_NODE=1
else
  NODE_MAJOR="$(node -v | sed 's/^v//' | cut -d. -f1)"
  if [ "$NODE_MAJOR" -lt 20 ]; then
    NEED_NODE=1
  fi
fi

if [ "$NEED_NODE" -eq 1 ]; then
  curl -fsSL https://deb.nodesource.com/setup_20.x | bash -
  apt-get install -y nodejs
fi

if ! command -v pm2 >/dev/null 2>&1; then
  npm install -g pm2
fi

# 3. Giai nen code vao /var/www/applestore (giu nguyen anh upload cu tren VPS)
echo "[3/7] Giai nen source code vao $APP_DIR..."
mkdir -p "$APP_DIR"
tar -xzf "$ARCHIVE_PATH" -C "$APP_DIR"
rm -f "$ARCHIVE_PATH"

# 4. Cai dependencies & chay Backend bang PM2
echo "[4/7] Cai dat & khoi chay Backend (PM2)..."
cd "$APP_DIR/backend-node"
npm install --omit=dev --no-audit --no-fund

if pm2 describe applestore-api >/dev/null 2>&1; then
  pm2 restart applestore-api --update-env
else
  pm2 start server.js --name applestore-api
fi
pm2 save
pm2 startup systemd -u root --hp /root >/dev/null 2>&1 || true

# 5. Build Frontend
echo "[5/7] Cai dat & build Frontend (VITE_API_URL=$SITE_URL)..."
cd "$APP_DIR/frontend"
npm install --no-audit --no-fund
printf 'VITE_API_URL=%s\n' "$SITE_URL" > .env.production
npm run build

# 6. Cau hinh Nginx (khong ghi de neu da cai SSL 443 bang Certbot)
echo "[6/7] Cau hinh Nginx..."
NGINX_CONF="/etc/nginx/sites-available/applestore"
if [ ! -f "$NGINX_CONF" ] || ! grep -q 'listen 443' "$NGINX_CONF"; then
  cat << EOF > "$NGINX_CONF"
server {
    listen 80;
    server_name $SERVER_NAME;

    client_max_body_size 20M;

    root $APP_DIR/frontend/dist;
    index index.html;

    location / {
        try_files \$uri \$uri/ /index.html;
    }

    location /api/ {
        proxy_pass http://127.0.0.1:5136;
        proxy_http_version 1.1;
        proxy_set_header Host \$host;
        proxy_set_header X-Real-IP \$remote_addr;
        proxy_set_header X-Forwarded-For \$proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto \$scheme;
    }

    location /uploads/ {
        proxy_pass http://127.0.0.1:5136;
        proxy_set_header Host \$host;
    }

    location /socket.io/ {
        proxy_pass http://127.0.0.1:5136;
        proxy_http_version 1.1;
        proxy_set_header Upgrade \$http_upgrade;
        proxy_set_header Connection "upgrade";
        proxy_set_header Host \$host;
        proxy_set_header X-Real-IP \$remote_addr;
    }
}
EOF
fi

ln -sf "$NGINX_CONF" /etc/nginx/sites-enabled/applestore
rm -f /etc/nginx/sites-enabled/default
nginx -t
systemctl enable nginx >/dev/null 2>&1 || true
systemctl reload nginx

# 7. Kiem tra tinh trang server
echo "[7/7] Kiem tra trang thai Backend & Nginx..."
sleep 2
echo "--- Health check local API ---"
curl -s http://127.0.0.1:5136/ || echo "(API chua phan hoi, xem log ben duoi)"
echo ""
echo "--- PM2 Status ---"
pm2 status
echo "--- PM2 Logs (15 dong gan nhat) ---"
pm2 logs applestore-api --nostream --lines 15 || true

echo ""
echo "=========================================="
echo "  DEPLOY HOAN TAT!"
echo "  Mo trinh duyet: $SITE_URL"
echo "=========================================="
