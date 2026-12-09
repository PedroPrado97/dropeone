-- 1) Mês em que a conta fixa, a renda ou a dívida começa (AAAA-MM). Vazio = já está valendo.
alter table public.fin_recurring add column if not exists start_ym text;
alter table public.fin_debts add column if not exists start_ym text;

-- 2) Caixinhas: dinheiro separado por objetivo (estilo Nubank).
create table if not exists public.fin_boxes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  name text not null,
  emoji text,
  target numeric,
  created_at timestamptz not null default now()
);
-- Cada vez que guarda (+) ou resgata (−). from_balance = o dinheiro saiu/voltou do saldo das contas.
create table if not exists public.fin_box_moves (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  box_id uuid not null references public.fin_boxes(id) on delete cascade,
  amount numeric not null,
  from_balance boolean not null default true,
  date date not null default current_date,
  created_at timestamptz not null default now()
);
do $$ declare t text; begin
  foreach t in array array['fin_boxes','fin_box_moves'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('drop policy if exists own_select on public.%I', t);
    execute format('drop policy if exists own_insert on public.%I', t);
    execute format('drop policy if exists own_update on public.%I', t);
    execute format('drop policy if exists own_delete on public.%I', t);
    execute format('create policy own_select on public.%I for select to authenticated using ((select auth.uid()) = user_id)', t);
    execute format('create policy own_insert on public.%I for insert to authenticated with check ((select auth.uid()) = user_id)', t);
    execute format('create policy own_update on public.%I for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id)', t);
    execute format('create policy own_delete on public.%I for delete to authenticated using ((select auth.uid()) = user_id)', t);
    execute format('create index if not exists %I on public.%I(user_id)', t || '_user', t);
  end loop;
end $$;
create index if not exists fin_box_moves_box on public.fin_box_moves(box_id);
