-- Tarefas com prioridade e repetição; perfil da pessoa (boas-vindas e tutorial);
-- finanças pessoal x trabalho e "a receber de clientes".

alter table public.tasks
  add column if not exists priority smallint not null default 0,  -- 0 normal, 1 baixa, 2 média, 3 alta
  add column if not exists repeat text;                            -- null, daily, weekdays, weekly, monthly, yearly
alter table public.tasks drop constraint if exists tasks_repeat_check;
alter table public.tasks add constraint tasks_repeat_check check (repeat is null or repeat in ('daily','weekdays','weekly','monthly','yearly'));

alter table public.profiles
  add column if not exists persona text,                           -- estudante, clt, autonomo, empresario, outro
  add column if not exists welcomed boolean not null default false,
  add column if not exists tour_done boolean not null default false;

alter table public.fin_transactions
  add column if not exists scope text not null default 'pessoal'; -- pessoal ou trabalho

create table if not exists public.fin_receivables (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  client text not null,
  description text,
  amount numeric not null,
  due date,
  received_at date,
  created_at timestamptz not null default now()
);
alter table public.fin_receivables enable row level security;
drop policy if exists own_select on public.fin_receivables;
drop policy if exists own_insert on public.fin_receivables;
drop policy if exists own_update on public.fin_receivables;
drop policy if exists own_delete on public.fin_receivables;
create policy own_select on public.fin_receivables for select to authenticated using ((select auth.uid()) = user_id);
create policy own_insert on public.fin_receivables for insert to authenticated with check ((select auth.uid()) = user_id);
create policy own_update on public.fin_receivables for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy own_delete on public.fin_receivables for delete to authenticated using ((select auth.uid()) = user_id);
create index if not exists fin_receivables_user on public.fin_receivables(user_id);
