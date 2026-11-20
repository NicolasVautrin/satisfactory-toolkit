// Petit serveur local pour afficher les pages du plan dans le navigateur integre de Claude Desktop (utilisateur, 19/11/2026 :
// « y'a moyen d'avoir une fenetre de suivi plus dynamique ») : sert plans/cache/carte/ en lecture seule sur 127.0.0.1:8770.
// La page suivi.html (ecrite par le script de suivi toutes les 5 s) se recharge toute seule.
//   node serve-suivi.js [port=8770]
'use strict';
const http = require('http');
const fs = require('fs');
const path = require('path');
const RACINE = path.join(__dirname, 'cache', 'carte');
const PORT = Number(process.argv[2] || 8770);
const TYPES = { '.html': 'text/html; charset=utf-8', '.jpg': 'image/jpeg', '.png': 'image/png', '.json': 'application/json', '.svg': 'image/svg+xml' };
http.createServer((req, res) => {
  const nom = decodeURIComponent((req.url || '/').split('?')[0]).replace(/^\/+/, '') || 'suivi.html';
  const f = path.join(RACINE, nom);
  if (!f.startsWith(RACINE) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.writeHead(404); res.end('introuvable'); return; }
  res.writeHead(200, { 'Content-Type': TYPES[path.extname(f)] || 'application/octet-stream', 'Cache-Control': 'no-store' });
  fs.createReadStream(f).pipe(res);
}).listen(PORT, '127.0.0.1', () => console.log('pages du plan sur http://127.0.0.1:' + PORT + '/suivi.html'));
