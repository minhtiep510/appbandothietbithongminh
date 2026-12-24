#!/usr/bin/env bash
set -euo pipefail

if [ $# -lt 2 ]; then
  echo "Cach dung: bash $0 <ten-mien> <email-nhan-thong-bao-ssl>"
  echo "Vi du    : bash $0 applestore.duckdns.org ban@gmail.com"
  exit 1
fi

DOMAIN="$1"
EMAIL="$2"
APP_DIR="/var/www/applestore"
NGINX_CONF="/etc/nginx/sites-available/applestore"

echo "[1/4] Cai dat Certbot..."
export DEBIAN_FRONTEND=noninteractive
apt-get update -y
apt-get install -y certbot python3-certbot-nginx

echo "[2/4] Cap nhat server_name trong Nginx thanh $DOMAIN..."
sed -i "s/server_name .*/server_name $DOMAIN;/" "$NGINX_CONF"
nginx -t && systemctl reload nginx

echo "[3/4] Cap chung chi SSL HTTPS (Let's Encrypt)..."
certbot --nginx -d "$DOMAIN" --non-interactive --agree-tos -m "$EMAIL" --redirect

echo "[4/4] Rebuild Frontend voi VITE_API_URL=https://$DOMAIN..."
cd "$APP_DIR/frontend"
printf 'VITE_API_URL=https://%s\n' "$DOMAIN" > .env.production
npm run build

echo ""
echo "=========================================="
echo "  DA BAT HTTPS THANH CONG!"
echo "  Truy cap: https://$DOMAIN"
echo "  SePay Webhook: https://$DOMAIN/api/Sepay/webhook"
echo "=========================================="
