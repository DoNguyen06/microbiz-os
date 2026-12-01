# MicroBiz OS — Triển khai production & vận hành

Tài liệu này dành cho lúc đưa MicroBiz lên máy chủ thật. Các file mẫu nằm trong [`deploy/`](../deploy).

## 1. Chọn hạ tầng

| Phương án                                                                                    | Phù hợp khi                                                                                             | Chi phí tham khảo     |
| -------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------- | --------------------- |
| **VPS tự quản** (DigitalOcean, Vultr, Hetzner, hoặc nhà cung cấp VN như Viettel IDC, BizFly) | Muốn rẻ, chủ động, chịu học vận hành Linux                                                              | ~5–12 USD/tháng       |
| **Laravel Forge + VPS**                                                                      | Không muốn tự cấu hình server; Forge cài sẵn nginx/PHP/PostgreSQL/SSL/cron/queue và deploy bằng một nút | VPS + 12–19 USD/tháng |
| **Laravel Cloud**                                                                            | Không muốn quản lý server chút nào                                                                      | Theo mức dùng         |

Khuyến nghị cho giai đoạn đầu: **VPS 2 GB RAM ở Singapore (độ trễ thấp tới Việt Nam) + Laravel Forge**. Database PostgreSQL chạy cùng VPS; khi có nhiều khách thì tách sang managed PostgreSQL.

> Dữ liệu tài chính của khách hàng Việt Nam: kiểm tra yêu cầu lưu trữ dữ liệu theo Nghị định 13/2023 và Luật An ninh mạng trước khi chọn vị trí máy chủ.

## 2. Cài đặt máy chủ (Ubuntu 24.04, tự quản)

```bash
# PHP 8.4 + extensions, nginx, PostgreSQL, Node, supervisor
sudo add-apt-repository ppa:ondrej/php -y && sudo apt update
sudo apt install -y nginx postgresql supervisor unzip git \
  php8.4-fpm php8.4-cli php8.4-pgsql php8.4-mbstring php8.4-xml php8.4-curl php8.4-intl php8.4-bcmath php8.4-zip php8.4-gd
curl -fsSL https://deb.nodesource.com/setup_22.x | sudo bash - && sudo apt install -y nodejs
curl -sS https://getcomposer.org/installer | php && sudo mv composer.phar /usr/local/bin/composer

# Database: role riêng, KHÔNG dùng superuser cho app
sudo -u postgres createuser --pwprompt microbiz
sudo -u postgres createdb --owner=microbiz microbiz

# Thư mục ứng dụng
sudo mkdir -p /var/www/microbiz/{releases,shared/storage}
sudo chown -R deploy:www-data /var/www/microbiz
```

1. Copy [`deploy/.env.production.example`](../deploy/.env.production.example) thành `/var/www/microbiz/shared/.env`, điền mật khẩu và khóa. Tạo `APP_KEY` **một lần duy nhất** và giữ nguyên mãi mãi.
2. nginx: [`deploy/nginx.conf`](../deploy/nginx.conf) → `/etc/nginx/sites-available/microbiz`, bật site, rồi `sudo certbot --nginx -d app.example.com` để có HTTPS.
3. Queue worker: [`deploy/supervisor-queue.conf`](../deploy/supervisor-queue.conf) → `/etc/supervisor/conf.d/`, rồi `sudo supervisorctl reread && sudo supervisorctl update`.
4. Scheduler (backup hằng đêm, dọn dẹp): `crontab -e` cho user `deploy`:
    ```
    * * * * * cd /var/www/microbiz/current && php artisan schedule:run >> /dev/null 2>&1
    ```
5. Deploy: [`deploy/deploy.sh`](../deploy/deploy.sh) — mỗi lần deploy tạo release mới, **sao lưu DB trước khi migrate**, rồi chuyển symlink (không downtime).
6. Tạo admin hệ thống: `php artisan microbiz:admin email@cua-ban.com`, rồi đăng nhập và bật 2FA.

## 3. Checklist bảo mật trước khi mở cho khách

- [ ] `APP_ENV=production`, `APP_DEBUG=false`
- [ ] HTTPS bắt buộc; `SESSION_SECURE_COOKIE=true`, `SESSION_ENCRYPT=true` (HSTS tự bật khi chạy HTTPS ở production)
- [ ] Database role riêng, chỉ lắng nghe `127.0.0.1`; firewall `ufw allow OpenSSH 'Nginx Full'`
- [ ] SSH chỉ bằng key, tắt đăng nhập root bằng mật khẩu
- [ ] Email thật (SMTP) để xác minh email & đặt lại mật khẩu hoạt động
- [ ] Backup off-site đã cấu hình (`BACKUP_OFFSITE_DISK`) **và đã thử khôi phục** (mục 4)
- [ ] Admin hệ thống đã bật 2FA; `ADMIN_REQUIRE_2FA=true`
- [ ] Giám sát uptime cho `https://app.example.com/up` (UptimeRobot, Better Stack… miễn phí)
- [ ] (Khuyến nghị) Theo dõi lỗi bằng Sentry/Flare
- [ ] Trang Điều khoản & Chính sách quyền riêng tư (nói rõ: quản trị nội bộ, không thay thế kế toán/thuế; dữ liệu thuộc về khách; đội hỗ trợ chỉ xem khi khách cho phép)

Đã có sẵn trong code:

| Lớp bảo vệ                                                                                                                       | Ở đâu                                              |
| -------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------- |
| Cô lập dữ liệu giữa doanh nghiệp (global scope fail-closed + khóa ngoại kép)                                                     | `app/Modules/Workspace`, migrations                |
| Phân quyền owner/admin/member/viewer                                                                                             | Gate `write-ledger`, `manage-workspace`            |
| Khu admin hệ thống: 404 với người ngoài, bắt buộc 2FA, mọi lần xem số liệu đều ghi nhật ký cả hai phía                           | `EnsurePlatformAdmin`, `SupportAccessGrant`        |
| Giới hạn tần suất: đăng nhập, 2FA, đăng ký, email đặt lại mật khẩu, gửi lại xác minh, nhập CSV, toàn bộ app (300 req/phút/người) | `ThrottleSensitiveRoutes`, Fortify, `throttle:app` |
| Header bảo mật (nosniff, chống clickjacking, Referrer-Policy, Permissions-Policy, CSP cơ bản, HSTS)                              | `SecurityHeaders`                                  |
| Chống CSV injection khi xuất file                                                                                                | `App\Modules\Reporting\Csv::safe`                  |
| Không xóa cứng giao dịch; nhật ký thay đổi append-only                                                                           | `VoidTransaction`, `AuditLog`, `PlatformAuditLog`  |
| Xóa tài khoản: xóa luôn doanh nghiệp chỉ mình sở hữu; chặn nếu doanh nghiệp còn người khác dùng                                  | `DeleteUserAccount`                                |
| Mật khẩu mạnh + kiểm tra lộ lọt (production)                                                                                     | `AppServiceProvider`                               |

## 4. Sao lưu & khôi phục

- Tự động: `microbiz:backup` chạy **02:30 mỗi đêm** (`routes/console.php`) và **trước mỗi lần deploy**; file `pg_dump` dạng custom trong `storage/app/backups/`, giữ `BACKUP_KEEP_DAYS` ngày, copy off-site nếu cấu hình.
- Chạy tay: `php artisan microbiz:backup` · chỉ dọn bản cũ: `php artisan microbiz:backup --prune`

**Khôi phục** (thử định kỳ mỗi tháng trên một database tạm):

```bash
# 1. Bật chế độ bảo trì
php artisan down
# 2. Khôi phục vào database mới, kiểm tra trước khi thay thế
createdb -U postgres microbiz_restore
pg_restore --no-owner --no-privileges -U postgres -d microbiz_restore storage/app/backups/microbiz-YYYYMMDD-HHMMSS.dump
# 3. Kiểm tra số dòng các bảng chính (users, workspaces, transactions, cash_movements)
# 4. Đổi DB_DATABASE trong .env sang microbiz_restore (hoặc đổi tên database), rồi:
php artisan config:cache && php artisan up
```

## 5. Ứng dụng trên điện thoại (PWA)

MicroBiz cài được như app: mở trang trên Chrome (Android) → menu → **Cài đặt ứng dụng**; Safari (iOS) → Chia sẻ → **Thêm vào Màn hình chính**. Service worker chỉ lưu sẵn giao diện và icon; **số liệu tài chính luôn lấy trực tiếp từ server** và không lưu offline. Khi mất mạng sẽ hiện trang "Bạn đang mất kết nối".

## 6. Chưa làm (cần quyết định)

- **Gói cước & thanh toán**: cần chọn cổng thanh toán (Stripe nếu thu USD/quốc tế; VNPay/MoMo/PayOS nếu thu VND trong nước) và bảng giá.
- **PostgreSQL Row-Level Security**: lớp phòng thủ thứ hai cho cô lập dữ liệu — nên làm trước khi có nhiều khách.
- **Mời thành viên vào doanh nghiệp** và **chuyển quyền chủ sở hữu**.
