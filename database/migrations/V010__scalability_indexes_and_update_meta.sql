-- ============================================================================
-- V010: ENTERPRISE SCALABILITY INDEXES (100K+ CUSTOMERS / 500K+ BILLS)
--       & MODULAR UPDATE HISTORY TRACKING
-- ============================================================================

CREATE INDEX IF NOT EXISTS idx_bills_created_at_status ON bills (created_at DESC, status);
CREATE INDEX IF NOT EXISTS idx_bills_customer_id ON bills (customer_id);
CREATE INDEX IF NOT EXISTS idx_bill_items_bill_id ON bill_items (bill_id);
CREATE INDEX IF NOT EXISTS idx_bill_items_garment_id ON bill_items (garment_id);
CREATE INDEX IF NOT EXISTS idx_garments_active_sku ON garments (active, sku);
CREATE INDEX IF NOT EXISTS idx_garments_category_active ON garments (category) WHERE active = TRUE;
CREATE INDEX IF NOT EXISTS idx_customers_phone ON customers (phone);
CREATE INDEX IF NOT EXISTS idx_customers_last_purchase ON customers (last_purchase_at DESC NULLS LAST);
CREATE INDEX IF NOT EXISTS idx_stock_ledger_created_at ON stock_ledger (created_at DESC);
CREATE INDEX IF NOT EXISTS idx_shop_expenses_date_status ON shop_expenses (expense_date DESC, status);
CREATE INDEX IF NOT EXISTS idx_purchase_bills_status ON purchase_bills (payment_status, due_date);
CREATE INDEX IF NOT EXISTS idx_staff_attendance_staff_date ON staff_attendance (staff_id, att_date);
CREATE INDEX IF NOT EXISTS idx_business_files_category ON business_files (category, created_at DESC);

CREATE TABLE IF NOT EXISTS app_update_history (
    id BIGSERIAL PRIMARY KEY,
    app_version VARCHAR(32) NOT NULL,
    schema_version VARCHAR(32) NOT NULL DEFAULT 'V010',
    patch_file VARCHAR(255) NOT NULL DEFAULT '',
    notes TEXT NOT NULL DEFAULT '',
    applied_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);
