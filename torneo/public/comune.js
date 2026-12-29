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
