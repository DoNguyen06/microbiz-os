# Chạy MicroBiz OS miễn phí (giai đoạn đầu)

Quyết định hiện tại: **chạy miễn phí cho người dùng, chưa thu phí** → hạ tầng cũng ưu tiên 0 đồng. Khi có người dùng thật thường xuyên, chuyển sang VPS trả phí bằng đúng các script này (xem [05-deployment.md](05-deployment.md)).

> Các gói miễn phí thay đổi thường xuyên. Số liệu dưới đây tra cứu tháng 12/2026 — kiểm tra lại trang chính thức trước khi đăng ký.

## Bộ hạ tầng đề xuất (0 đồng/tháng)

| Thành phần                     | Dịch vụ                                                       | Miễn phí                                                                      | Ghi chú                                                                           |
| ------------------------------ | ------------------------------------------------------------- | ----------------------------------------------------------------------------- | --------------------------------------------------------------------------------- |
| Máy chủ (app + PostgreSQL)     | **Oracle Cloud Always Free** — VM ARM Ampere A1, Ubuntu 24.04 | 2 OCPU + 12 GB RAM (đã giảm từ 4/24 trong năm 2026), ~200 GB đĩa              | Cần thẻ để xác minh. Vùng Singapore gần VN nhưng hay hết chỗ cho VM miễn phí      |
| Tên miền                       | **DuckDNS** (`ten-ban.duckdns.org`)                           | Miễn phí, có HTTPS qua Let's Encrypt                                          | Dùng ngay. Sau này đổi sang tên miền riêng                                        |
| Tên miền riêng (sau)           | **.id.vn**                                                    | Miễn phí 3 năm cho công dân 18–23 tuổi (áp dụng từ 01/01/2027, xác thực CCCD) | Ngoài diện ưu đãi: khoảng 50.000 đ/năm phí duy trì                                |
| HTTPS                          | Let's Encrypt (certbot)                                       | Miễn phí, tự gia hạn                                                          | `setup-server.sh` tự xin chứng chỉ                                                |
| Email xác minh / quên mật khẩu | **Brevo**                                                     | 300 email/ngày                                                                | Gói free chèn chân trang Brevo. Thay thế: Resend 3.000/tháng (cần tên miền riêng) |
| Sao lưu off-site               | **Oracle Object Storage** (S3-compatible)                     | Có trong Always Free                                                          | Cùng tài khoản Oracle; hoặc Cloudflare R2 (10 GB free)                            |
| Deploy tự động                 | GitHub Actions                                                | Miễn phí cho repo public                                                      | Workflow `deploy.yml` đã có sẵn                                                   |
| Giám sát uptime                | UptimeRobot / Better Stack                                    | Gói free                                                                      | Theo dõi `https://<domain>/up`                                                    |

### Rủi ro cần biết (và cách giảm)

- **Oracle có thể thu hồi VM miễn phí** khi tài khoản vượt hạn mức hoặc VM "nhàn rỗi" lâu ngày; nhiều người dùng chuyển tài khoản sang _Pay As You Go_ (vẫn 0 đồng nếu nằm trong hạn mức Always Free) để tránh bị thu hồi — hãy đọc kỹ điều khoản hiện hành. → **Sao lưu off-site là bắt buộc**: nếu mất VM, dựng lại bằng `setup-server.sh` rồi khôi phục bản sao lưu (≈ 30 phút).
- Không đặt VM vượt hạn mức (tối đa 2 OCPU / 12 GB cho tất cả VM A1) — Oracle sẽ vô hiệu hóa **toàn bộ** VM A1.
- Dữ liệu tài chính của người dùng nằm ở máy chủ ngoài Việt Nam → nêu rõ trong Chính sách quyền riêng tư.

### Phương án khác (không khuyên dùng cho dữ liệu thật)

- **Chạy trên máy của bạn + Cloudflare Tunnel**: miễn phí, không cần mở cổng; nhưng máy phải bật 24/7. Hợp để demo cho vài người.
- **Render (app) + Neon/Supabase (DB)**: app ngủ khi không ai dùng (mở lần đầu chậm), Postgres free của Render bị xóa sau một thời gian, Neon/Supabase chỉ ~0,5 GB. Phải viết thêm Dockerfile.
- **Google Cloud e2-micro**: free mãi nhưng chỉ 1 GB RAM và đặt ở Mỹ — chật cho Laravel + PostgreSQL + build.

---

## Từng bước triển khai

### Bước 1 — Tạo VM trên Oracle Cloud (bạn tự làm)

1. Đăng ký tại cloud.oracle.com/free (cần thẻ để xác minh; chọn _Home Region_ kỹ — không đổi được, VM free chỉ tạo ở vùng này).
2. _Compute → Instances → Create instance_:
    - Image: **Ubuntu 24.04** · Shape: **VM.Standard.A1.Flex**, **2 OCPU, 12 GB RAM** (đúng hạn mức mới).
    - Tải về SSH key (hoặc dán public key của bạn).
    - Nếu báo _Out of capacity_: thử lại vào giờ khác hoặc giảm còn 1 OCPU / 6 GB.
3. _Networking → Reserved public IPs_: giữ một IP cố định cho VM (miễn phí).
4. _Networking → Virtual cloud network → Security List_: thêm **Ingress rule** TCP **80** và **443** từ `0.0.0.0/0`.

### Bước 2 — Tên miền DuckDNS (bạn tự làm)

1. Vào duckdns.org, đăng nhập bằng GitHub/Google, tạo subdomain (ví dụ `microbiz-ten-ban`).
2. Điền IP cố định ở Bước 1 → _update ip_.
3. Chờ 1–2 phút, kiểm tra: `ping microbiz-ten-ban.duckdns.org` trả về đúng IP.

### Bước 3 — Cài đặt máy chủ (một lệnh)

SSH vào VM (user mặc định trên Oracle Ubuntu là `ubuntu`):

```bash
ssh -i <key-tải-về> ubuntu@<IP>
git clone https://github.com/DoNguyen06/microbiz-os.git /tmp/microbiz
sudo bash /tmp/microbiz/deploy/setup-server.sh microbiz-ten-ban.duckdns.org email-cua-ban@example.com
```

Script tự cài nginx, PHP 8.4, PostgreSQL, Node 22, tạo database với mật khẩu ngẫu nhiên, file `.env`, queue worker, lịch sao lưu hằng đêm, deploy lần đầu và xin chứng chỉ HTTPS. Khoảng 10–15 phút.

Mở `https://microbiz-ten-ban.duckdns.org` → đăng ký tài khoản. Lúc này email xác minh **chưa gửi thật** (đang ghi vào log) — xem Bước 4. Trong lúc chờ, có thể xác minh tay:

```bash
sudo -u deploy php /var/www/microbiz/current/artisan tinker --execute="App\Models\User::where('email','email-cua-ban@example.com')->update(['email_verified_at'=>now()]);"
sudo -u deploy php /var/www/microbiz/current/artisan microbiz:admin email-cua-ban@example.com
```

### Bước 4 — Email thật bằng Brevo

1. Đăng ký brevo.com (free), _SMTP & API → SMTP_: lấy login và tạo SMTP key; _Senders_: xác minh địa chỉ gửi.
2. Sửa `/var/www/microbiz/shared/.env`:
    ```
    MAIL_MAILER=smtp
    MAIL_HOST=smtp-relay.brevo.com
    MAIL_PORT=587
    MAIL_USERNAME=<login SMTP của Brevo>
    MAIL_PASSWORD=<SMTP key>
    MAIL_FROM_ADDRESS="<địa chỉ đã xác minh>"
    ```
3. `sudo -u deploy php /var/www/microbiz/current/artisan config:cache`

### Bước 5 — Sao lưu off-site bằng Oracle Object Storage

1. _Storage → Buckets → Create bucket_ (ví dụ `microbiz-backups`, Private).
2. _Profile → Customer secret keys → Generate_ → được Access Key + Secret.
3. Thêm vào `.env`:
    ```
    BACKUP_OFFSITE_DISK=s3
    AWS_ACCESS_KEY_ID=<access key>
    AWS_SECRET_ACCESS_KEY=<secret>
    AWS_DEFAULT_REGION=<region, ví dụ ap-singapore-1>
    AWS_BUCKET=microbiz-backups
    AWS_ENDPOINT=https://<namespace>.compat.objectstorage.<region>.oraclecloud.com
    AWS_USE_PATH_STYLE_ENDPOINT=true
    ```
    (_namespace_ xem ở _Tenancy details_.)
4. `config:cache` rồi thử: `sudo -u deploy php /var/www/microbiz/current/artisan microbiz:backup` → bản sao lưu phải xuất hiện trong bucket.

### Bước 6 — Deploy tự động từ GitHub

Mỗi lần đẩy code lên `main` và CI xanh, GitHub tự deploy.

1. Trên máy của bạn: `ssh-keygen -t ed25519 -f microbiz-deploy -N ""` → tạo cặp khóa riêng cho việc deploy.
2. Thêm public key vào server: nội dung `microbiz-deploy.pub` → nối vào `/home/deploy/.ssh/authorized_keys`.
3. Lấy dấu vân tay server: `ssh-keyscan -H <IP>`.
4. GitHub repo → _Settings → Secrets and variables → Actions_ → tạo:
    - `DEPLOY_HOST` = IP (hoặc domain)
    - `DEPLOY_SSH_KEY` = nội dung file `microbiz-deploy` (private)
    - `DEPLOY_KNOWN_HOSTS` = kết quả lệnh ở bước 3
5. Thử: _Actions → deploy → Run workflow_.

Trước khi có các secret này, workflow `deploy` tự bỏ qua — không báo lỗi.

### Bước 7 — Giám sát

UptimeRobot (free): monitor HTTP(s) `https://<domain>/up`, báo qua email khi app sập.

## Chuyển sang tên miền riêng sau này

1. Mua/đăng ký tên miền (ví dụ `.id.vn`), trỏ bản ghi A về IP server.
2. Trên server: sửa `APP_URL` trong `.env`, `server_name` trong `/etc/nginx/sites-available/microbiz`, rồi
   `sudo certbot --nginx -d ten-mien-moi.id.vn` và `config:cache`.
3. Đổi secret `DEPLOY_HOST` nếu dùng domain.

## Nguồn tham khảo (tra cứu 12/2026)

- Oracle Always Free: https://docs.oracle.com/iaas/Content/FreeTier/resourceref.htm · tin giảm hạn mức A1: https://www.linuxtoday.com/blog/oracle-quietly-cuts-free-tier-ampere-a1-resources-in-half/
- Tên miền .id.vn miễn phí 3 năm: https://vietnamnews.vn/economy/1802210/viet-nam-extends-free-id-vn-biz-vn-domain-fees-to-three-years.html
- Brevo free 300 email/ngày: https://www.brevo.com/features/email-api/
- Cloudflare R2 free 10 GB / Tunnel: https://www.cloudflare.com/plans/ · https://developers.cloudflare.com/cloudflare-one/networks/connectors/cloudflare-tunnel/do-more-with-tunnels/trycloudflare/
- Google Cloud e2-micro: https://cloud.google.com/free/docs/compute-getting-started
- So sánh PaaS free: https://render.com/articles/platforms-with-a-real-free-tier-for-developers-in-2026 · https://www.koyeb.com/blog/top-postgresql-database-free-tiers-in-2026
