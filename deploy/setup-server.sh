#!/usr/bin/env bash
# One-time setup of a fresh Ubuntu 24.04 server (x86_64 or ARM, e.g. Oracle Cloud Always Free) for MicroBiz OS.
#
#   git clone https://github.com/DoNguyen06/microbiz-os.git /tmp/microbiz
#   sudo bash /tmp/microbiz/deploy/setup-server.sh <domain> <email-for-ssl>
#
# Example: sudo bash /tmp/microbiz/deploy/setup-server.sh microbiz.duckdns.org you@example.com
#
# Installs nginx, PHP 8.4, PostgreSQL, Node 22, Composer, supervisor and certbot; creates the
# `deploy` user, the database (random password), /var/www/microbiz/shared/.env, the queue worker
# and the scheduler; runs the first deploy and requests a Let's Encrypt certificate.
# Safe to re-run: existing database, .env and users are kept.
set -euo pipefail

DOMAIN=${1:?Usage: setup-server.sh <domain> <email-for-ssl>}
SSL_EMAIL=${2:?Usage: setup-server.sh <domain> <email-for-ssl>}
REPO=${REPO:-https://github.com/DoNguyen06/microbiz-os.git}
APP=/var/www/microbiz
PHP=8.4
HERE="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"

[ "$(id -u)" -eq 0 ] || { echo "Run with sudo."; exit 1; }
step() { echo; echo "==> $*"; }

step "Swap (helps npm build on small machines)"
if ! swapon --show | grep -q .; then
    fallocate -l 2G /swapfile && chmod 600 /swapfile && mkswap /swapfile && swapon /swapfile
    echo '/swapfile none swap sw 0 0' >> /etc/fstab
fi

step "Packages"
export DEBIAN_FRONTEND=noninteractive
apt-get update -y
apt-get install -y software-properties-common ca-certificates curl gnupg unzip git
add-apt-repository -y ppa:ondrej/php
curl -fsSL https://deb.nodesource.com/setup_22.x | bash -
apt-get update -y
apt-get install -y nginx postgresql postgresql-contrib supervisor certbot python3-certbot-nginx nodejs \
    php$PHP-fpm php$PHP-cli php$PHP-pgsql php$PHP-mbstring php$PHP-xml php$PHP-curl php$PHP-intl \
    php$PHP-bcmath php$PHP-zip php$PHP-gd
if ! command -v composer >/dev/null; then
    curl -sS https://getcomposer.org/installer | php -- --install-dir=/usr/local/bin --filename=composer
fi

step "Firewall: allow SSH, HTTP and HTTPS"
if [ -f /etc/iptables/rules.v4 ] && grep -q REJECT /etc/iptables/rules.v4; then
    # Oracle Cloud Ubuntu images ship iptables rules that reject everything except SSH.
    for port in 80 443; do
        iptables -C INPUT -p tcp --dport $port -m state --state NEW -j ACCEPT 2>/dev/null \
            || iptables -I INPUT 5 -p tcp --dport $port -m state --state NEW -j ACCEPT
    done
    netfilter-persistent save
else
    apt-get install -y ufw
    ufw allow OpenSSH && ufw allow 'Nginx Full' && ufw --force enable
fi

step "deploy user"
if ! id deploy >/dev/null 2>&1; then
    adduser --disabled-password --gecos "" deploy
fi
usermod -aG www-data deploy
install -d -m 700 -o deploy -g deploy /home/deploy/.ssh
touch /home/deploy/.ssh/authorized_keys && chown deploy:deploy /home/deploy/.ssh/authorized_keys && chmod 600 /home/deploy/.ssh/authorized_keys
# The SSH keys that can already log in as the admin user can also deploy.
SUDO_HOME=$(getent passwd "${SUDO_USER:-root}" | cut -d: -f6)
if [ -f "$SUDO_HOME/.ssh/authorized_keys" ]; then
    sort -u "$SUDO_HOME/.ssh/authorized_keys" /home/deploy/.ssh/authorized_keys -o /home/deploy/.ssh/authorized_keys
fi
echo "deploy ALL=(root) NOPASSWD: /usr/bin/systemctl reload php$PHP-fpm" > /etc/sudoers.d/microbiz-deploy
chmod 440 /etc/sudoers.d/microbiz-deploy

step "Directories"
install -d -o deploy -g www-data -m 775 $APP $APP/releases $APP/shared
for d in app/backups app/private app/public framework/cache/data framework/sessions framework/views logs; do
    install -d -o deploy -g www-data -m 775 "$APP/shared/storage/$d"
done
install -m 755 -o deploy -g deploy "$HERE/deploy.sh" $APP/deploy.sh

step "Database"
DB_PASS_FILE=$APP/shared/.db-password
if [ ! -f "$DB_PASS_FILE" ]; then
    openssl rand -hex 24 > "$DB_PASS_FILE"
    chown deploy:deploy "$DB_PASS_FILE" && chmod 600 "$DB_PASS_FILE"
fi
DB_PASS=$(cat "$DB_PASS_FILE")
sudo -u postgres psql -tAc "SELECT 1 FROM pg_roles WHERE rolname='microbiz'" | grep -q 1 \
    || sudo -u postgres psql -c "CREATE ROLE microbiz LOGIN PASSWORD '$DB_PASS'"
sudo -u postgres psql -tAc "SELECT 1 FROM pg_database WHERE datname='microbiz'" | grep -q 1 \
    || sudo -u postgres createdb --owner=microbiz microbiz

step "Environment (.env)"
ENV=$APP/shared/.env
if [ ! -f "$ENV" ]; then
    cp "$HERE/.env.production.example" "$ENV"
    sed -i "s|^APP_KEY=.*|APP_KEY=base64:$(openssl rand -base64 32)|" "$ENV"
    sed -i "s|^APP_URL=.*|APP_URL=https://$DOMAIN|" "$ENV"
    sed -i "s|^DB_PASSWORD=.*|DB_PASSWORD=$DB_PASS|" "$ENV"
    sed -i "s|^BACKUP_OFFSITE_DISK=.*|BACKUP_OFFSITE_DISK=          # set to s3 once object storage is configured|" "$ENV"
    sed -i "s|^MAIL_MAILER=.*|MAIL_MAILER=log                # switch to smtp once an email provider is configured|" "$ENV"
    chown deploy:www-data "$ENV" && chmod 640 "$ENV"
    echo "Created $ENV — add mail and backup settings later (see docs/06-free-hosting.md)."
else
    echo "Keeping existing $ENV"
fi

step "PHP-FPM runs as the deploy user (same owner as cron and the queue worker, so logs stay writable)"
POOL=/etc/php/$PHP/fpm/pool.d/www.conf
sed -i -e 's/^user = .*/user = deploy/' -e 's/^group = .*/group = www-data/' \
    -e 's/^;\?listen.owner = .*/listen.owner = www-data/' -e 's/^;\?listen.group = .*/listen.group = www-data/' "$POOL"
systemctl restart php$PHP-fpm

step "nginx"
sed -e "s/app.example.com/$DOMAIN/g" -e "s/php8.4-fpm/php$PHP-fpm/g" "$HERE/nginx.conf" > /etc/nginx/sites-available/microbiz
ln -sf /etc/nginx/sites-available/microbiz /etc/nginx/sites-enabled/microbiz
rm -f /etc/nginx/sites-enabled/default
nginx -t && systemctl reload nginx

step "Queue worker and scheduler"
cp "$HERE/supervisor-queue.conf" /etc/supervisor/conf.d/microbiz-queue.conf
( crontab -u deploy -l 2>/dev/null | grep -v 'schedule:run' || true
  echo "* * * * * cd $APP/current && php artisan schedule:run >> /dev/null 2>&1" ) | crontab -u deploy -

step "First deploy"
sudo -u deploy -H env REPO="$REPO" $APP/deploy.sh main
supervisorctl reread && supervisorctl update

step "HTTPS certificate (Let's Encrypt)"
if certbot --nginx -d "$DOMAIN" --non-interactive --agree-tos -m "$SSL_EMAIL" --redirect; then
    echo "HTTPS enabled for https://$DOMAIN"
else
    echo "Certificate request failed — check that $DOMAIN points to this server and ports 80/443 are open"
    echo "(on Oracle Cloud also add ingress rules for TCP 80 and 443 in the subnet's Security List), then run:"
    echo "  sudo certbot --nginx -d $DOMAIN -m $SSL_EMAIL --agree-tos --redirect"
fi

cat <<DONE

==> Done.
   App:        https://$DOMAIN
   Next steps: docs/06-free-hosting.md (email, off-site backups, platform admin, automatic deploys)
   Make yourself platform admin after registering:
     sudo -u deploy php $APP/current/artisan microbiz:admin you@example.com
DONE
