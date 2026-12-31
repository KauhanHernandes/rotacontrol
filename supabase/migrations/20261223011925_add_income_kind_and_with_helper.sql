/*
# Receitas extras e opção "com ajuda?" por dia

1. Plain-English
   - Financeiro passa a aceitar lançamentos positivos (receitas extras, ex.: bônus,
     reembolso) além de despesas.
   - Cada dia trabalhado ganha a opção "com ajuda?": se sim, o ajudante acumula os
     R$10 do dia; se não, o valor do dia fica integralmente para o dono.

2. Modified Tables
   - `expenses`: nova coluna `kind` (text, 'despesa' | 'receita', default 'despesa').
     Registros existentes continuam sendo despesas.
   - `work_days`: nova coluna `with_helper` (boolean, default true). Registros
     existentes continuam contando para o ajudante.
3. Security
   - Sem mudanças: grants de tabela já cobrem as novas colunas e as policies RLS
     permanecem as mesmas.
*/

ALTER TABLE expenses ADD COLUMN IF NOT EXISTS kind text NOT NULL DEFAULT 'despesa';
ALTER TABLE work_days ADD COLUMN IF NOT EXISTS with_helper boolean NOT NULL DEFAULT true;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'expenses_kind_check'
  ) THEN
    ALTER TABLE expenses ADD CONSTRAINT expenses_kind_check CHECK (kind IN ('despesa', 'receita'));
  END IF;
END $$;
