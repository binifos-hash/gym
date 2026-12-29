import { disegnaFaccia, titolone } from './comune.js';
import { sfondo } from './sfondo.js';

const $ = (id) => document.getElementById(id);
sfondo({ fuochi: true });
titolone($('titolo'));
$('facce').append(...[
  { colore: 0, occhi: 0, bocca: 0, extra: 1 }, { colore: 1, occhi: 4, bocca: 1, extra: 0 }, { colore: 2, occhi: 2, bocca: 5, extra: 4 },
  { colore: 4, occhi: 5, bocca: 3, extra: 3 }, { colore: 3, occhi: 1, bocca: 6, extra: 5 },
].map(disegnaFaccia));
$('stampa').addEventListener('click', () => print());

try {
  const r = await fetch('/api/invito');
  if (r.status === 401) location.replace('/gestione');
  else {
    if (!r.ok) throw new Error(r.status);
    const d = await r.json();
    $('qr').innerHTML = d.qr; // SVG generato dal nostro server
    $('codice').textContent = d.codice;
    $('dove').textContent = d.indirizzo;
    $('messaggio').hidden = true;
    $('foglio').hidden = false;
  }
} catch { $('messaggio').textContent = 'Non riesco a caricare il foglio. Ricarica la pagina.'; }
