-- Meus Pets: animais, rotinas de cuidado, histórico, carteira de saúde e ligação com Finanças.
-- Cada pessoa só enxerga os próprios dados (RLS). Colar no SQL Editor do Supabase e clicar Run (uma vez só).

-- 1) Os animais.
create table public.pets (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null default auth.uid() references auth.users(id) on delete cascade,
  name        text not null check (length(name) between 1 and 60),
  species     text not null default 'cachorro',
  species_other text,
  breed       text,
  sex         text check (sex in ('macho', 'femea')),
  birth       date,
  birth_approx boolean not null default false,
  weight      numeric(6,2),
  notes       text,
  photo_path  text,
  vet_name    text,
  vet_phone   text,
  created_at  timestamptz not null default now()
);

-- 2) Rotinas e cuidados (alimentação, passeio, remédio...). Horários no fuso de Brasília.
create table public.pet_routines (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null default auth.uid() references auth.users(id) on delete cascade,
  pet_id      uuid not null references public.pets(id) on delete cascade,
  category    text not null default 'outro',
  title       text not null,
  start_date  date not null default current_date,
  times       text[] not null default array['09:00'],
  repeat      text not null default 'daily' check (repeat in ('once', 'daily', 'weekly', 'monthly', 'every')),
  weekdays    int[] not null default '{}',
  every_days  int check (every_days between 1 and 365),
  notify      boolean not null default true,
  active      boolean not null default true,
  notes       text,
  created_at  timestamptz not null default now()
);

-- 3) Histórico: cada vez que um cuidado foi feito, pulado ou adiado.
create table public.pet_logs (
  id           uuid primary key default gen_random_uuid(),
  user_id      uuid not null default auth.uid() references auth.users(id) on delete cascade,
  routine_id   uuid not null references public.pet_routines(id) on delete cascade,
  pet_id       uuid not null references public.pets(id) on delete cascade,
  due_at       timestamptz not null,
  status       text not null default 'done' check (status in ('done', 'skipped', 'snoozed')),
  snooze_until timestamptz,
  done_at      timestamptz not null default now(),
  unique (routine_id, due_at)
);

-- 4) Carteira de saúde: vacinas, consultas, remédios, alergias, peso...
create table public.pet_health (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null default auth.uid() references auth.users(id) on delete cascade,
  pet_id     uuid not null references public.pets(id) on delete cascade,
  kind       text not null default 'obs',
  title      text not null,
  date       date,
  next_date  date,
  weight     numeric(6,2),
  notes      text,
  created_at timestamptz not null default now()
);

alter table public.pets enable row level security;
alter table public.pet_routines enable row level security;
alter table public.pet_logs enable row level security;
alter table public.pet_health enable row level security;
create policy "pets dono" on public.pets for all using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "pet_routines dono" on public.pet_routines for all using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "pet_logs dono" on public.pet_logs for all using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "pet_health dono" on public.pet_health for all using (user_id = auth.uid()) with check (user_id = auth.uid());
create index pet_routines_pet on public.pet_routines (pet_id);
create index pet_logs_routine on public.pet_logs (routine_id, due_at);
create index pet_health_pet on public.pet_health (pet_id);

-- 5) Finanças: gasto de pet é um lançamento normal, só que marcado com o animal (nada de sistema paralelo).
alter table public.fin_transactions add column pet_id uuid references public.pets(id) on delete set null;
alter table public.fin_transactions add column pet_cat text;
alter table public.fin_recurring add column pet_id uuid references public.pets(id) on delete set null;
alter table public.fin_recurring add column pet_cat text;

-- 6) Fotos e documentos de saúde usam o mesmo lugar dos outros anexos.
alter table public.attachments drop constraint attachments_owner_table_check;
alter table public.attachments add constraint attachments_owner_table_check
  check (owner_table in ('notes', 'projects', 'tasks', 'inbox', 'events', 'fin_transactions', 'fin_goals', 'pets', 'pet_health'));

-- 7) Avisos de cuidados já mandados ao celular (para não repetir). Só o servidor mexe.
create table public.pet_push_sent (
  routine_id uuid not null references public.pet_routines(id) on delete cascade,
  at         timestamptz not null,
  endpoint   text not null,
  due_at     timestamptz not null,
  tok        uuid not null default gen_random_uuid() unique,
  sent_at    timestamptz not null default now(),
  primary key (routine_id, at, endpoint)
);
alter table public.pet_push_sent enable row level security;

-- 8) Carteira de vacinação, receitas e exames também podem ser PDF.
update storage.buckets
  set allowed_mime_types = array['image/jpeg', 'image/png', 'image/webp', 'image/gif', 'image/heic', 'image/heif', 'application/pdf']
  where id = 'anexos';
