import { eisOpen, Fout, json, lees, nieuweRij, PRIJZEN, uploadLink, veilig } from '../lib/winkel.mjs';
export default veilig(async req => {
  const test = eisOpen() !== 'live', b = await lees(req);
  const tekst = (v, max, melding) => { v = typeof v === 'string' ? v.trim().replace(/\s+/g, ' ') : ''; if (!v || v.length > max) throw new Fout(melding); return v };
  if (!Object.hasOwn(PRIJZEN, b.maat)) throw new Fout('Kies een maat.');
  if (!['print', 'digitaal'].includes(b.soort)) throw new Fout('Kies een print of een digitaal bestand.');
  const naam = tekst(b.naam, 100, 'Vul je naam in.'), email = tekst(b.email, 200, 'Vul je e-mailadres in.').toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new Fout('Dit e-mailadres klopt niet.');
  if (b.akkoord !== true) throw new Fout('Vink aan dat je akkoord gaat.');
  let adres = null;
  if (b.soort === 'print') {
    const postcode = tekst(b.postcode, 8, 'Vul je postcode in.').toUpperCase().replace(/^(\d{4}) ?([A-Z]{2})$/, '$1 $2');
    if (!/^\d{4} [A-Z]{2}$/.test(postcode)) throw new Fout('Vul een Nederlandse postcode in, zoals 1234 AB.');
    adres = { straat: tekst(b.straat, 100, 'Vul je straat en huisnummer in.'), postcode, plaats: tekst(b.plaats, 80, 'Vul je plaats in.') };
    if (!/\d/.test(adres.straat)) throw new Fout('Vul ook je huisnummer in.');
  }
  const titel = typeof b.titel === 'string' ? b.titel.trim().slice(0, 60) : '';
  // Kleine afbeelding voor het overzicht in het account
  const voorbeeld = typeof b.voorbeeld === 'string' && b.voorbeeld.length < 60000 && /^data:image\/jpeg;base64,[A-Za-z0-9+/]+=*$/.test(b.voorbeeld) ? b.voorbeeld : null;
  // De prijs komt altijd van de server, nooit uit de browser
  const id = crypto.randomUUID(), token = crypto.randomUUID();
  await nieuweRij({ id, token, test, soort: b.soort, maat: b.maat, liggend: b.liggend === true, afloop: b.soort === 'digitaal' && b.afloop === true, bedrag: PRIJZEN[b.maat][b.soort], naam, email, adres, titel, voorbeeld, akkoord_op: new Date().toISOString() });
  return json({ id, token, upload: await uploadLink(id) });
});
export const config = { path: '/api/bestelling', method: 'POST', rateLimit: { windowLimit: 10, windowSize: 60, aggregateBy: ['ip', 'domain'] } };
