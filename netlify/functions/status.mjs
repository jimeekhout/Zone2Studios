import { bestandLink, eisOpen, json, PRIJZEN, veilig, verwerk, vindBestelling } from '../lib/winkel.mjs';
export default veilig(async req => {
  eisOpen();
  const u = new URL(req.url), q = u.searchParams; let b = await vindBestelling(q.get('b'), q.get('t'));
  // Is het bericht van Mollie nog niet binnen, dan kijken we zelf
  if (b.status === 'wacht' && b.mollie_id?.startsWith('tr_')) { try { await verwerk(b.mollie_id, u.origin) } catch (e) { console.error(e) } b = await vindBestelling(b.id, b.token) }
  const betaald = ['betaald', 'bij_drukker', 'drukker_fout'].includes(b.status);
  return json({
    status: betaald ? 'betaald' : b.status, soort: b.soort, maat: PRIJZEN[b.maat]?.naam, bedrag: Number(b.bedrag), nummer: b.id.slice(0, 8), test: b.test,
    download: betaald && b.soort === 'digitaal' && !b.bestand_weg ? await bestandLink(b.id, 3600, 'zone2studios-poster.png') : null,
  });
});
export const config = { path: '/api/status' };
