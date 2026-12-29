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

export const codiceGiusto = (c) => Boolean(process.env.TORNEO_CODICE) && typeof c === 'string'
  && timingSafeEqual(impronta(c.trim().toUpperCase()), impronta(process.env.TORNEO_CODICE));

export function cookieAccesso() {
  const scadenza = Math.floor(Date.now() / 1000) + DURATA;
  return componi(COOKIE, `${scadenza}.${firma(scadenza)}`, DURATA);
}

export const cookieUscita = () => componi(COOKIE, '', 0);

function componi(nome, valore, durata, sameSite = 'Strict') {
  const secure = process.env.TORNEO_FILE ? '' : ' Secure;';
  return `${nome}=${valore}; Path=/; Max-Age=${durata}; HttpOnly;${secure} SameSite=${sameSite}`;
}

const leggiCookie = (req, nome) => (req.headers.cookie || '').split(';').map((c) => c.trim())
  .find((c) => c.startsWith(`${nome}=`))?.slice(nome.length + 1) || '';

function uguali(x, y) {
  const a = Buffer.from(x);
  const b = Buffer.from(y);
  return a.length === b.length && timingSafeEqual(a, b);
}

export function autenticato(req) {
  const [scadenza, f] = leggiCookie(req, COOKIE).split('.');
  if (!f || !/^\d+$/.test(scadenza) || Number(scadenza) < Date.now() / 1000) return false;
  return uguali(f, firma(scadenza));
}

// Il cookie degli invitati dice solo chi sono. Non dipende dalla password di
// gestione: cambiarla durante la festa non scollega nessuno. È Lax perché chi
// arriva dal QR viene da fuori e va riconosciuto subito.
const INVITATO = 'giocatore';
const firmaId = (id) => createHmac('sha256', process.env.TORNEO_SEGRETO).update(`giocatore:${id}`).digest('base64url');

export const cookieGiocatore = (id) => componi(INVITATO, `${id}.${firmaId(id)}`, DURATA, 'Lax');
export const cookieGiocatoreUscita = () => componi(INVITATO, '', 0, 'Lax');

export function giocatore(req) {
  const [id, f] = leggiCookie(req, INVITATO).split('.');
  return id && f && uguali(f, firmaId(id)) ? id : null;
}
