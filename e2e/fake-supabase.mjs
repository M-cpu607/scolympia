// Faux Supabase : auth + PostgREST, juste assez pour faire tourner l'app.
// Les données et les réponses sont dans faux-supabase-coeur.mjs ; ce
// fichier ne fait que les exposer en HTTP, sur le port 8901.
//
// Variables : FAUX_ROLE=recruteur, FAUX_CONDITIONS=0, FAUX_AGE=12,
// FAUX_QUOTA=0 (voir e2e/README.md).
import { createServer } from 'node:http';
import { creerFauxSupabase } from './faux-supabase-coeur.mjs';

const { repondre } = creerFauxSupabase({
  origine: 'http://127.0.0.1:8901',
  role: process.env.FAUX_ROLE,
  conditions: process.env.FAUX_CONDITIONS !== '0',
  age: process.env.FAUX_AGE ? Number(process.env.FAUX_AGE) : null,
  quota: process.env.FAUX_QUOTA != null ? Number(process.env.FAUX_QUOTA) : 3,
});

const ENTETES = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': '*',
  'Access-Control-Allow-Methods': '*',
  'Access-Control-Expose-Headers': 'Content-Range',
};

const journal = [];
createServer((req, res) => {
  let corps = '';
  req.on('data', (c) => (corps += c));
  req.on('end', () => {
    const u = new URL(req.url, 'http://x');
    journal.push(`${req.method} ${u.pathname}${u.search}`);
    const r = repondre(req.method, u, corps);
    if (r.brut !== undefined) {
      res.writeHead(r.code, { 'Content-Type': r.type, 'Access-Control-Allow-Origin': '*' });
      return res.end(r.brut);
    }
    // Un comptage (`{ count: 'exact', head: true }`) arrive en HEAD : le
    // total voyage dans Content-Range, et la réponse n'a pas de corps.
    // En renvoyer un faisait interrompre la requête par le navigateur.
    if (req.method === 'HEAD') {
      const total = Array.isArray(r.data) ? r.data.length : 0;
      res.writeHead(r.code, { ...ENTETES, 'Content-Type': 'application/json', 'Content-Range': `*/${total}` });
      return res.end();
    }
    res.writeHead(r.code, { ...ENTETES, 'Content-Type': 'application/json' });
    res.end(JSON.stringify(r.data));
  });
}).listen(8901, () => console.log('faux supabase sur 8901'));

process.on('SIGTERM', () => { console.log(journal.join('\n')); process.exit(0); });
setInterval(() => {}, 1 << 30);
