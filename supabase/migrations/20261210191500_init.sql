-- Contador de bolsillo: esquema inicial. Se puede correr mas de una vez.

-- Tickets analizados. Tabla privada: solo el servidor (secret key) lee y escribe.
create table if not exists public.tickets (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  device_id uuid not null,
  image_path text,
  tipo text not null,
  emisor text,
  rfc_emisor text,
  fecha date,
  subtotal numeric(12,2),
  iva numeric(12,2),
  total numeric(12,2),
  forma_pago text not null,
  categoria text not null,
  descripcion text,
  estado text not null,
  porcentaje_deducible numeric(5,2) not null default 0,
  iva_acreditable numeric(12,2),
  veredicto jsonb not null,
  extraccion jsonb not null
);
create index if not exists tickets_device_created_idx on public.tickets (device_id, created_at desc);
alter table public.tickets enable row level security;
-- Sin politicas a proposito: anon y authenticated no pueden leer ni escribir tickets.

-- Actividad anonima para el muro en vivo (sin datos personales ni fotos).
create table if not exists public.actividad (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  categoria text not null,
  estado text not null,
  total numeric(12,2)
);
create index if not exists actividad_created_idx on public.actividad (created_at desc);
alter table public.actividad enable row level security;
do $$
begin
  if not exists (
    select 1 from pg_policies
    where schemaname = 'public' and tablename = 'actividad' and policyname = 'actividad_lectura_publica'
  ) then
    create policy actividad_lectura_publica on public.actividad
      for select to anon, authenticated using (true);
  end if;
end $$;

grant select on public.actividad to anon, authenticated;
grant all on public.tickets, public.actividad to service_role;

do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'actividad'
  ) then
    alter publication supabase_realtime add table public.actividad;
  end if;
end $$;

-- Bucket privado para las fotos de los tickets.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('tickets', 'tickets', false, 5242880, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do nothing;
