/* ---------- Hier pas je prijzen en maten aan ---------- */
export const PRIJZEN = {
  // Prijzen inclusief btw. Print is ook inclusief verzending binnen Nederland.
  '300x400': { naam: '30 × 40 cm', print: 34.95, digitaal: 14.95, sku: 'GLOBAL-FAP-12X16' },
  '500x700': { naam: '50 × 70 cm', print: 49.95, digitaal: 14.95, sku: 'GLOBAL-FAP-20X28' },
};
const VERZENDING = 'budget'; // verzendmethode bij Prodigi
export const BEWAARDAGEN = 30; // zo lang blijft een posterbestand bewaard

const env = k => process.env[k]?.trim() || '';
export class Fout extends Error { constructor(m, code = 400) { super(m); this.code = code } }

const demoAan = () => ['aan', 'ja', 'on', 'yes', 'true', '1'].includes(env('DEMO').toLowerCase().replace(/[^a-z0-9]/g, ''));
/* Test en echt mogen nooit door elkaar lopen: beide sleutels moeten van dezelfde soort zijn */
export function modus() {
  const m = env('MOLLIE_API_KEY'), p = env('PRODIGI_API_KEY');
  if (!env('SUPABASE_URL') || !env('SUPABASE_SECRET_KEY')) return null;
  if (m.startsWith('test_') && p.startsWith('sandbox_')) return 'test';
  if (m.startsWith('live_') && p.startsWith('live_')) return 'live';
  // Demo: nagemaakte betaling, geen drukker. Kan nooit samen met een echte sleutel
  if (demoAan() && !m.startsWith('live_') && !p.startsWith('live_')) return 'demo';
  return null;
}
/* Zegt welke instelling nog mist, zonder ooit een waarde te tonen */
export function ontbreekt() {
  if (modus()) return [];
  const m = env('MOLLIE_API_KEY'), p = env('PRODIGI_API_KEY'), uit = ['SUPABASE_URL', 'SUPABASE_SECRET_KEY'].filter(k => !env(k)).map(k => `${k} ontbreekt`);
  if (!m && !p) uit.push(...(!env('DEMO') ? ['DEMO ontbreekt'] : !demoAan() ? ['DEMO moet de waarde aan hebben'] : []));
  else if (!(m && p && (m.startsWith('live_') === p.startsWith('live_')))) uit.push('MOLLIE_API_KEY en PRODIGI_API_KEY horen niet bij elkaar');
  return uit;
}
export function eisOpen() { const m = modus(); if (!m) throw new Fout('Bestellen is nog niet open.', 503); return m }

export const json = (data, status = 200) => new Response(JSON.stringify(data), { status, headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' } });
/* Vangt fouten af: de klant ziet een nette melding, de details staan in het Netlify-logboek */
export const veilig = fn => async req => {
  try { return await fn(req) } catch (e) {
    if (e instanceof Fout) return json({ fout: e.message }, e.code);
    console.error(e); return json({ fout: 'Er ging iets mis. Probeer het zo opnieuw.' }, 500);
  }
};
export async function lees(req) { try { const b = await req.json(); if (b && typeof b === 'object') return b } catch {} throw new Fout('Ongeldige aanvraag.') }

async function vraag(naam, url, opties) {
  const r = await fetch(url, { ...opties, signal: AbortSignal.timeout(8000) });
  if (!r.ok) throw Object.assign(Error(`${naam} gaf ${r.status}: ${(await r.text()).slice(0, 500)}`), { status: r.status });
  return r;
}

/* ---------- Supabase ---------- */
function sbKop(extra) {
  const k = env('SUPABASE_SECRET_KEY');
  return { apikey: k, ...(k.startsWith('eyJ') && { Authorization: `Bearer ${k}` }), ...extra };
}
export const sb = (pad, o = {}) => vraag('Supabase', env('SUPABASE_URL').replace(/\/+$/, '') + pad, { ...o, headers: sbKop(o.headers) });
export const J = { 'Content-Type': 'application/json' };
export const rijen = async (filter, o = {}) => (await sb(`/rest/v1/bestellingen?${filter}`, o)).json();
export async function nieuweRij({ titel, voorbeeld, ...rij }) {
  const zet = r => sb('/rest/v1/bestellingen', { method: 'POST', headers: J, body: JSON.stringify(r) });
  try { await zet({ ...rij, titel, voorbeeld }) }
  // Is supabase-accounts.sql nog niet uitgevoerd, dan moet bestellen gewoon blijven werken
  catch (e) { if (!/titel|voorbeeld/.test(e.message)) throw e; await zet(rij) }
}
/* Geeft de aangepaste rijen terug; leeg betekent dat een ander verzoek je voor was */
export const wijzig = (filter, velden) => rijen(filter, { method: 'PATCH', headers: { ...J, Prefer: 'return=representation' }, body: JSON.stringify(velden) });
export const wis = filter => sb(`/rest/v1/bestellingen?${filter}`, { method: 'DELETE' });
export async function uploadLink(id) {
  const r = await (await sb(`/storage/v1/object/upload/sign/posters/${id}.png`, { method: 'POST', headers: J, body: '{}' })).json();
  return env('SUPABASE_URL').replace(/\/+$/, '') + '/storage/v1' + r.url;
}
export async function bestandLink(id, seconden, downloadnaam) {
  const r = await (await sb(`/storage/v1/object/sign/posters/${id}.png`, { method: 'POST', headers: J, body: JSON.stringify({ expiresIn: seconden }) })).json();
  return env('SUPABASE_URL').replace(/\/+$/, '') + '/storage/v1' + r.signedURL + (downloadnaam ? '&download=' + encodeURIComponent(downloadnaam) : '');
}
export const wisBestanden = ids => sb('/storage/v1/object/posters', { method: 'DELETE', headers: J, body: JSON.stringify({ prefixes: ids.map(i => i + '.png') }) });

/* Controleert vóór betaling of het geüploade bestand echt een PNG van de juiste maat is */
export async function controleerBestand(b) {
  let d;
  try {
    const r = await sb(`/storage/v1/object/authenticated/posters/${b.id}.png`, { headers: { Range: 'bytes=0-31' } });
    const lezer = r.body.getReader(), delen = []; let n = 0;
    while (n < 24) { const { value, done } = await lezer.read(); if (done) break; delen.push(value); n += value.length }
    lezer.cancel().catch(() => {}); d = Buffer.concat(delen);
  } catch (e) { console.error(e); throw new Fout('Je poster is niet goed aangekomen. Probeer het opnieuw.') }
  const px = mm => Math.round(mm / 25.4 * 300), [k, l] = b.maat.split('x').map(Number), rand = b.afloop ? 2 * px(3) : 0;
  const [w, h] = b.liggend ? [l, k] : [k, l];
  if (d.length < 24 || d.readUInt32BE(0) !== 0x89504E47 || d.readUInt32BE(16) !== px(w) + rand || d.readUInt32BE(20) !== px(h) + rand)
    throw new Fout('Het posterbestand klopt niet. Vernieuw de pagina en probeer het opnieuw.');
}

/* ---------- Mollie ---------- */
const mollie = async (pad, body) => (await vraag('Mollie', 'https://api.mollie.com/v2' + pad, { method: body ? 'POST' : 'GET', headers: { ...J, Authorization: `Bearer ${env('MOLLIE_API_KEY')}` }, body: body && JSON.stringify(body) })).json();
export const paginaLink = (b, origin) => `${origin}/bedankt.html?b=${b.id}&t=${b.token}`;
export async function startBetaling(b, origin) {
  if (modus() === 'demo') {
    await wijzig(`id=eq.${b.id}&status=in.(nieuw,wacht,geannuleerd)`, { status: 'wacht', mollie_id: 'demo' });
    return paginaLink(b, origin).replace('/bedankt.html', '/demo-betalen.html');
  }
  const p = await mollie('/payments', {
    amount: { currency: 'EUR', value: Number(b.bedrag).toFixed(2) },
    description: `Zone2Studios ${b.id.slice(0, 8)}`, locale: 'nl_NL',
    redirectUrl: paginaLink(b, origin), webhookUrl: `${origin}/api/mollie`, metadata: { bestelling: b.id },
  });
  await wijzig(`id=eq.${b.id}&status=in.(nieuw,wacht,geannuleerd)`, { status: 'wacht', mollie_id: p.id });
  return p._links.checkout.href;
}

/* ---------- Prodigi ---------- */
async function naarDrukker(b) {
  const a = b.adres;
  const r = await (await vraag('Prodigi', 'https://api.prodigi.com/v5/orders', {
    method: 'POST',
    // Dezelfde sleutel bij een herhaling levert dezelfde order op, dus nooit een dubbele print
    headers: { ...J, 'X-API-Key': env('PRODIGI_API_KEY'), 'Idempotency-Key': b.id },
    body: JSON.stringify({
      submit: true, merchantReference: b.id, shippingMethod: VERZENDING,
      recipient: { name: b.naam, email: b.email, address: { line1: a.straat, postalOrZipCode: a.postcode, townOrCity: a.plaats, countryCode: 'NL' } },
      items: [{ sku: PRIJZEN[b.maat].sku, quantity: 1, sizing: 'fillPrintArea', assets: [{ printArea: 'default', url: await bestandLink(b.id, 7 * 86400) }] }],
    }),
  })).json();
  const id = r.data?.id; if (!id) throw Error('Prodigi gaf geen ordernummer: ' + JSON.stringify(r).slice(0, 300));
  return id;
}

/* ---------- Mail (optioneel, via Resend) ---------- */
async function mail(aan, onderwerp, tekst) {
  if (!env('RESEND_API_KEY') || !env('MAIL_VAN') || !aan) return false;
  await vraag('Resend', 'https://api.resend.com/emails', { method: 'POST', headers: { ...J, Authorization: `Bearer ${env('RESEND_API_KEY')}` }, body: JSON.stringify({ from: env('MAIL_VAN'), to: [aan], subject: onderwerp, text: tekst }) });
  return true;
}

/* ---------- Verwerkt een betaling. Mag veilig meerdere keren en tegelijk worden aangeroepen ---------- */
export async function verwerk(betaalId, origin) {
  const p = await mollie(`/payments/${encodeURIComponent(betaalId)}`), id = p.metadata?.bestelling;
  if (!/^[0-9a-f-]{36}$/.test(id || '')) return;
  const [b] = await rijen(`id=eq.${id}`); if (!b) return;
  if (['canceled', 'expired', 'failed'].includes(p.status)) { await wijzig(`id=eq.${id}&status=eq.wacht&mollie_id=eq.${encodeURIComponent(p.id)}`, { status: 'geannuleerd' }); return }
  if (p.status !== 'paid') return;
  if (p.amount.currency !== 'EUR' || Number(p.amount.value) !== Number(b.bedrag) || (p.mode === 'test') !== b.test) throw Error(`Betaling ${p.id} past niet bij bestelling ${id}`);
  await rondAf(id, p.id, origin);
}
/* De nagemaakte betaling van de demomodus */
export async function demoBetaling(b, betaald, origin) {
  if (modus() !== 'demo' || !b.test || b.mollie_id !== 'demo') throw new Fout('De demomodus staat uit.', 409);
  if (betaald) await rondAf(b.id, 'demo', origin);
  else await wijzig(`id=eq.${b.id}&status=eq.wacht`, { status: 'geannuleerd' });
}
/* Alles wat na een geslaagde betaling moet gebeuren */
async function rondAf(id, betaalId, origin) {
  await wijzig(`id=eq.${id}&status=in.(nieuw,wacht,geannuleerd)`, { status: 'betaald', mollie_id: betaalId });
  const [b] = await rijen(`id=eq.${id}`);

  if (b.soort === 'print' && !b.prodigi_id) {
    try { const pid = betaalId === 'demo' ? 'demo' : await naarDrukker(b); await wijzig(`id=eq.${id}`, { status: 'bij_drukker', prodigi_id: pid }) }
    catch (e) {
      const eerste = await wijzig(`id=eq.${id}&status=eq.betaald`, { status: 'drukker_fout' });
      if (eerste.length) await mail(env('MAIL_EIGENAAR'), `Actie nodig: bestelling ${id.slice(0, 8)}`, `De klant heeft betaald, maar de drukker nam de bestelling niet aan.\n\nBestelling: ${id}\nMelding: ${e.message}`).catch(console.error);
      throw e; // Mollie probeert het daarna vanzelf opnieuw
    }
  }
  if ((await wijzig(`id=eq.${id}&mail_verzonden=eq.false`, { mail_verzonden: true })).length) {
    const print = b.soort === 'print';
    await mail(b.email, print ? 'Je poster wordt gedrukt' : 'Je posterbestand staat klaar',
      `Hoi ${b.naam},\n\nBedankt voor je bestelling bij Zone2Studios.\n\n${print ? 'Je poster gaat naar de drukker en wordt daarna bij je thuisbezorgd.' : `Je kunt je bestand ${BEWAARDAGEN} dagen lang downloaden.`}\n\n${PRIJZEN[b.maat].naam}, ${print ? 'print' : 'digitaal bestand'}: € ${Number(b.bedrag).toFixed(2).replace('.', ',')} inclusief btw\n${print ? 'Volg je bestelling' : 'Download'}: ${paginaLink(b, origin)}\n\n${print ? 'De poster is speciaal voor jou gemaakt en kan daarom niet worden teruggestuurd. Is er iets mis mee? Beantwoord dan deze mail.' : 'Je hebt ermee ingestemd dat het bestand direct is geleverd en dat je bedenktijd daarmee is vervallen.'}\n\nZone2Studios`)
      .catch(async e => { console.error(e); await wijzig(`id=eq.${id}`, { mail_verzonden: false }) });
  }
}
/* Zoekt een bestelling op met het geheime token van de klant */
export async function vindBestelling(id, token) {
  const u = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/;
  const [b] = u.test(id || '') && u.test(token || '') ? await rijen(`id=eq.${id}&token=eq.${token}`) : [];
  if (!b) throw new Fout('Deze bestelling bestaat niet.', 404);
  return b;
}
