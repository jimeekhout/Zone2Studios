import { controleerBestand, eisOpen, Fout, json, lees, startBetaling, veilig, vindBestelling } from '../lib/winkel.mjs';
export default veilig(async req => {
  const m = eisOpen(), { id, token } = await lees(req), b = await vindBestelling(id, token);
  if (!['nieuw', 'wacht', 'geannuleerd'].includes(b.status)) throw new Fout('Deze bestelling is al betaald.', 409);
  if (b.test !== (m !== 'live')) throw new Fout('Deze bestelling is verlopen. Maak een nieuwe.', 409);
  await controleerBestand(b);
  return json({ betaallink: await startBetaling(b, new URL(req.url).origin) });
});
export const config = { path: '/api/betalen', method: 'POST', rateLimit: { windowLimit: 10, windowSize: 60, aggregateBy: ['ip', 'domain'] } };
