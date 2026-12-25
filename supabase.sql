-- Eén keer uitvoeren in Supabase: SQL Editor > New query > plakken > Run
create table if not exists public.bestellingen (
  id uuid primary key,
  token uuid not null,
  aangemaakt timestamptz not null default now(),
  status text not null default 'nieuw'
    check (status in ('nieuw','wacht','geannuleerd','betaald','bij_drukker','drukker_fout')),
  test boolean not null,
  soort text not null check (soort in ('print','digitaal')),
  maat text not null,
  liggend boolean not null,
  afloop boolean not null default false,
  bedrag numeric(8,2) not null,
  naam text not null,
  email text not null,
  adres jsonb,
  akkoord_op timestamptz not null,
  mollie_id text,
  prodigi_id text,
  mail_verzonden boolean not null default false,
  bestand_weg boolean not null default false
);
create index if not exists bestellingen_aangemaakt on public.bestellingen (aangemaakt);

-- Niemand kan er via de browser bij; alleen de server met de geheime sleutel
alter table public.bestellingen enable row level security;
revoke all on public.bestellingen from anon, authenticated;
grant select, insert, update, delete on public.bestellingen to service_role;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('posters', 'posters', false, 52428800, array['image/png'])
on conflict (id) do nothing;
