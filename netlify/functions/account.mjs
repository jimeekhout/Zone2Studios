import { json, PRIJZEN, rijen, veilig } from '../lib/winkel.mjs';
import { emailVan, leesKoek, legeKoeken, metKoeken, sessieKoeken, vernieuw } from '../lib/account.mjs';
export default veilig(async req => {
  let koeken = [], email = await emailVan(leesKoek(req, 'z2_a'));
  if (!email) {
    const s = await vernieuw(leesKoek(req, 'z2_r'));
    if (s && (email = await emailVan(s.access_token))) koeken = sessieKoeken(s);
  }
  if (!email) return metKoeken(json({ ingelogd: false }), leesKoek(req, 'z2_r') ? legeKoeken() : []);
  if (new URL(req.url).searchParams.has('kort')) return metKoeken(json({ ingelogd: true, email }), koeken);
  const lijst = await rijen(`email=eq.${encodeURIComponent(email)}&status=neq.nieuw&order=aangemaakt.desc&limit=100`);
  return metKoeken(json({ ingelogd: true, email, bestellingen: lijst.map(b => ({
    nummer: b.id.slice(0, 8), datum: b.aangemaakt, status: b.status === 'drukker_fout' ? 'betaald' : b.status, soort: b.soort, maat: PRIJZEN[b.maat]?.naam || b.maat,
    bedrag: Number(b.bedrag), test: b.test, titel: b.titel || '', voorbeeld: b.voorbeeld || null, liggend: b.liggend, verlopen: b.bestand_weg,
    link: `bedankt.html?b=${b.id}&t=${b.token}`,
  })) }), koeken);
});
export const config = { path: '/api/account', method: 'GET' };
