import { Fout, J, sb } from './winkel.mjs';
/* Inloggen loopt via Supabase Auth. De sleutels van de klant staan in cookies waar geen script op de pagina bij kan */
const koek = (naam, waarde, seconden) => `${naam}=${waarde}; Path=/api; Max-Age=${seconden}; HttpOnly; Secure; SameSite=Lax`;
export const sessieKoeken = s => [koek('z2_a', s.access_token, 3600), koek('z2_r', s.refresh_token, 60 * 86400)];
export const legeKoeken = () => [koek('z2_a', '', 0), koek('z2_r', '', 0)];
export const leesKoek = (req, naam) => (req.headers.get('cookie') || '').split(/; */).find(k => k.startsWith(naam + '='))?.slice(naam.length + 1) || '';
export function eigenSite(req) { if (req.headers.get('origin') !== new URL(req.url).origin) throw new Fout('Ongeldige aanvraag.', 403) }
export const isSleutel = v => typeof v === 'string' && v.length < 5000 && /^[\w.-]+$/.test(v);

/* Geeft het e-mailadres terug, maar alleen als de klant via zijn mailbox is ingelogd */
export async function emailVan(token) {
  if (!isSleutel(token)) return null;
  let u;
  try { u = await (await sb('/auth/v1/user', { headers: { Authorization: `Bearer ${token}` } })).json() }
  catch (e) { if ([401, 403, 404].includes(e.status)) return null; throw e }
  // Een wachtwoord of anoniem account bewijst niet dat het adres van de klant is
  let via; try { via = JSON.parse(Buffer.from(token.split('.')[1], 'base64url')).amr } catch { return null }
  if (!u.email || !u.email_confirmed_at || !Array.isArray(via) || !via.length || via.some(m => ['password', 'anonymous'].includes(m.method || m))) return null;
  return u.email.toLowerCase();
}
export async function vernieuw(refresh) {
  if (!isSleutel(refresh)) return null;
  try { return await (await sb('/auth/v1/token?grant_type=refresh_token', { method: 'POST', headers: J, body: JSON.stringify({ refresh_token: refresh }) })).json() }
  catch (e) { if ([400, 401, 403, 404].includes(e.status)) return null; throw e }
}
export function metKoeken(antwoord, koeken) { for (const k of koeken) antwoord.headers.append('Set-Cookie', k); return antwoord }
