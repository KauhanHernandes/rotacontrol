/*
# Dados operacionais da rota

1. Plain-English
   A visão da quinzena passa a reproduzir o relatório prático enviado: número da
   rota, km total, km excedente, pacotes, sucessos, insucessos e valor por dia.

2. Modified Tables
   - `work_days`:
     - `route_number` (text, opcional) — identificador da rota.
     - `total_km` (numeric >= 0, default 0) — quilometragem total.
     - `excess_km` (numeric >= 0, default 0) — quilometragem excedente.

3. Security
   - Sem mudanças: grants e policies existentes continuam valendo para as novas colunas.
*/

ALTER TABLE work_days ADD COLUMN IF NOT EXISTS route_number text;
ALTER TABLE work_days ADD COLUMN IF NOT EXISTS total_km numeric NOT NULL DEFAULT 0 CHECK (total_km >= 0);
ALTER TABLE work_days ADD COLUMN IF NOT EXISTS excess_km numeric NOT NULL DEFAULT 0 CHECK (excess_km >= 0);
