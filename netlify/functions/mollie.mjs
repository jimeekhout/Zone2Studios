import { eisOpen, veilig, verwerk } from '../lib/winkel.mjs';
/* Mollie stuurt alleen een nummer. De echte status vragen we zelf bij Mollie op */
export default veilig(async req => {
  eisOpen();
  const id = new URLSearchParams(await req.text()).get('id');
  if (/^tr_\w+$/.test(id || '')) await verwerk(id, new URL(req.url).origin);
  return new Response('ok');
});
export const config = { path: '/api/mollie', method: 'POST' };
