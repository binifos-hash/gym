import { createHmac, timingSafeEqual } from 'node:crypto';

// La password sta solo nelle variabili di Vercel (TORNEO_PASSWORD): il repo è
// pubblico. Il cookie è firmato con password + segreto, quindi cambiare la
// password scollega tutti i dispositivi.
const DURATA = 30 * 24 * 3600;
const COOKIE = 'torneo';

function chiave() {
  const { TORNEO_PASSWORD: p, TORNEO_SEGRETO: s } = process.env;
  if (!p || !s) throw new Error('mancano TORNEO_PASSWORD o TORNEO_SEGRETO');
  return `${s}:${p}`;
}

const impronta = (s) => createHmac('sha256', chiave()).update(s).digest();
const firma = (scadenza) => impronta(`cookie:${scadenza}`).toString('base64url');

export const passwordGiusta = (p) => typeof p === 'string'
  && timingSafeEqual(impronta(p.trim()), impronta(process.env.TORNEO_PASSWORD));

export function cookieAccesso() {
  const scadenza = Math.floor(Date.now() / 1000) + DURATA;
  return componi(`${scadenza}.${firma(scadenza)}`, DURATA);
}

export const cookieUscita = () => componi('', 0);

function componi(valore, durata) {
  const secure = process.env.TORNEO_FILE ? '' : ' Secure;';
  return `${COOKIE}=${valore}; Path=/; Max-Age=${durata}; HttpOnly;${secure} SameSite=Strict`;
}

export function autenticato(req) {
  const valore = (req.headers.cookie || '').split(';').map((c) => c.trim())
    .find((c) => c.startsWith(`${COOKIE}=`))?.slice(COOKIE.length + 1);
  const [scadenza, f] = (valore || '').split('.');
  if (!f || !/^\d+$/.test(scadenza) || Number(scadenza) < Date.now() / 1000) return false;
  const a = Buffer.from(f);
  const b = Buffer.from(firma(scadenza));
  return a.length === b.length && timingSafeEqual(a, b);
}
