-- Compras da pré-venda (InfinitePay). Só o servidor (service role) mexe aqui; o navegador não vê nada.
create table if not exists public.purchases (
  order_nsu text primary key,
  status text not null default 'pending',      -- pending | paid
  amount int,                                  -- centavos
  paid_amount int,
  capture_method text,
  transaction_nsu text,
  slug text,
  email text,
  user_id uuid references auth.users(id) on delete set null,
  email_sent boolean,
  email_error text,
  created_at timestamptz not null default now(),
  paid_at timestamptz,
  used_at timestamptz                          -- quando virou conta (1 conta por pagamento)
);
alter table public.purchases enable row level security;
revoke all on public.purchases from anon, authenticated;

-- Código de 6 dígitos por e-mail (cadastro em 3 passos).
alter table public.purchases
  add column if not exists code_hash text,
  add column if not exists code_email text,
  add column if not exists code_tries int not null default 0,
  add column if not exists code_sent_at timestamptz,
  add column if not exists code_expires timestamptz,
  add column if not exists code_ok_at timestamptz;

-- O servidor pergunta se um e-mail já tem conta (sem expor a lista de usuários).
create or replace function public.email_has_account(e text) returns boolean
language sql security definer set search_path to '' as $$
  select exists(select 1 from auth.users u where lower(u.email) = lower(e));
$$;
revoke all on function public.email_has_account(text) from public, anon, authenticated;
grant execute on function public.email_has_account(text) to service_role;
