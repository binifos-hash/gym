// Crea un elemento. I testi passano sempre da textContent: un nome non può diventare HTML.
export function el(tag, attributi = {}, ...figli) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(attributi)) {
    if (k.startsWith('on')) e[k] = v; // come proprietà, così moto.js può passarla da un nodo all'altro
    else if (v === true) e.setAttribute(k, '');
    else if (v !== false && v != null) e.setAttribute(k, v);
  }
  e.append(...figli.filter((f) => f != null));
  return e;
}
const cifre = new Intl.NumberFormat('it-IT');
export const numero = (n) => cifre.format(n).replace('-', '−');
export const conSegno = (n) => (n > 0 ? `+${numero(n)}` : numero(n));
export const orario = (t) => new Date(t).toLocaleTimeString('it-IT', { hour: '2-digit', minute: '2-digit' });

// ── Faccine ───────────────────────────────────
// L'ordine conta: gli avatar salvati sono indici in queste liste, quindi si
// aggiunge solo in fondo (e si aggiorna VARIANTI in torneo.js).
const V = '#2c1a5e';
const tratto = (d, extra = '') => `<path d="${d}" fill="none" stroke="${V}" stroke-width="4" stroke-linecap="round" stroke-linejoin="round" ${extra}/>`;
const occhio = (x) => `<ellipse cx="${x}" cy="28" rx="4" ry="5.500"/>`;

export const COLORI = ['#ff7fb0', '#6fb7ff', '#5fdba7', '#ff9d5c', '#b79bff', '#4fd8e0', '#ff8378', '#b5dd4c', '#ffffff', '#ffb8dc', '#9fb0c9', '#d8a06b'];
export const OCCHI = [
  occhio(22) + occhio(42),
  tratto('M16 29q6-8 12 0M36 29q6-8 12 0'),
  occhio(22) + tratto('M36 28h12'),
  `<circle cx="22" cy="27" r="8" fill="#fff"/><circle cx="42" cy="27" r="8" fill="#fff"/><circle cx="24" cy="28" r="4"/><circle cx="40" cy="28" r="4"/>`,
  `<path d="M10 22h44v5q0 9-9 9t-10-8q-3-3-6 0-1 8-10 8t-9-9z"/><path d="M16 26l4 5M41 26l4 5" stroke="#fff" stroke-width="2.500" stroke-linecap="round"/>`,
  '<path d="M22 35l-7-7q-3-5 2-6 3 0 5 3 2-3 5-3 5 1 2 6zM42 35l-7-7q-3-5 2-6 3 0 5 3 2-3 5-3 5 1 2 6z" fill="#e0184f"/>',
  tratto('M17 23l9 5-9 5M47 23l-9 5 9 5'),
  `${occhio(22)}${occhio(42)}${tratto('M14 18l12 4M50 18l-12 4')}`,
];
export const BOCCHE = [
  '<path d="M20 39a12 11 0 0 0 24 0z" fill="#fff"/>',
  tratto('M22 40q10 10 20 0'),
  '<ellipse cx="32" cy="43" rx="5" ry="6"/>',
  `${tratto('M22 41h20')}<path d="M33 41h7v4a3.500 3.500 0 0 1-7 0z" fill="#ff4d7d"/>`,
  tratto('M23 46q9-9 18 0'),
  `<path d="M18 38h28q-1 13-14 13T18 38z"/><path d="M21 38h22v4H21z" fill="#fff"/><path d="M25 49q7-6 14 0-7 4-14 0z" fill="#ff4d7d"/>`,
  `<path d="M32 39q-4-5-10-1-4 3-8 1 2 7 10 6 6-1 8-4 2 3 8 4 8 1 10-6-4 2-8-1-6-4-10 1z"/>`,
  tratto('M20 42l4-3 5 5 5-5 5 5 5-4'),
];
export const EXTRA = [
  '',
  '<path d="M32-15 19 9q13 5 26 0z" fill="#3f6bff"/><path d="M27-5l12 5M22 4l21 5" stroke="#fff" stroke-width="3"/><circle cx="32" cy="-15" r="5" fill="#ff4d7d"/>',
  '<path d="M12 9Q18-14 38-12q14 3 16 16l-6 4z" fill="#e02a3c"/><rect x="8" y="3" width="46" height="10" rx="5" fill="#fff" stroke="#d9cef8"/><circle cx="55" cy="6" r="6" fill="#fff" stroke="#d9cef8"/>',
  `<path d="M18-14h28V6H18z" fill="${V}"/><path d="M18-1h28v6H18z" fill="#d81e68"/><rect x="9" y="4" width="46" height="6" rx="3" fill="${V}"/>`,
  '<path d="M44 7 30-2q-4 8 0 17zM44 7l14-9q4 8 0 17z" fill="#d81e68"/><circle cx="44" cy="7" r="4.500" fill="#fff"/>',
  `<path d="M4 32Q4-1 32-1t28 33" fill="none" stroke="${V}" stroke-width="5"/><rect x="-3" y="24" width="11" height="19" rx="5" fill="#d81e68"/><rect x="56" y="24" width="11" height="19" rx="5" fill="#d81e68"/>`,
];

// Chi non si è disegnato la faccina ne riceve una in base all'ordine di iscrizione.
export const avatarDi = (p, i) => p.avatar || { colore: i % 8, occhi: i % 3, bocca: i % 4, extra: 0 };
export const colore = (p, i) => COLORI[avatarDi(p, i).colore];

export function disegnaFaccia(a) {
  const t = document.createElement('template');
  // Gli occhi veri sbattono le palpebre, ognuno col suo ritmo; occhiali e cuori no.
  const batte = [0, 2, 3, 7].includes(a.occhi) ? ` class="batte" style="animation-delay:-${(a.colore * 7 + a.bocca * 13 + a.extra * 5) % 50 / 10}s"` : '';
  t.innerHTML = `<svg class="faccia" viewBox="0 0 64 64" aria-hidden="true"><circle cx="32" cy="32" r="31" fill="${COLORI[a.colore]}"/><g fill="${V}"><g${batte}>${OCCHI[a.occhi]}</g>${BOCCHE[a.bocca]}</g><g class="extra">${EXTRA[a.extra]}</g></svg>`;
  return t.content.firstChild;
}
export const faccia = (p, i) => disegnaFaccia(avatarDi(p, i));

// Le lettere del titolo ballano un po', ognuna per conto suo.
export function titolone(h) {
  h.replaceChildren(...[...h.textContent].map((l, i) => (l === ' '
    ? el('span', { class: 'spazio' })
    : el('span', { style: `--i:${i};transform:translateY(${[0, -.05, .03, -.03, .04][i % 5]}em) rotate(${[-4, 3, -2, 4, -3, 2, 3][i % 7]}deg)` }, l))));
}

// Chi sono, per evidenziarmi in classifica. L'accesso vero è nel cookie.
export const ricordami = (id) => { try { if (id) localStorage.setItem('io', id); else localStorage.removeItem('io'); } catch { /* navigazione privata */ } };
export const chiSono = () => { try { return localStorage.getItem('io'); } catch { return null; } };

// L'invito a votare la cena, uguale sul tabellone e nel profilo.
export function bannerCena(dove, stato) {
  const cena = stato?.cena;
  const aperta = cena?.fase === 'voto';
  const prima = !dove.hidden;
  dove.hidden = !aperta;
  if (!aperta) return false;
  const io = chiSono();
  const dentro = stato.persone.some((p) => p.id === io);
  const votato = cena.votanti.includes(io);
  dove.href = dentro ? '/vota' : '/entra';
  dove.classList.toggle('fatto', votato);
  const conto = `${cena.votanti.length} su ${stato.persone.length} hanno votato`;
  const [titolo, sotto] = votato
    ? ['Hai votato la cena!', `${conto}. Tocca per cambiare i voti.`]
    : [dentro ? 'Vota per la gara di cucina!' : 'Gara di cucina: si vota!', dentro ? 'Tocca qui e dai i tuoi voti' : `Entra dal tuo telefono per votare. ${conto}.`];
  dove.replaceChildren(el('b', {}, titolo), el('span', {}, sotto));
  return !prima; // appena comparso
}
