/*
# Correção: valor padrão para route_percent

1. Plain-English
   O formulário deixou de enviar a porcentagem da rota (removida), mas a coluna
   route_percent é NOT NULL sem default — todo insert/upsert falhava com
   "null value in column route_percent". Aqui a coluna recebe um default (100),
   preservando dados históricos e permitindo os novos registros sem percentual.

2. Modified Tables
   - `work_days`: coluna `route_percent` passa a ter DEFAULT 100.
3. Security
   - Sem mudanças.
*/

ALTER TABLE work_days ALTER COLUMN route_percent SET DEFAULT 100;
