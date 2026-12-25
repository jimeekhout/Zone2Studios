import { Fout, J, json, lees, sb, veilig } from '../lib/winkel.mjs';
import { eigenSite } from '../lib/account.mjs';
/* Stuurt een inloglink. Bestaat het account nog niet, dan wordt het aangemaakt */
export default veilig(async req => {
  eigenSite(req);
  const b = await lees(req), email = typeof b.email === 'string' ? b.email.trim().toLowerCase() : '';
  if (email.length > 200 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new Fout('Dit e-mailadres klopt niet.');
  try {
    await sb('/auth/v1/otp?redirect_to=' + encodeURIComponent(new URL(req.url).origin + '/account.html'), { method: 'POST', headers: J, body: JSON.stringify({ email, create_user: true }) });
  } catch (e) {
    console.error(e);
    if (e.status === 429) throw new Fout('Er zijn net te veel inloglinks verstuurd. Probeer het later opnieuw.', 429);
    throw new Fout('We kunnen nu geen mail naar dit adres sturen. Probeer het later opnieuw.', 502);
  }
  return json({ ok: true });
});
export const config = { path: '/api/inloggen', method: 'POST', rateLimit: { windowLimit: 5, windowSize: 60, aggregateBy: ['ip', 'domain'] } };
