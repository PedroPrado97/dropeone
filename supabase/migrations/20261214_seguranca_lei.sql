-- Drope One · reforço de segurança e registro do aceite dos termos (14/dez/2026)
-- Pode colar inteiro no SQL Editor do Supabase e clicar Run. Rodar duas vezes não estraga nada.

-- 1) Visitante sem login (anon) não tem nada a fazer direto nas tabelas: tudo passa pelo login
--    ou pelas funções do servidor. A tranca (RLS) já barrava; agora nem a porta existe.
do $$
declare t record;
begin
  for t in select tablename from pg_tables where schemaname = 'public' loop
    execute format('revoke all on table public.%I from anon', t.tablename);
  end loop;
end $$;

-- 2) Tabelas internas (segredos, controle de envios, compras, lista de convidados):
--    só o servidor (service role) mexe. Ninguém logado lê nem escreve.
revoke all on table public.app_secrets, public.push_sent, public.pet_push_sent,
  public.purchases, public.signup_allowlist from anon, authenticated;

-- 3) Regras dos Pets e dos lembretes valem só para quem está logado (antes valiam para "todos",
--    o que já era seguro porque checam o dono, mas assim fica igual ao resto).
alter policy "pets dono" on public.pets to authenticated;
alter policy "pet_routines dono" on public.pet_routines to authenticated;
alter policy "pet_logs dono" on public.pet_logs to authenticated;
alter policy "pet_health dono" on public.pet_health to authenticated;
alter policy "push_subs dono" on public.push_subs to authenticated;

-- 4) Registro do aceite dos Termos e da Privacidade (prova de consentimento, LGPD/GDPR).
--    Cada aceite vira uma linha que não pode ser editada nem apagada pela pessoa.
create table if not exists public.consents (
  id bigint generated always as identity primary key,
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  kind text not null default 'terms',
  version text not null,
  lang text,
  user_agent text,
  accepted_at timestamptz not null default now()
);
create index if not exists consents_user_idx on public.consents(user_id, accepted_at desc);
alter table public.consents enable row level security;
revoke all on table public.consents from anon, authenticated;
grant select, insert on table public.consents to authenticated;
drop policy if exists consents_own_select on public.consents;
create policy consents_own_select on public.consents for select to authenticated
  using ((select auth.uid()) = user_id);
drop policy if exists consents_own_insert on public.consents;
create policy consents_own_insert on public.consents for insert to authenticated
  with check ((select auth.uid()) = user_id and accepted_at > now() - interval '1 minute');
