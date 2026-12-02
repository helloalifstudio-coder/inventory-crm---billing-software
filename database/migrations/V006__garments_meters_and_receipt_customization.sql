-- ============================================================================
-- V006: Raw Fabrics (Meters), Receipt Customization & Sequential Counter
-- ============================================================================

-- 1. Upgrade stock and bill quantities to decimal for Meters / Fabrics
ALTER TABLE garments ADD COLUMN IF NOT EXISTS uom VARCHAR(20) NOT NULL DEFAULT 'Pcs';
ALTER TABLE garments ALTER COLUMN stock_qty TYPE NUMERIC(12, 3);
ALTER TABLE garments ALTER COLUMN min_stock_alert TYPE NUMERIC(12, 3);

ALTER TABLE bills ALTER COLUMN total_qty TYPE NUMERIC(12, 3);
ALTER TABLE bill_items ALTER COLUMN qty TYPE NUMERIC(12, 3);
ALTER TABLE bill_items ADD COLUMN IF NOT EXISTS uom VARCHAR(20) NOT NULL DEFAULT 'Pcs';

-- 2. Thermal Receipt Customization fields in store_settings
ALTER TABLE store_settings ADD COLUMN IF NOT EXISTS show_gstin_on_receipt BOOLEAN NOT NULL DEFAULT TRUE;
ALTER TABLE store_settings ADD COLUMN IF NOT EXISTS receipt_footer_text TEXT DEFAULT 'Thank you for shopping with us! Exchange within 7 days with original tag.';
ALTER TABLE store_settings ADD COLUMN IF NOT EXISTS instagram_handle VARCHAR(100) DEFAULT '';
ALTER TABLE store_settings ADD COLUMN IF NOT EXISTS website_url VARCHAR(255) DEFAULT '';
ALTER TABLE store_settings ADD COLUMN IF NOT EXISTS qr_code_type VARCHAR(50) DEFAULT 'WEBSITE'; -- WEBSITE | UPI | REVIEW | NONE
ALTER TABLE store_settings ADD COLUMN IF NOT EXISTS upi_id VARCHAR(100) DEFAULT '';

-- 3. Dedicated Sequential Invoice Counter (Guarantees zero jumps)
CREATE TABLE IF NOT EXISTS bill_sequence (
    id INT PRIMARY KEY DEFAULT 1,
    current_val INT NOT NULL DEFAULT 0,
    prefix VARCHAR(20) NOT NULL DEFAULT 'INV-'
);

INSERT INTO bill_sequence (id, current_val, prefix)
VALUES (1, COALESCE((SELECT COUNT(*) FROM bills), 0), 'INV-')
ON CONFLICT (id) DO NOTHING;

-- 4. Enable foreign key cascade for clean bill deletion
ALTER TABLE bill_items DROP CONSTRAINT IF EXISTS bill_items_bill_id_fkey;
DO $$ 
BEGIN 
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'bill_items_bill_id_fkey') THEN
        ALTER TABLE bill_items ADD CONSTRAINT bill_items_bill_id_fkey FOREIGN KEY (bill_id) REFERENCES bills(id) ON DELETE CASCADE;
    END IF;
END $$;

DO $$ 
BEGIN 
    IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'bill_payments') THEN
        ALTER TABLE bill_payments DROP CONSTRAINT IF EXISTS bill_payments_bill_id_fkey;
        ALTER TABLE bill_payments ADD CONSTRAINT bill_payments_bill_id_fkey FOREIGN KEY (bill_id) REFERENCES bills(id) ON DELETE CASCADE;
    END IF;
END $$;
