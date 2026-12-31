# Torneo di Capodanno

- `/` tabellone pubblico, con il QR per iscriversi: classifica, ultimi punti, punti gioco per gioco. Si aggiorna ogni 10 secondi.
- Allo scoccare del nuovo anno compaiono podio e campione, oppure, se il torneo è prorogato, quando lo si finisce dalla gestione. `/?anteprima` li mostra dopo 10 secondi, senza toccare i dati.
- `/entra` registrazione degli invitati: faccina, nome, PIN di 4 cifre. Il telefono resta riconosciuto per 30 giorni.
- `/vota` scheda di voto della gara di cucina. Compare un banner sul tabellone e nel profilo quando la votazione è aperta.
- `/invito` foglio da stampare con QR e codice della festa (serve l'accesso alla gestione).
- `/gestione` pannello con password: persone, giochi, punti, storico con annulla.

| | |
|---|---|
| In locale | `npm install`, `npm run dev` → http://localhost:4800 (password `prova`, dati in `dati/`) |
| Prove | `npm test` |
| Online | progetto Vercel `torneo-capodanno`, da questa cartella: `npx vercel deploy --prod` |

I dati online stanno in `torneo.json`, in un archivio Vercel Blob privato collegato al progetto.
Variabili su Vercel: `TORNEO_PASSWORD` (l'accesso), `TORNEO_CODICE` (il codice della festa, 5 lettere o cifre maiuscole), `TORNEO_SEGRETO` (firma dei cookie e dei PIN: cambiarlo scollega tutti e invalida i PIN), più quelle del Blob.
Per cambiare password: modificare `TORNEO_PASSWORD` e ripubblicare; si scollega chi gestisce, non gli invitati.

Le regole (operazioni, totali, pari merito) sono in `public/torneo.js`, usate sia dal server sia dal pannello.
