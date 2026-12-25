import { BEWAARDAGEN, modus, rijen, wijzig, wis, wisBestanden } from '../lib/winkel.mjs';
/* Elke nacht: oude posterbestanden weg, en onbetaalde bestellingen met hun gegevens helemaal weg */
export default async () => {
  if (!modus()) return;
  const grens = new Date(Date.now() - BEWAARDAGEN * 864e5).toISOString();
  const oud = await rijen(`select=id,status&bestand_weg=eq.false&status=neq.drukker_fout&aangemaakt=lt.${grens}&limit=200`);
  if (!oud.length) return;
  await wisBestanden(oud.map(b => b.id));
  await wijzig(`id=in.(${oud.map(b => b.id)})`, { bestand_weg: true });
  await wis('bestand_weg=eq.true&status=in.(nieuw,wacht,geannuleerd)');
};
export const config = { schedule: '@daily' };
