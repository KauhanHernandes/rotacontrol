/*
# Controle de Rotas MEI — tabelas principais

1. Plain-English
   App para entregador MEI registrar dias trabalhados na rota (percentual concluído),
   valores a receber dele mesmo, ganhos do ajudante (R$10/dia) e despesas.
   Single-tenant, sem login: dados compartilhados do próprio negócio do usuário.

2. New Tables
   - `work_days` — um registro por dia trabalhado:
     - `id` (uuid, pk), `work_date` (date, único, not null)
     - `route_percent` (numeric 5-100, not null) — porcentagem da rota entregue
     - `my_earning` (numeric >= 0, not null) — valor calculado do dono (100 ou 110)
     - `helper_paid` (boolean, default false) — se os R$10 do ajudante já foram pagos
     - `notes` (text)
     - `created_at`
   - `expenses` — despesas do negócio (combustível, etc.):
     - `id` (uuid pk), `expense_date` (date not null)
     - `description` (text not null), `amount` (numeric > 0, not null)
     - `category` (text, default 'outros'), `created_at`
   - `helper_payments` — pagamentos ao ajudante:
     - `id` (uuid pk), `payment_date` (date not null), `amount` (numeric > 0, not null)
     - `notes` (text), `created_at`
   - `keepalive` — tabela pingada pelo app e por edge function para manter o banco ativo:
     - `id` (int pk), `last_ping` timestamptz
3. Security
   - RLS habilitado em todas as tabelas.
   - Policies "TO anon, authenticated USING/WITH CHECK (true)" (app sem login,
     dados intencionalmente públicos/único dono).
   - GRANT SELECT/INSERT/UPDATE/DELETE nas 3 tabelas de dados; SELECT/UPDATE no keepalive.
*/

CREATE TABLE IF NOT EXISTS work_days (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  work_date date NOT NULL UNIQUE,
  route_percent numeric NOT NULL CHECK (route_percent >= 0 AND route_percent <= 100),
  my_earning numeric NOT NULL DEFAULT 0 CHECK (my_earning >= 0),
  helper_paid boolean NOT NULL DEFAULT false,
  notes text,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS expenses (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  expense_date date NOT NULL DEFAULT CURRENT_DATE,
  description text NOT NULL,
  amount numeric NOT NULL CHECK (amount > 0),
  category text NOT NULL DEFAULT 'outros',
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS helper_payments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  payment_date date NOT NULL DEFAULT CURRENT_DATE,
  amount numeric NOT NULL CHECK (amount > 0),
  notes text,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS keepalive (
  id integer PRIMARY KEY,
  last_ping timestamptz NOT NULL DEFAULT now()
);

INSERT INTO keepalive (id) VALUES (1) ON CONFLICT (id) DO NOTHING;

CREATE INDEX IF NOT EXISTS idx_work_days_date ON work_days (work_date DESC);
CREATE INDEX IF NOT EXISTS idx_expenses_date ON expenses (expense_date DESC);
CREATE INDEX IF NOT EXISTS idx_helper_payments_date ON helper_payments (payment_date DESC);

ALTER TABLE work_days ENABLE ROW LEVEL SECURITY;
ALTER TABLE expenses ENABLE ROW LEVEL SECURITY;
ALTER TABLE helper_payments ENABLE ROW LEVEL SECURITY;
ALTER TABLE keepalive ENABLE ROW LEVEL SECURITY;

GRANT SELECT, INSERT, UPDATE, DELETE ON work_days TO anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON expenses TO anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON helper_payments TO anon, authenticated;
GRANT SELECT, UPDATE ON keepalive TO anon, authenticated;
GRANT SELECT, UPDATE ON keepalive TO service_role;

DROP POLICY IF EXISTS "work_days_public_crud" ON work_days;
CREATE POLICY "work_days_public_crud" ON work_days FOR SELECT TO anon, authenticated USING (true);
DROP POLICY IF EXISTS "work_days_public_insert" ON work_days;
CREATE POLICY "work_days_public_insert" ON work_days FOR INSERT TO anon, authenticated WITH CHECK (true);
DROP POLICY IF EXISTS "work_days_public_update" ON work_days;
CREATE POLICY "work_days_public_update" ON work_days FOR UPDATE TO anon, authenticated USING (true) WITH CHECK (true);
DROP POLICY IF EXISTS "work_days_public_delete" ON work_days;
CREATE POLICY "work_days_public_delete" ON work_days FOR DELETE TO anon, authenticated USING (true);

DROP POLICY IF EXISTS "expenses_public_crud" ON expenses;
CREATE POLICY "expenses_public_crud" ON expenses FOR SELECT TO anon, authenticated USING (true);
DROP POLICY IF EXISTS "expenses_public_insert" ON expenses;
CREATE POLICY "expenses_public_insert" ON expenses FOR INSERT TO anon, authenticated WITH CHECK (true);
DROP POLICY IF EXISTS "expenses_public_update" ON expenses;
CREATE POLICY "expenses_public_update" ON expenses FOR UPDATE TO anon, authenticated USING (true) WITH CHECK (true);
DROP POLICY IF EXISTS "expenses_public_delete" ON expenses;
CREATE POLICY "expenses_public_delete" ON expenses FOR DELETE TO anon, authenticated USING (true);

DROP POLICY IF EXISTS "helper_payments_public_crud" ON helper_payments;
CREATE POLICY "helper_payments_public_crud" ON helper_payments FOR SELECT TO anon, authenticated USING (true);
DROP POLICY IF EXISTS "helper_payments_public_insert" ON helper_payments;
CREATE POLICY "helper_payments_public_insert" ON helper_payments FOR INSERT TO anon, authenticated WITH CHECK (true);
DROP POLICY IF EXISTS "helper_payments_public_update" ON helper_payments;
CREATE POLICY "helper_payments_public_update" ON helper_payments FOR UPDATE TO anon, authenticated USING (true) WITH CHECK (true);
DROP POLICY IF EXISTS "helper_payments_public_delete" ON helper_payments;
CREATE POLICY "helper_payments_public_delete" ON helper_payments FOR DELETE TO anon, authenticated USING (true);

DROP POLICY IF EXISTS "keepalive_public_select" ON keepalive;
CREATE POLICY "keepalive_public_select" ON keepalive FOR SELECT TO anon, authenticated USING (true);
DROP POLICY IF EXISTS "keepalive_public_update" ON keepalive;
CREATE POLICY "keepalive_public_update" ON keepalive FOR UPDATE TO anon, authenticated USING (true) WITH CHECK (true);
