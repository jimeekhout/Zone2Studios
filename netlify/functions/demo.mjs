import { demoBetaling, eisOpen, json, lees, veilig, vindBestelling } from '../lib/winkel.mjs';
export default veilig(async req => {
  eisOpen();
  const { id, token, betaald } = await lees(req);
  await demoBetaling(await vindBestelling(id, token), betaald === true, new URL(req.url).origin);
  return json({ ok: true });
});
export const config = { path: '/api/demo', method: 'POST', rateLimit: { windowLimit: 20, windowSize: 60, aggregateBy: ['ip', 'domain'] } };
