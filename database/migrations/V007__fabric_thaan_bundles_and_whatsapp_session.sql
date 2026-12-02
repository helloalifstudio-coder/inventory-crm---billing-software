-- ============================================================================
-- V007: Fabric Thaan / Bundles, Custom Cut Meters & Headless WhatsApp Session
-- ============================================================================

-- 1. Garments & Fabrics enhancements
ALTER TABLE garments ADD COLUMN IF NOT EXISTS item_type VARCHAR(20) NOT NULL DEFAULT 'garment';
ALTER TABLE garments ADD COLUMN IF NOT EXISTS bundle_count NUMERIC(10, 2) NOT NULL DEFAULT 0;
ALTER TABLE garments ADD COLUMN IF NOT EXISTS meters_per_bundle NUMERIC(10, 2) NOT NULL DEFAULT 0;
ALTER TABLE garments ADD COLUMN IF NOT EXISTS total_meters NUMERIC(12, 3) NOT NULL DEFAULT 0;

-- 2. Bill items enhancements for cut meters
ALTER TABLE bill_items ADD COLUMN IF NOT EXISTS item_type VARCHAR(20) NOT NULL DEFAULT 'garment';
ALTER TABLE bill_items ADD COLUMN IF NOT EXISTS bundle_deducted NUMERIC(10, 2) NOT NULL DEFAULT 0;

-- 3. Automation settings for persistent WhatsApp Web session
ALTER TABLE automation_settings ADD COLUMN IF NOT EXISTS whatsapp_session_status VARCHAR(50) NOT NULL DEFAULT 'DISCONNECTED';
ALTER TABLE automation_settings ADD COLUMN IF NOT EXISTS whatsapp_session_phone VARCHAR(50) DEFAULT '';
ALTER TABLE automation_settings ADD COLUMN IF NOT EXISTS whatsapp_auto_send BOOLEAN NOT NULL DEFAULT TRUE;
