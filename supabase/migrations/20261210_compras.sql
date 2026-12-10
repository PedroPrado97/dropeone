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
