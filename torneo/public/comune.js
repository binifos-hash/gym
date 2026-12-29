// Crea un elemento. I testi passano sempre da textContent: un nome non può diventare HTML.
export function el(tag, attributi = {}, ...figli) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(attributi)) {
    if (k.startsWith('on')) e.addEventListener(k.slice(2), v);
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

// Una faccia per persona, scelta dall'ordine di iscrizione: resta sempre la stessa.
export const COLORI = ['#ff7fb0', '#6fb7ff', '#5fdba7', '#ff9d5c', '#b79bff', '#4fd8e0', '#ff8378', '#b5dd4c'];
const OCCHI = [
  '<ellipse cx="22" cy="28" rx="4" ry="5.500"/><ellipse cx="42" cy="28" rx="4" ry="5.500"/>',
  '<path d="M16 29q6-8 12 0M36 29q6-8 12 0" fill="none" stroke="#2c1a5e" stroke-width="4" stroke-linecap="round"/>',
  '<ellipse cx="22" cy="28" rx="4" ry="5.500"/><path d="M36 28h12" stroke="#2c1a5e" stroke-width="4" stroke-linecap="round"/>',
];
const BOCCHE = [
  '<path d="M20 39a12 11 0 0 0 24 0z" fill="#fff"/>',
  '<path d="M22 40q10 10 20 0" fill="none" stroke="#2c1a5e" stroke-width="4" stroke-linecap="round"/>',
  '<ellipse cx="32" cy="43" rx="5" ry="6"/>',
  '<path d="M22 41h20" stroke="#2c1a5e" stroke-width="4" stroke-linecap="round"/><path d="M33 41h7v4a3.500 3.500 0 0 1-7 0z" fill="#ff4d7d"/>',
];
export const colore = (i) => COLORI[i % COLORI.length];
export function faccia(i) {
  const t = document.createElement('template');
  t.innerHTML = `<svg class="faccia" viewBox="0 0 64 64" aria-hidden="true"><circle cx="32" cy="32" r="31" fill="${colore(i)}"/><g fill="#2c1a5e">${OCCHI[i % 3]}${BOCCHE[i % 4]}</g></svg>`;
  return t.content.firstChild;
}
