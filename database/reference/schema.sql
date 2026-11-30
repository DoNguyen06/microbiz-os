-- MicroBiz OS — PostgreSQL 16 reference schema (Stage 1)
-- Đây là bản tham chiếu; khi khởi tạo Laravel sẽ chuyển thành migrations tương ứng.
-- Quy ước: tiền = BIGINT đơn vị nhỏ nhất (VND exp 0, USD exp 2), luôn > 0.
--          ngày nghiệp vụ = DATE theo giờ địa phương workspace; timestamp = TIMESTAMPTZ (UTC).

CREATE EXTENSION IF NOT EXISTS pgcrypto; -- gen_random_uuid()

-- ───────────────────────── Identity ─────────────────────────
CREATE TABLE users (
    id                 UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name               VARCHAR(120) NOT NULL,
    email              VARCHAR(255) NOT NULL,
    email_verified_at  TIMESTAMPTZ,
    password           VARCHAR(255) NOT NULL,
    locale             VARCHAR(5)   NOT NULL DEFAULT 'vi',
    remember_token     VARCHAR(100),
    created_at         TIMESTAMPTZ  NOT NULL DEFAULT now(),
    updated_at         TIMESTAMPTZ  NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX users_email_unique ON users (lower(email));

-- ───────────────────────── Workspace ─────────────────────────
CREATE TABLE workspaces (
    id                UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    slug              VARCHAR(60)  NOT NULL UNIQUE,
    name              VARCHAR(120) NOT NULL,
    business_profile  VARCHAR(30)  NOT NULL
        CHECK (business_profile IN ('small_business','freelancer','solo_entrepreneur')),
    base_currency     CHAR(3)      NOT NULL DEFAULT 'VND',
    timezone          VARCHAR(64)  NOT NULL DEFAULT 'Asia/Ho_Chi_Minh',
    locale            VARCHAR(5)   NOT NULL DEFAULT 'vi',
    week_starts_on    SMALLINT     NOT NULL DEFAULT 1 CHECK (week_starts_on BETWEEN 0 AND 6),
    owner_id          UUID         NOT NULL REFERENCES users(id),
    created_at        TIMESTAMPTZ  NOT NULL DEFAULT now(),
    updated_at        TIMESTAMPTZ  NOT NULL DEFAULT now(),
    deleted_at        TIMESTAMPTZ
);

CREATE TABLE workspace_members (
    workspace_id  UUID NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
    user_id       UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    role          VARCHAR(20) NOT NULL CHECK (role IN ('owner','admin','member','viewer')),
    joined_at     TIMESTAMPTZ NOT NULL DEFAULT now(),
    PRIMARY KEY (workspace_id, user_id)
);

-- ───────────────────────── Ledger ─────────────────────────
-- Tài khoản tiền: Tiền mặt, Ngân hàng, Ví điện tử...
CREATE TABLE accounts (
    id                     UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    workspace_id           UUID NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
    name                   VARCHAR(80) NOT NULL,
    type                   VARCHAR(20) NOT NULL CHECK (type IN ('cash','bank','ewallet','other')),
    currency               CHAR(3) NOT NULL,
    opening_balance_minor  BIGINT NOT NULL DEFAULT 0,   -- có thể âm (thấu chi)
    opening_balance_date   DATE NOT NULL,
    archived_at            TIMESTAMPTZ,
    created_at             TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at             TIMESTAMPTZ NOT NULL DEFAULT now(),
    UNIQUE (workspace_id, id)                            -- cho FK kép chống cross-tenant
);

CREATE TABLE categories (
    id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    workspace_id  UUID NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
    kind          VARCHAR(10) NOT NULL CHECK (kind IN ('income','expense')),
    code          VARCHAR(40),            -- 'rent','salary','supplies','software','transport','marketing','other'...
    name          VARCHAR(80) NOT NULL,
    color         VARCHAR(9),
    is_system     BOOLEAN NOT NULL DEFAULT false,
    archived_at   TIMESTAMPTZ,
    created_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
    UNIQUE (workspace_id, id),
    UNIQUE (workspace_id, kind, name)
);

-- ───────────────────────── Contacts & Projects ─────────────────────────
CREATE TABLE contacts (
    id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    workspace_id  UUID NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
    kind          VARCHAR(10) NOT NULL DEFAULT 'client' CHECK (kind IN ('client','supplier','both')),
    name          VARCHAR(120) NOT NULL,
    email         VARCHAR(255),
    phone         VARCHAR(30),
    notes         TEXT,
    archived_at   TIMESTAMPTZ,
    created_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
    UNIQUE (workspace_id, id)
);

CREATE TABLE projects (
    id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    workspace_id  UUID NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
    contact_id    UUID,
    name          VARCHAR(120) NOT NULL,
    status        VARCHAR(12) NOT NULL DEFAULT 'active' CHECK (status IN ('planned','active','completed','cancelled')),
    budget_minor  BIGINT CHECK (budget_minor IS NULL OR budget_minor >= 0),
    currency      CHAR(3) NOT NULL,
    starts_on     DATE,
    ends_on       DATE,
    created_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
    UNIQUE (workspace_id, id),
    FOREIGN KEY (workspace_id, contact_id) REFERENCES contacts (workspace_id, id)
);

-- ───────────────────────── Transactions (khoản thu / chi) ─────────────────────────
CREATE TABLE transactions (
    id                UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    workspace_id      UUID NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
    kind              VARCHAR(10) NOT NULL CHECK (kind IN ('income','expense')),
    amount_minor      BIGINT NOT NULL CHECK (amount_minor > 0),
    currency          CHAR(3) NOT NULL,
    transaction_date  DATE NOT NULL,                 -- ngày phát sinh (dùng cho doanh thu/lợi nhuận)
    due_date          DATE,                          -- hạn thanh toán nếu chưa trả
    payment_status    VARCHAR(10) NOT NULL DEFAULT 'unpaid'
        CHECK (payment_status IN ('unpaid','partial','paid')),  -- phái sinh từ cash_movements
    category_id       UUID NOT NULL,
    contact_id        UUID,
    project_id        UUID,
    description       VARCHAR(255),
    reference         VARCHAR(80),                   -- số hóa đơn / mã đơn của người dùng
    voided_at         TIMESTAMPTZ,
    void_reason       VARCHAR(255),
    created_by        UUID REFERENCES users(id),
    updated_by        UUID REFERENCES users(id),
    created_at        TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at        TIMESTAMPTZ NOT NULL DEFAULT now(),
    UNIQUE (workspace_id, id),
    FOREIGN KEY (workspace_id, category_id) REFERENCES categories (workspace_id, id),
    FOREIGN KEY (workspace_id, contact_id)  REFERENCES contacts   (workspace_id, id),
    FOREIGN KEY (workspace_id, project_id)  REFERENCES projects   (workspace_id, id)
);
CREATE INDEX transactions_ws_date_idx    ON transactions (workspace_id, transaction_date) WHERE voided_at IS NULL;
CREATE INDEX transactions_ws_open_idx    ON transactions (workspace_id, kind) WHERE voided_at IS NULL AND payment_status <> 'paid';
CREATE INDEX transactions_ws_project_idx ON transactions (workspace_id, project_id) WHERE project_id IS NOT NULL;

-- ───────────────────────── Cash movements (tiền thật vào / ra) ─────────────────────────
CREATE TABLE cash_movements (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    workspace_id    UUID NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
    account_id      UUID NOT NULL,
    direction       VARCHAR(3)  NOT NULL CHECK (direction IN ('in','out')),
    kind            VARCHAR(24) NOT NULL CHECK (kind IN
                    ('transaction_payment','transfer','owner_contribution','owner_withdrawal','adjustment')),
    amount_minor    BIGINT NOT NULL CHECK (amount_minor > 0),
    currency        CHAR(3) NOT NULL,
    occurred_on     DATE NOT NULL,                   -- ngày tiền thực sự vào/ra (≠ transaction_date)
    transaction_id  UUID,                            -- bắt buộc khi kind = transaction_payment
    transfer_id     UUID,                            -- 2 dòng (out + in) cùng transfer_id
    description     VARCHAR(255),
    voided_at       TIMESTAMPTZ,
    created_by      UUID REFERENCES users(id),
    created_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
    FOREIGN KEY (workspace_id, account_id)     REFERENCES accounts     (workspace_id, id),
    FOREIGN KEY (workspace_id, transaction_id) REFERENCES transactions (workspace_id, id),
    CHECK ((kind = 'transaction_payment') = (transaction_id IS NOT NULL)),
    CHECK ((kind = 'transfer') = (transfer_id IS NOT NULL))
);
CREATE INDEX cash_movements_ws_date_idx ON cash_movements (workspace_id, occurred_on) WHERE voided_at IS NULL;
CREATE INDEX cash_movements_account_idx ON cash_movements (account_id, occurred_on) WHERE voided_at IS NULL;
CREATE INDEX cash_movements_tx_idx      ON cash_movements (transaction_id) WHERE transaction_id IS NOT NULL;

-- ───────────────────────── Audit ─────────────────────────
CREATE TABLE audit_logs (
    id              BIGSERIAL PRIMARY KEY,
    workspace_id    UUID NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
    user_id         UUID REFERENCES users(id),
    action          VARCHAR(40) NOT NULL,            -- created | updated | voided | balance_changed ...
    auditable_type  VARCHAR(60) NOT NULL,
    auditable_id    UUID NOT NULL,
    before          JSONB,
    after           JSONB,
    ip_address      INET,
    user_agent      VARCHAR(255),
    created_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX audit_logs_ws_idx ON audit_logs (workspace_id, created_at DESC);
CREATE INDEX audit_logs_subject_idx ON audit_logs (auditable_type, auditable_id);

-- ───────────────────────── Phase 2: AI usage (định nghĩa trước) ─────────────────────────
CREATE TABLE ai_usage_logs (
    id                   BIGSERIAL PRIMARY KEY,
    workspace_id         UUID NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
    user_id              UUID REFERENCES users(id),
    task                 VARCHAR(40) NOT NULL,       -- categorize | receipt_extract | monthly_explain ...
    provider             VARCHAR(30) NOT NULL,
    model                VARCHAR(60) NOT NULL,
    input_tokens         INTEGER NOT NULL DEFAULT 0,
    output_tokens        INTEGER NOT NULL DEFAULT 0,
    cost_microusd        BIGINT  NOT NULL DEFAULT 0, -- chi phí ước tính, 1e-6 USD
    credits_charged      INTEGER NOT NULL DEFAULT 0,
    status               VARCHAR(12) NOT NULL,       -- ok | error | rate_limited
    created_at           TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX ai_usage_ws_idx ON ai_usage_logs (workspace_id, created_at DESC);

CREATE TABLE ai_credit_ledger (
    id            BIGSERIAL PRIMARY KEY,
    workspace_id  UUID NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
    delta         INTEGER NOT NULL,                  -- + nạp / cấp theo gói, − sử dụng
    reason        VARCHAR(40) NOT NULL,
    usage_log_id  BIGINT REFERENCES ai_usage_logs(id),
    created_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);
