-- Voor de accounts. Eén keer uitvoeren in de SQL Editor, na supabase.sql
alter table public.bestellingen add column if not exists titel text;
alter table public.bestellingen add column if not exists voorbeeld text;
update public.bestellingen set email = lower(email) where email <> lower(email);
create index if not exists bestellingen_email on public.bestellingen (email, aangemaakt desc);
