-- ============================================================================
-- V009: CFO Financial Engine, Live Profit COGS Snapshot, Staff Smart Calendar,
-- Shop Expenses & Maintenance, Wholesale Payables & Business Document Vault
-- ============================================================================

-- 1. Snapshot unit_cost on bill_items for permanent historical profit accuracy
ALTER TABLE bill_items ADD COLUMN IF NOT EXISTS unit_cost NUMERIC(12, 2) NOT NULL DEFAULT 0;

UPDATE bill_items bi
SET unit_cost = COALESCE(g.cost_price, 0)
FROM garments g
WHERE bi.garment_id = g.id AND bi.unit_cost = 0;

-- 2. Staff Master & Smart Attendance Calendar
CREATE TABLE IF NOT EXISTS staff_members (
    id BIGSERIAL PRIMARY KEY,
    full_name VARCHAR(150) NOT NULL,
    role VARCHAR(80) NOT NULL DEFAULT 'Sales Executive',
    phone VARCHAR(30) DEFAULT '',
    monthly_salary NUMERIC(12, 2) NOT NULL DEFAULT 0,
    join_date DATE DEFAULT CURRENT_DATE,
    active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS staff_attendance (
    id BIGSERIAL PRIMARY KEY,
    staff_id BIGINT NOT NULL REFERENCES staff_members(id) ON DELETE CASCADE,
    att_date DATE NOT NULL,
    status VARCHAR(20) NOT NULL DEFAULT 'PRESENT',
    advance_taken NUMERIC(12, 2) NOT NULL DEFAULT 0,
    remarks TEXT DEFAULT '',
    UNIQUE (staff_id, att_date)
);

-- 3. Unified Operating Expenses, Staff Salaries & Shop Maintenance History
CREATE TABLE IF NOT EXISTS shop_expenses (
    id BIGSERIAL PRIMARY KEY,
    expense_date DATE NOT NULL DEFAULT CURRENT_DATE,
    expense_type VARCHAR(40) NOT NULL DEFAULT 'DAILY',
    category VARCHAR(80) NOT NULL DEFAULT 'General',
    title VARCHAR(200) NOT NULL,
    staff_id BIGINT REFERENCES staff_members(id) ON DELETE SET NULL,
    salary_month VARCHAR(7) DEFAULT '',
    amount NUMERIC(12, 2) NOT NULL DEFAULT 0,
    status VARCHAR(20) NOT NULL DEFAULT 'PAID',
    due_date DATE,
    paid_at TIMESTAMP,
    payment_mode VARCHAR(30) DEFAULT 'Cash',
    pdf_path TEXT DEFAULT '',
    notes TEXT DEFAULT '',
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- 4. Upgrade purchase_bills for Wholesale Pending Bills & Partial Payments
ALTER TABLE purchase_bills ADD COLUMN IF NOT EXISTS amount_paid NUMERIC(12, 2) NOT NULL DEFAULT 0;
ALTER TABLE purchase_bills ADD COLUMN IF NOT EXISTS balance_pending NUMERIC(12, 2) NOT NULL DEFAULT 0;
ALTER TABLE purchase_bills ADD COLUMN IF NOT EXISTS payment_status VARCHAR(20) NOT NULL DEFAULT 'PENDING';
ALTER TABLE purchase_bills ADD COLUMN IF NOT EXISTS due_date DATE;
ALTER TABLE purchase_bills ADD COLUMN IF NOT EXISTS garment_summary TEXT DEFAULT '';

CREATE TABLE IF NOT EXISTS supplier_payments (
    id BIGSERIAL PRIMARY KEY,
    purchase_bill_id BIGINT NOT NULL REFERENCES purchase_bills(id) ON DELETE CASCADE,
    supplier_id BIGINT REFERENCES suppliers(id) ON DELETE SET NULL,
    amount NUMERIC(12, 2) NOT NULL,
    payment_mode VARCHAR(30) DEFAULT 'Cash',
    payment_date DATE NOT NULL DEFAULT CURRENT_DATE,
    remarks TEXT DEFAULT '',
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- 5. Organized Business Document Vault & File Storage
CREATE TABLE IF NOT EXISTS business_files (
    id BIGSERIAL PRIMARY KEY,
    title VARCHAR(200) NOT NULL,
    category VARCHAR(60) NOT NULL DEFAULT 'legal_other',
    original_name VARCHAR(255) NOT NULL,
    stored_rel_path TEXT NOT NULL,
    mime_type VARCHAR(120) DEFAULT '',
    file_ext VARCHAR(20) DEFAULT '',
    file_size_bytes BIGINT NOT NULL DEFAULT 0,
    tags VARCHAR(255) DEFAULT '',
    linked_ref VARCHAR(120) DEFAULT '',
    notes TEXT DEFAULT '',
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- Performance indexes for instant BI charts & vault search
CREATE INDEX IF NOT EXISTS idx_shop_expenses_date_status ON shop_expenses (expense_date DESC, status);
CREATE INDEX IF NOT EXISTS idx_staff_attendance_staff_date ON staff_attendance (staff_id, att_date);
CREATE INDEX IF NOT EXISTS idx_purchase_bills_status ON purchase_bills (payment_status, due_date);
CREATE INDEX IF NOT EXISTS idx_business_files_cat_date ON business_files (category, created_at DESC);
