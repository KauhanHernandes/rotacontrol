/*
# Controle de pacotes por dia trabalhado

1. Plain-English
   Cada dia passa a registrar quantos pacotes havia na rota e quantas entregas
   com sucesso foram feitas. Os insucessos são a diferença (total − sucessos).
   Com isso o app calcula o percentual de sucesso (sucessos ÷ total × 100) e
   estima o valor a receber comparando o percentual com o histórico de dias
   anteriores (média do valor recebido em dias com percentual parecido).

2. Modified Tables
   - `work_days`:
     - `total_packages` (integer, >= 0, default 0) — total de pacotes da rota.
     - `successful_deliveries` (integer, >= 0, default 0) — entregas com sucesso.
     - Insucessos = total_packages − successful_deliveries (calculado no app).
3. Security
   - Sem mudanças: grants de tabela já cobrem as novas colunas; policies RLS inalteradas.
*/

ALTER TABLE work_days ADD COLUMN IF NOT EXISTS total_packages integer NOT NULL DEFAULT 0 CHECK (total_packages >= 0);
ALTER TABLE work_days ADD COLUMN IF NOT EXISTS successful_deliveries integer NOT NULL DEFAULT 0 CHECK (successful_deliveries >= 0);
