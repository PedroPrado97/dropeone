-- Cidade da pessoa no perfil ("Nome;UF", ex.: "Curitiba;PR").
-- O Calendário usa para mostrar os feriados do estado e da cidade.
alter table public.profiles add column if not exists city text;
