-- V014: Persistent WhatsApp Background Outbox Queue with Auto-Retry & PDF Attachment Linking
CREATE TABLE IF NOT EXISTS whatsapp_outbox (
    id SERIAL PRIMARY KEY,
    bill_id INTEGER NULL,
    bill_no VARCHAR(64) NOT NULL DEFAULT '',
    phone_digits VARCHAR(32) NOT NULL,
    message_text TEXT NOT NULL,
    pdf_path TEXT NOT NULL DEFAULT '',
    status VARCHAR(24) NOT NULL DEFAULT 'PENDING', -- PENDING, SENDING, SENT, FAILED, QR_REQUIRED, INVALID_NUMBER
    attempts INTEGER NOT NULL DEFAULT 0,
    max_attempts INTEGER NOT NULL DEFAULT 5,
    last_error TEXT NOT NULL DEFAULT '',
    next_retry_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    sent_at TIMESTAMPTZ NULL
);

CREATE INDEX IF NOT EXISTS idx_wa_outbox_status_retry ON whatsapp_outbox (status, next_retry_at);
CREATE INDEX IF NOT EXISTS idx_wa_outbox_bill_id ON whatsapp_outbox (bill_id);
