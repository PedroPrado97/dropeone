-- Lembretes de compromissos no celular (notificação do próprio DROPPEX).

-- 1) Cada celular/navegador que ativou os lembretes.
create table if not exists public.push_subs (
  endpoint   text primary key,
  user_id    uuid not null default auth.uid() references auth.users(id) on delete cascade,
  p256dh     text not null,
  auth       text not null,
  minutes    int  not null default 30 check (minutes between 0 and 1440),
  created_at timestamptz not null default now()
);
alter table public.push_subs enable row level security;
drop policy if exists "push_subs dono" on public.push_subs;
create policy "push_subs dono" on public.push_subs for all
  using (user_id = auth.uid()) with check (user_id = auth.uid());

-- 2) Lembretes já mandados (para não avisar duas vezes). Só o servidor mexe.
create table if not exists public.push_sent (
  event_id uuid not null references public.events(id) on delete cascade,
  endpoint text not null,
  at       timestamptz not null,
  sent_at  timestamptz not null default now(),
  primary key (event_id, at, endpoint)
);
alter table public.push_sent enable row level security;

-- 3) Chaves internas (geradas sozinhas, ninguém vê). Só o servidor mexe.
create table if not exists public.app_secrets (name text primary key, value text not null);
alter table public.app_secrets enable row level security;
insert into public.app_secrets (name, value)
  values ('cron', encode(extensions.gen_random_bytes(24), 'hex'))
  on conflict (name) do nothing;

-- 4) Relógio: a cada 5 minutos o banco chama a função "lembretes".
create extension if not exists pg_cron;
create extension if not exists pg_net;
select cron.unschedule('droppex-lembretes') where exists (select 1 from cron.job where jobname = 'droppex-lembretes');
select cron.schedule('droppex-lembretes', '*/5 * * * *', $$
  select net.http_post(
    url := 'https://mcqysvoyjuezmunmnyya.supabase.co/functions/v1/lembretes',
    headers := jsonb_build_object('Content-Type', 'application/json',
      'x-cron', (select value from public.app_secrets where name = 'cron')),
    body := '{"mode":"cron"}'::jsonb,
    timeout_milliseconds := 20000
  );
$$);
