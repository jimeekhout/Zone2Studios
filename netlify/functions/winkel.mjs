import { json, modus, ontbreekt, PRIJZEN } from '../lib/winkel.mjs';
export default async () => json({ modus: modus(), ontbreekt: ontbreekt(), maten: Object.fromEntries(Object.entries(PRIJZEN).map(([k, v]) => [k, { naam: v.naam, print: v.print, digitaal: v.digitaal }])) });
export const config = { path: '/api/winkel' };
