// Tutto ciò che si muove. Con "riduci movimento" attivo sul dispositivo le
// animazioni si spengono e resta solo il risultato finale.
export const calmo = globalThis.matchMedia?.('(prefers-reduced-motion: reduce)') ?? { matches: true };
export const MOLLA = 'cubic-bezier(.34, 1.5, .64, 1)';

export const anima = (e, passi, opzioni) => (e && !calmo.matches ? e.animate(passi, { fill: 'backwards', ...opzioni }) : null);

export const salta = (e, delay = 0) => anima(e, [
  { transform: 'none' },
  { transform: 'scale(1.16, .8)', offset: 0.18 },
  { transform: 'translateY(-38%) scale(.92, 1.12) rotate(-7deg)', offset: 0.5 },
  { transform: 'scale(1.14, .86)', offset: 0.78 },
  { transform: 'none' },
], { delay, duration: 650, easing: 'ease-out' });

export const spunta = (e, delay = 0) => anima(e, [
  { transform: 'scale(.6)', opacity: 0 }, { transform: 'none', opacity: 1 },
], { delay, duration: 420, easing: MOLLA });

// ── Aggiornare senza ridisegnare ──────────────
// Porta i figli di "vecchio" a essere come "nuovi", riusando i nodi che ci sono
// già: così transizioni, scorrimento e fuoco sopravvivono. Chi ha data-id viene
// riconosciuto anche se cambia posto.
export function sincronizza(vecchio, nuovi) {
  const n = nuovi.filter((x) => x !== '' && x != null).map((x) => (typeof x === 'string' ? document.createTextNode(x) : x));
  const conId = new Map();
  const senza = [];
  for (const f of vecchio.childNodes) {
    if (f.dataset?.id) conId.set(f.dataset.id, f); else senza.push(f);
  }
  const finali = n.map((nuovo) => {
    const id = nuovo.dataset?.id;
    let v;
    if (id) {
      v = conId.get(id);
      conId.delete(id);
    } else {
      const i = senza.findIndex((f) => f.nodeName === nuovo.nodeName);
      if (i >= 0) [v] = senza.splice(i, 1);
    }
    return v && v.nodeName === nuovo.nodeName ? adatta(v, nuovo) : nuovo;
  });
  const tieni = new Set(finali);
  for (const f of [...vecchio.childNodes]) if (!tieni.has(f)) f.remove();
  finali.forEach((f, i) => { if (vecchio.childNodes[i] !== f) vecchio.insertBefore(f, vecchio.childNodes[i] || null); });
}

function adatta(v, n) {
  if (v.nodeType === Node.TEXT_NODE) {
    if (v.data !== n.data) v.data = n.data;
    return v;
  }
  for (const { name } of [...v.attributes]) if (!n.hasAttribute(name)) v.removeAttribute(name);
  for (const { name, value } of n.attributes) if (v.getAttribute(name) !== value) v.setAttribute(name, value);
  v.onclick = n.onclick;
  v.onsubmit = n.onsubmit;
  sincronizza(v, [...n.childNodes]);
  return v;
}

// Esegue "cambia" e fa scivolare ogni voce dal vecchio posto al nuovo.
// Chi non c'era entra saltellando; con scaglione, uno dopo l'altro.
export function scivola(voci, cambia, { scaglione = 0 } = {}) {
  if (calmo.matches) return cambia();
  const prima = new Map(voci().map((e) => [e.dataset.id, e.getBoundingClientRect()]));
  for (const e of voci()) e.scivolo?.cancel();
  cambia();
  const dopo = voci().map((e) => [e, e.getBoundingClientRect()]);
  dopo.forEach(([e, a], i) => {
    const da = prima.get(e.dataset.id);
    if (!da) {
      anima(e, [{ transform: 'translateY(28px) scale(.92)', opacity: 0 }, { transform: 'none', opacity: 1 }], { delay: Math.min(i * scaglione, 700), duration: 480, easing: MOLLA });
      return;
    }
    const x = da.left - a.left;
    const y = da.top - a.top;
    if (Math.abs(x) < 1 && Math.abs(y) < 1) return;
    // Chi sale passa davanti e si gonfia un po'.
    const sale = y > 0;
    e.style.zIndex = sale ? 2 : 1;
    e.scivolo = anima(e, [
      { transform: `translate(${x}px, ${y}px)` },
      { transform: `translate(${x * 0.35}px, ${y * 0.35}px) scale(${sale ? 1.04 : 0.98})`, offset: 0.45 },
      { transform: 'none' },
    ], { duration: 800, easing: 'cubic-bezier(.3, .9, .3, 1)' });
    e.scivolo.onfinish = () => { e.style.zIndex = ''; };
  });
}

// Il numero corre dal vecchio valore al nuovo.
export function conta(e, da, a, formato) {
  if (calmo.matches || da === a) return;
  const giro = e.giro = {};
  const inizio = performance.now();
  requestAnimationFrame(function passo(ora) {
    if (e.giro !== giro) return;
    const t = Math.min(1, Math.max(0, (ora - inizio) / 750));
    e.textContent = formato(Math.round(da + (a - da) * (1 - (1 - t) ** 3)));
    if (t < 1) requestAnimationFrame(passo);
  });
  anima(e, [{ transform: 'none' }, { transform: 'scale(1.35)', offset: 0.4 }, { transform: 'none' }], { duration: 750, easing: 'ease-out' });
}

// Un "+10" che vola via da un elemento.
export function bolla(da, testo, meno) {
  if (calmo.matches || !da) return;
  const r = da.getBoundingClientRect();
  if (r.bottom < 0 || r.top > innerHeight) return;
  const b = document.createElement('span');
  b.className = `bolla${meno ? ' giu' : ''}`;
  b.setAttribute('aria-hidden', 'true');
  b.textContent = testo;
  // Un po' di lato a caso: con tocchi ravvicinati le bolle non si coprono.
  const x = r.left + r.width / 2 + Math.random() * 36 - 18;
  b.style.left = `${Math.min(innerWidth - 46, Math.max(46, x))}px`;
  b.style.top = `${r.top + r.height / 2}px`;
  document.body.append(b);
  const verso = meno ? 60 : -80;
  anima(b, [
    { transform: 'translate(-50%, -50%) scale(.3)', opacity: 0 },
    { transform: `translate(-50%, calc(-50% + ${verso * 0.6}px)) scale(1.15) rotate(-6deg)`, opacity: 1, offset: 0.3 },
    { transform: `translate(-50%, calc(-50% + ${verso * 0.8}px)) scale(1) rotate(4deg)`, opacity: 1, offset: 0.7 },
    { transform: `translate(-50%, calc(-50% + ${verso * 1.3}px)) scale(.8)`, opacity: 0 },
  ], { duration: 1300, easing: 'ease-out', fill: 'both' }).onfinish = () => b.remove();
}

// Due cannoni di coriandoli dagli angoli in basso.
export function coriandoli(tinte, { quanti = 220, durata = 8, raffiche = 1.6 } = {}) {
  if (calmo.matches) return;
  const c = document.createElement('canvas');
  c.className = 'coriandoli';
  c.setAttribute('aria-hidden', 'true');
  document.body.append(c);
  const L = c.width = innerWidth;
  const H = c.height = innerHeight;
  const g = c.getContext('2d');
  const pezzi = Array.from({ length: quanti }, (_, i) => {
    const lato = i % 2 ? 1 : -1;
    const forza = 0.5 + Math.random() * 0.75;
    return {
      x: lato < 0 ? 0 : L, y: H, vx: -lato * forza * L * 0.65, vy: -forza * H * 1.25,
      r: 5 + Math.random() * 7, giro: Math.random() * 6, vg: Math.random() * 10 - 5,
      tinta: tinte[i % tinte.length], tondo: i % 3 === 0, via: Math.random() * raffiche,
    };
  });
  const inizio = performance.now();
  let prima = inizio;
  requestAnimationFrame(function passo(ora) {
    const dt = Math.min(0.05, Math.max(0, (ora - prima) / 1000));
    const t = (ora - inizio) / 1000;
    prima = ora;
    if (t > durata) return c.remove();
    g.clearRect(0, 0, L, H);
    for (const p of pezzi) {
      if (t < p.via) continue;
      p.vy = Math.min(p.vy + H * 0.9 * dt, H * 0.28);
      p.vx *= 1 - 0.9 * dt;
      p.x += p.vx * dt; p.y += p.vy * dt; p.giro += p.vg * dt;
      g.save();
      g.translate(p.x, p.y); g.rotate(p.giro); g.fillStyle = p.tinta;
      g.beginPath();
      if (p.tondo) g.arc(0, 0, p.r * 0.7, 0, 7); else g.roundRect(-p.r, -p.r / 2, p.r * 2, p.r * Math.abs(Math.cos(p.giro * 2)) + 1, 2);
      g.fill(); g.restore();
    }
    requestAnimationFrame(passo);
  });
}
