-- V016: Master ON/OFF Toggle for Supabase OTA Control Plane (paired with cloud_sync_enabled for Neon)
ALTER TABLE automation_settings
    ADD COLUMN IF NOT EXISTS supabase_ota_enabled BOOLEAN NOT NULL DEFAULT TRUE;
