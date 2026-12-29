import { calmo } from './moto.js';

// Sfondo animato: raggi che girano dietro al titolo, colore che cambia piano e
// fuochi d'artificio. Un solo canvas a 30 fotogrammi al secondo, fermo quando
// la pagina non si vede. Tutte le tinte reggono il testo bianco.
const TINTE = [[36, 57, 196], [96, 42, 190], [166, 32, 122], [10, 104, 140]];
const FUOCHI = ['#ff7fb0', '#6fd0ff', '#5fdba7', '#ffb15c', '#c9b3ff', '#ffe27a', '#ffffff'];
const SECONDI_PER_TINTA = 16;
const RAGGI = 14;

export function sfondo({ fuochi = false } = {}) {
  const c = document.createElement('canvas');
  c.className = 'sfondo';
  c.setAttribute('aria-hidden', 'true');
  document.body.prepend(c);
  const g = c.getContext('2d', { alpha: false });
  let scoppi = [];
  let prossimo = 1;
  let festa = false;
  let t = 0;
  let prima = 0;

  function misura() {
    c.width = innerWidth;
    c.height = c.clientHeight || innerHeight;
    disegna();
  }

  function scoppio() {
    // Quasi sempre ai lati, dove non ci sono le schede.
    const largo = Math.random();
    const x = Math.random() < 0.8 ? (largo < 0.5 ? largo * 0.4 : 1 - (1 - largo) * 0.4) : largo;
    scoppi.push({
      x: x * c.width, y: (0.08 + Math.random() * 0.75) * c.height, nato: t,
      r: Math.min(c.width, c.height) * (0.13 + Math.random() * 0.14),
      punte: 10 + Math.floor(Math.random() * 6), giro: Math.random() * 3,
      a: FUOCHI[Math.floor(Math.random() * FUOCHI.length)], b: FUOCHI[Math.floor(Math.random() * FUOCHI.length)],
    });
  }

  function disegna() {
    const L = c.width;
    const H = c.height;
    const passo = t / SECONDI_PER_TINTA;
    const i = Math.floor(passo) % TINTE.length;
    // Resta un po' su ogni tinta, poi sfuma nella successiva.
    const k = Math.min(1, Math.max(0, (passo % 1 - 0.45) / 0.55));
    const m = k * k * (3 - 2 * k);
    const altra = TINTE[(i + 1) % TINTE.length];
    g.globalAlpha = 1;
    g.fillStyle = `rgb(${TINTE[i].map((v, n) => Math.round(v + (altra[n] - v) * m)).join()})`;
    g.fillRect(0, 0, L, H);

    const cx = L / 2;
    const cy = Math.min(90, H * 0.1);
    const lungo = Math.hypot(L, H) * 1.1;
    g.fillStyle = 'rgba(255, 255, 255, .085)';
    g.beginPath();
    for (let n = 0; n < RAGGI; n++) {
      const a = t * 0.07 + (n / RAGGI) * Math.PI * 2;
      const mezzo = (Math.PI / RAGGI) * (0.5 + 0.08 * Math.sin(t * 0.8 + n * 2));
      g.moveTo(cx, cy);
      g.lineTo(cx + Math.cos(a - mezzo) * lungo, cy + Math.sin(a - mezzo) * lungo);
      g.lineTo(cx + Math.cos(a + mezzo) * lungo, cy + Math.sin(a + mezzo) * lungo);
      g.closePath();
    }
    g.fill();

    g.lineCap = 'round';
    for (const s of scoppi) {
      const e = (t - s.nato) / 1.7;
      const testa = 1 - (1 - Math.min(1, e)) ** 3;
      const coda = 1 - (1 - Math.max(0, e - 0.16)) ** 3;
      g.globalAlpha = Math.max(0, Math.min(1, (1 - e) * 2.2)) * 0.8;
      const cade = e * e * s.r * 0.25;
      for (let n = 0; n < s.punte; n++) {
        const a = s.giro + (n / s.punte) * Math.PI * 2;
        const corto = n % 2 ? 0.68 : 1;
        const x = (d) => s.x + Math.cos(a) * s.r * corto * d;
        const y = (d) => s.y + Math.sin(a) * s.r * corto * d + cade;
        g.strokeStyle = n % 2 ? s.b : s.a;
        g.lineWidth = Math.max(3, s.r * 0.055);
        g.beginPath();
        g.moveTo(x(coda), y(coda));
        g.lineTo(x(testa), y(testa));
        g.stroke();
      }
    }
  }

  function giro(ora) {
    requestAnimationFrame(giro);
    if (ora - prima < 31) return;
    t += Math.min(0.1, (ora - prima) / 1000);
    prima = ora;
    if (fuochi && t > prossimo) {
      scoppio();
      prossimo = t + (festa ? 0.25 + Math.random() * 0.4 : 1.6 + Math.random() * 2.4);
    }
    scoppi = scoppi.filter((s) => t - s.nato < 1.7);
    disegna();
  }

  misura();
  addEventListener('resize', misura);
  if (!calmo.matches) requestAnimationFrame(giro);
  return { festa() { festa = true; prossimo = t; } };
}
