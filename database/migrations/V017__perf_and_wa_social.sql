-- V017: Zero-Lag Composite Performance Indexes + WhatsApp Channel Social Link
ALTER TABLE store_settings
    ADD COLUMN IF NOT EXISTS whatsapp_channel_url TEXT NOT NULL DEFAULT '';

CREATE INDEX IF NOT EXISTS idx_bills_created_active ON bills (created_at DESC) WHERE COALESCE(status, 'COMPLETED') NOT IN ('VOID', 'CANCELLED', 'DELETED');
CREATE INDEX IF NOT EXISTS idx_bill_items_bill_id ON bill_items (bill_id);
CREATE INDEX IF NOT EXISTS idx_bill_items_garment_id ON bill_items (garment_id);
CREATE INDEX IF NOT EXISTS idx_garments_active_stock ON garments (active, stock_qty);
CREATE INDEX IF NOT EXISTS idx_shop_expenses_date_status ON shop_expenses (expense_date DESC, status);
CREATE INDEX IF NOT EXISTS idx_staff_att_staff_date ON staff_attendance (staff_id, att_date DESC);
