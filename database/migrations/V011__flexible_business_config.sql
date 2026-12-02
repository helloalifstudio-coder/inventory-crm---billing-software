-- ============================================================================
-- V011: FLEXIBLE BUSINESS RULES ENGINE (ZERO HARDCODING)
--       Stores customizable Garment Categories, SKU Prefix, GST Slabs,
--       Payment Modes, Expense Categories, Default Sizes & Low-Stock Threshold
-- ============================================================================

ALTER TABLE store_settings
    ADD COLUMN IF NOT EXISTS business_rules_json JSONB NOT NULL DEFAULT '{
        "sku_prefix": "NB-GG-",
        "sku_padding": 5,
        "gst_enabled": true,
        "gst_threshold": 2500,
        "gst_low_rate": 5,
        "gst_high_rate": 18,
        "low_stock_default": 3,
        "categories": [
            "Handwork Sherwani",
            "Jodhpuri Suit",
            "Indo-Western",
            "Tuxedo & 3-Piece",
            "Kurta Pajama & Jacket",
            "Fabric / Thaan",
            "Accessories (Safa / Mojari / Mala)"
        ],
        "payment_modes": ["Cash", "UPI", "Card", "Split", "Bank Transfer"],
        "expense_categories": [
            "Shop Rent",
            "Electricity & Utilities",
            "Staff Salary",
            "Tailoring & Alteration",
            "Packaging & Bags",
            "Tea / Hospitality",
            "Marketing & Ads",
            "Shop Maintenance",
            "Other"
        ],
        "sizes": ["36", "38", "40", "42", "44", "46", "48", "Free", "Meter"]
    }'::jsonb;
