-- ============================================================================
-- V008: Upgrade All Quantity, Stock Ledger & Total Sold Columns to NUMERIC(12,3)
-- Fixes: "invalid input syntax for type integer: 4.000" across checkout,
-- quick stock adjust, returns, void restock, and Purchase GRN.
-- ============================================================================

ALTER TABLE stock_ledger ALTER COLUMN change_qty TYPE NUMERIC(12, 3);
ALTER TABLE stock_ledger ALTER COLUMN balance_after TYPE NUMERIC(12, 3);
ALTER TABLE garments ALTER COLUMN total_sold TYPE NUMERIC(12, 3);
ALTER TABLE customers ALTER COLUMN total_items_bought TYPE NUMERIC(12, 3);

DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'purchase_bills') THEN
        ALTER TABLE purchase_bills ALTER COLUMN total_qty TYPE NUMERIC(12, 3);
    END IF;
    IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'returns') THEN
        ALTER TABLE returns ALTER COLUMN total_qty TYPE NUMERIC(12, 3);
    END IF;
    IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'return_items') THEN
        ALTER TABLE return_items ALTER COLUMN qty TYPE NUMERIC(12, 3);
    END IF;
END $$;
