-- Contador de perguntas da IA (agentes Saúde, Viagens e Estudos) (limite por dia por pessoa).
create table if not exists public.ai_usage (
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  day date not null default current_date,
  count int not null default 0,
  primary key (user_id, day)
);
alter table public.ai_usage enable row level security;
drop policy if exists own_select on public.ai_usage;
create policy own_select on public.ai_usage for select to authenticated using ((select auth.uid()) = user_id);
-- Sem políticas de escrita: só a função abaixo mexe no contador.
create or replace function public.ai_bump(lim int) returns int
language plpgsql security definer set search_path = public as $$
declare n int;
begin
  if auth.uid() is null then return -1; end if;
  insert into ai_usage(user_id, day, count) values (auth.uid(), current_date, 1)
  on conflict (user_id, day) do update set count = ai_usage.count + 1
  where ai_usage.count < lim
  returning count into n;
  return coalesce(n, -1);
end $$;
revoke all on function public.ai_bump(int) from public, anon;
grant execute on function public.ai_bump(int) to authenticated;
