/*
# Valor livre por dia (sem percentual de rota)

1. Plain-English
   O usuário troca de carro e os valores variam. Em vez de calcular a partir da
   percentagem da rota, agora ele digita:
   - o valor do dia dele (my_earning), livre;
   - o valor do ajudante naquele dia (nova coluna helper_amount), livre.
   A coluna antiga route_percent deixa de ser usada pelo app (mantida no banco
   para não perder dados históricos).

2. Modified Tables
   - `work_days`: nova coluna `helper_amount` (numeric >= 0, default 10) — valor
     a pagar ao ajudante naquele dia, aplicável quando with_helper = true.
3. Security
   - Sem mudanças: grants de tabela já cobrem a nova coluna; policies RLS inalteradas.
*/

ALTER TABLE work_days ADD COLUMN IF NOT EXISTS helper_amount numeric NOT NULL DEFAULT 10 CHECK (helper_amount >= 0);
