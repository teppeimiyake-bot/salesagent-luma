BEGIN;
ALTER TABLE deal_products
  DROP CONSTRAINT deal_products_sales_support_monthly,
  DROP COLUMN monthly_fee,
  DROP COLUMN contract_months,
  DROP COLUMN contract_start_month;
COMMIT;
