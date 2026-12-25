# Zone2Studios

Website en editor voor routeposters, met bestellen via Mollie en drukken via Prodigi.

- `public/` is de website: `index.html`, `maken.html` (editor) en `bedankt.html`
- `netlify/lib/winkel.mjs` bevat de prijzen, maten en koppelingen
- `supabase.sql` maakt de tabel en de opslag aan

## Instellen
1. Voer `supabase.sql` uit in de SQL Editor van Supabase.
2. Zet deze variabelen in Netlify (Project configuration > Environment variables):

| Naam | Waarde |
|---|---|
| `SUPABASE_URL` | Project-URL van Supabase |
| `SUPABASE_SECRET_KEY` | Geheime sleutel (`sb_secret_...`) |
| `MOLLIE_API_KEY` | `test_...` |
| `PRODIGI_API_KEY` | `sandbox_...` |
| `RESEND_API_KEY`, `MAIL_VAN`, `MAIL_EIGENAAR` | Optioneel, voor mails |

3. Start een nieuwe deploy.

Bestellen gaat alleen open als Mollie en Prodigi allebei een testsleutel hebben, of allebei een `live_`-sleutel.
Zet sleutels nooit in deze repository.

## Demomodus
Zet `DEMO` op `aan` in Netlify om bestellen te testen met alleen Supabase. De betaling is dan nagemaakt en er gaat niets naar de drukker.
De demo stopt vanzelf zodra de sleutels van Mollie en Prodigi zijn ingevuld. Iedereen kan zolang gratis downloaden, dus deel de link dan niet.
