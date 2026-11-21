// Donnees de l'eau lues en jeu -> base de l'usine (utilisateur, 21/11/2026 : « tu as conserve la data sur l'eau dans la
// base ? ») : volumes d'eau du jeu (volumes-eau.json, volumes-eau.js) et emplacements d'extracteur d'eau juges en jeu par
// une pose a blanc, terrain charge (releve-extracteurs.json, releve-extracteurs.js : 15 262 emplacements, 58 min en jeu le
// 21/11/2026). Tables eau_volume et eau_emplacement de plans/cache/usine.sqlite (usine-db.js), gardees d'un chargement
// de la base a l'autre. Un emplacement deja present est remplace par le releve le plus recent.
//   node eau-base.js            (ecrit)     node eau-base.js --lire     (comptes de la base)
'use strict';
const fs = require('fs');
const S = __dirname.replace(/\\/g, '/') + '/';
const U = require('../usine-db');
const db = U.open();
if (!process.argv.includes('--lire')) {
  const V = fs.existsSync(S + 'volumes-eau.json') ? JSON.parse(fs.readFileSync(S + 'volumes-eau.json', 'utf8')) : [];
  const R = fs.existsSync(S + 'releve-extracteurs.json') ? JSON.parse(fs.readFileSync(S + 'releve-extracteurs.json', 'utf8')) : { points: [] };
  const tv = fs.existsSync(S + 'volumes-eau.json') ? Math.round(fs.statSync(S + 'volumes-eau.json').mtimeMs) : 0;
  const tr = R.date ? Date.parse(R.date) : 0;
  const iv = db.prepare('insert or replace into eau_volume values (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)');
  const ie = db.prepare('insert or replace into eau_emplacement values (?, ?, ?, ?, ?, ?, ?, ?, ?)');
  U.tx(db, () => {
    for (const v of V) { const b = v.bounds, L = b.location; iv.run(v.path, L.x, L.y, L.z, b.rotation ? b.rotation.yaw : 0, b.min.x, b.min.y, b.min.z, b.max.x, b.max.y, b.max.z, tv); }
    for (const p of R.points) ie.run(p.x, p.y, p.sorte, p.niveau, p.ok ? 1 : 0, p.rot == null ? null : p.rot, p.ok ? null : (p.blocking || []).join(','), p.essais ? p.essais.join(' ') : null, tr);
  });
  console.log('ecrit dans la base :', V.length, 'volumes d\'eau,', R.points.length, 'emplacements d\'extracteur juges en jeu');
}
const n = (sql) => db.prepare(sql).get().n;
console.log('base', U.FILE, ': eau_volume', n('select count(*) n from eau_volume'), '| eau_emplacement', n('select count(*) n from eau_emplacement'), '(acceptes', n('select count(*) n from eau_emplacement where ok = 1') + ')');
for (const r of db.prepare('select sorte, count(*) n, sum(ok) ok from eau_emplacement group by sorte').all()) console.log('   ' + r.sorte + ' : ' + r.ok + ' acceptes sur ' + r.n);
