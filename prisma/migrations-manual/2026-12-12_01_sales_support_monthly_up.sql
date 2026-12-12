BEGIN;
ALTER TABLE deal_products
  ADD COLUMN monthly_fee integer,
  ADD COLUMN contract_months integer,
  ADD COLUMN contract_start_month integer,
  ADD CONSTRAINT deal_products_sales_support_monthly CHECK (
    (monthly_fee IS NULL AND contract_months IS NULL AND contract_start_month IS NULL)
    OR (monthly_fee IS NOT NULL AND contract_months IS NOT NULL AND contract_start_month IS NOT NULL
      AND tenant_id = '22222222-2222-4222-8222-222222222222' AND product_name = '営業支援'
      AND monthly_fee >= 0 AND contract_months > 0
      AND contract_start_month BETWEEN 100001 AND 999912 AND contract_start_month % 100 BETWEEN 1 AND 12
      AND (contract_start_month / 100) * 12 + contract_start_month % 100 - 1 + contract_months::bigint <= 120000
      AND amount IS NOT NULL AND amount = monthly_fee::bigint * contract_months)
  );
COMMIT;
