# Torneo di Capodanno

- `/` tabellone pubblico: classifica, ultimi punti, punti gioco per gioco. Si aggiorna ogni 10 secondi.
- Allo scoccare del nuovo anno compaiono podio e campione. `/?anteprima` li mostra dopo 10 secondi, senza toccare i dati.
- `/gestione` pannello con password: persone, giochi, punti, storico con annulla.

| | |
|---|---|
| In locale | `npm install`, `npm run dev` → http://localhost:4800 (password `prova`, dati in `dati/`) |
| Prove | `npm test` |
| Online | progetto Vercel `torneo-capodanno`, da questa cartella: `npx vercel deploy --prod` |

I dati online stanno in `torneo.json`, in un archivio Vercel Blob privato collegato al progetto.
Variabili su Vercel: `TORNEO_PASSWORD` (l'accesso), `TORNEO_SEGRETO` (firma del cookie), più quelle del Blob.
Per cambiare password: modificare `TORNEO_PASSWORD` e ripubblicare; tutti i dispositivi vengono scollegati.

Le regole (operazioni, totali, pari merito) sono in `public/torneo.js`, usate sia dal server sia dal pannello.
