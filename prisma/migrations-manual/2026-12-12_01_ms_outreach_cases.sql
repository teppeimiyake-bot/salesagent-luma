BEGIN;

CREATE TABLE IF NOT EXISTS ms_case_offices (
  tenant_id text NOT NULL DEFAULT '' REFERENCES tenants(id),
  name text NOT NULL CHECK (length(trim(name)) > 0),
  PRIMARY KEY (tenant_id, name)
);

CREATE TABLE IF NOT EXISTS ms_outreach_cases (
  id text PRIMARY KEY,
  tenant_id text NOT NULL DEFAULT '' REFERENCES tenants(id),
  number integer NOT NULL CHECK (number > 0),
  kind text NOT NULL,
  office text,
  requested date,
  delivery date,
  quantity integer CHECK (quantity >= 0),
  sent integer CHECK (sent >= 0),
  sheet text,
  delivered boolean NOT NULL DEFAULT false,
  invoiced boolean NOT NULL DEFAULT false,
  notes text NOT NULL DEFAULT '',
  version integer NOT NULL DEFAULT 1,
  created_at timestamp(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE (tenant_id, number),
  FOREIGN KEY (tenant_id, office) REFERENCES ms_case_offices(tenant_id, name)
);
CREATE INDEX IF NOT EXISTS ms_outreach_cases_tenant_id_delivery_idx
  ON ms_outreach_cases(tenant_id, delivery);

COMMIT;
