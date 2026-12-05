-- Aba Admin: o dono cadastra testadores. Cada testador continua vendo só os próprios dados (RLS de todas as tabelas).

-- E-mails liberados pelo admin para criar conta. Só o servidor (service role) mexe aqui.
create table if not exists public.signup_allowlist (
  email text primary key,
  created_at timestamptz not null default now()
);
alter table public.signup_allowlist enable row level security;
revoke all on public.signup_allowlist from anon, authenticated;

-- Cadastro continua fechado: só passa o primeiro usuário (dono) ou um e-mail liberado pelo admin.
create or replace function public.block_extra_signups()
returns trigger language plpgsql security definer set search_path to '' as $$
begin
  if exists (select 1 from auth.users) then
    if not exists (select 1 from public.signup_allowlist a where a.email = lower(new.email)) then
      raise exception 'Cadastro fechado: o DROPPEX é só para convidados.';
    end if;
    delete from public.signup_allowlist a where a.email = lower(new.email);
  end if;
  return new;
end $$;

-- O dono vira admin (app_metadata só o servidor pode mudar).
update auth.users set raw_app_meta_data = raw_app_meta_data || '{"role":"admin"}'::jsonb
where id = 'b093a32f-c298-4fb8-8ebe-97c2ea095e09';
