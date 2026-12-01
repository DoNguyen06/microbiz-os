#!/usr/bin/env bash
# Zero-downtime deploy for a single VPS (run as the `deploy` user on the server).
#
#   /var/www/microbiz/
#     releases/<timestamp>/   one folder per deploy
#     shared/.env             production settings (deploy/.env.production.example)
#     shared/storage/         logs, backups, sessions — survives deploys
#     current -> releases/<timestamp>
#
# Usage: ./deploy.sh [git-ref]   (default: main)
set -euo pipefail

APP=/var/www/microbiz
REPO=${REPO:-https://github.com/DoNguyen06/microbiz-os.git}
REF=${1:-main}
RELEASE=$APP/releases/$(date +%Y%m%d%H%M%S)

echo "→ Cloning $REF into $RELEASE"
git clone --depth 1 --branch "$REF" "$REPO" "$RELEASE"
cd "$RELEASE"

echo "→ Linking shared files"
ln -s "$APP/shared/.env" .env
rm -rf storage && ln -s "$APP/shared/storage" storage

echo "→ Installing dependencies and building assets"
composer install --no-dev --prefer-dist --optimize-autoloader --no-interaction
npm ci
npm run build
rm -rf node_modules prototype

echo "→ Backing up the database before migrating"
php artisan microbiz:backup

echo "→ Migrating"
php artisan migrate --force

echo "→ Caching configuration"
php artisan config:cache
php artisan route:cache
php artisan view:cache
php artisan event:cache

echo "→ Switching to the new release"
ln -sfn "$RELEASE" "$APP/current"
sudo systemctl reload php8.4-fpm
php artisan queue:restart

echo "→ Keeping the last 5 releases"
ls -1dt "$APP"/releases/* | tail -n +6 | xargs -r rm -rf

echo "✓ Deployed $(git rev-parse --short HEAD)"
