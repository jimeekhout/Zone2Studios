import { Fout, json, lees, sb, veilig } from '../lib/winkel.mjs';
import { eigenSite, emailVan, isSleutel, leesKoek, legeKoeken, metKoeken, sessieKoeken } from '../lib/account.mjs';
export default veilig(async req => {
  eigenSite(req);
  const b = await lees(req);
  if (b.uit === true) {
    const t = leesKoek(req, 'z2_a');
    if (isSleutel(t)) await sb('/auth/v1/logout?scope=local', { method: 'POST', headers: { Authorization: `Bearer ${t}` } }).catch(() => {});
    return metKoeken(json({ ok: true }), legeKoeken());
  }
  if (!isSleutel(b.refresh_token) || !await emailVan(b.access_token)) throw new Fout('Deze inloglink werkt niet meer. Vraag een nieuwe aan.', 401);
  return metKoeken(json({ ok: true }), sessieKoeken(b));
});
export const config = { path: '/api/sessie', method: 'POST' };
