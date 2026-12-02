-- V015: WhatsApp 50-Second Safe-Gap Batch Queue Mode & Customer Name Tracking
ALTER TABLE automation_settings
    ADD COLUMN IF NOT EXISTS whatsapp_dispatch_mode VARCHAR(24) NOT NULL DEFAULT 'QUEUE_MANUAL',
    ADD COLUMN IF NOT EXISTS whatsapp_batch_gap_sec INTEGER NOT NULL DEFAULT 50;

ALTER TABLE whatsapp_outbox
    ADD COLUMN IF NOT EXISTS customer_name VARCHAR(160) NOT NULL DEFAULT '';
