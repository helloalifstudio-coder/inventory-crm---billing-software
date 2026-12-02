-- ============================================================================
-- V013: DIRECT RECEIPT PDF PATH RECORDED ON BILLS TABLE
--       Links every generated customer invoice PDF directly to its bill row
-- ============================================================================

ALTER TABLE bills ADD COLUMN IF NOT EXISTS pdf_path TEXT NOT NULL DEFAULT '';
