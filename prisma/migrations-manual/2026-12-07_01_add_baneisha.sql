-- 万映舎を既存のマルチテナント環境に追加する。
-- 実行: node scripts/run-sql.cjs <envファイル> prisma/migrations-manual/2026-12-07_01_add_baneisha.sql
-- 再実行時は法人名・会計年度をこの台本の値に揃え、既存の所属権限は上書きしない。

BEGIN;

INSERT INTO tenants (
  id, code, name, short_name, fiscal_year_start_month, theme_color, sort_order
) VALUES (
  '33333333-3333-4333-8333-333333333333',
  'baneisha', '合同会社万映舎', '万映舎', 10, '#6D28D9', 3
)
ON CONFLICT (code) DO UPDATE SET
  name = EXCLUDED.name,
  short_name = EXCLUDED.short_name,
  fiscal_year_start_month = EXCLUDED.fiscal_year_start_month,
  theme_color = EXCLUDED.theme_color,
  sort_order = EXCLUDED.sort_order;

-- 初期管理者3名。既存の所属・ログイン時の既定会社は変更しない。
INSERT INTO user_tenants (
  id, user_id, tenant_id, permission, role, is_default, cross_tenant_read
)
SELECT gen_random_uuid()::text, u.id, t.id, 'admin', 'manager', false, true
FROM users u
CROSS JOIN tenants t
WHERE u.email IN (
    'teppei.miyake@luma-create.com',
    'ren.sakai@luma-create.com',
    'hana.tominaga@reeasy.jp'
  )
  AND t.code = 'baneisha'
ON CONFLICT (user_id, tenant_id) DO NOTHING;

-- 商談プロセスとリード獲得経由は既存の共通入力候補を初期値にする。
-- 商材・企画提案は法人固有なのでコピーしない。
INSERT INTO pipeline_stages (
  id, tenant_id, value, label, "group", badge_bg, badge_text, active, sort_order
)
SELECT gen_random_uuid()::text, target.id, stage.value, stage.label,
  stage."group", stage.badge_bg, stage.badge_text, stage.active, stage.sort_order
FROM pipeline_stages stage
JOIN tenants source ON source.id = stage.tenant_id AND source.code = 'reagey'
JOIN tenants target ON target.code = 'baneisha'
ON CONFLICT (tenant_id, value) DO NOTHING;

INSERT INTO lead_sources (id, tenant_id, name, active, sort_order)
SELECT gen_random_uuid()::text, target.id, source_item.name,
  source_item.active, source_item.sort_order
FROM lead_sources source_item
JOIN tenants source ON source.id = source_item.tenant_id AND source.code = 'reagey'
JOIN tenants target ON target.code = 'baneisha'
ON CONFLICT (tenant_id, name) DO NOTHING;

COMMIT;
