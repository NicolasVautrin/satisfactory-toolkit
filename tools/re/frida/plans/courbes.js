// Controle de forme des convoyeurs deja poses (utilisateur, 28/11/2026, capture de deux boucles en haut de colonnes
// d'ascenseurs : « tu check pas la spline des belt que tu pose ? »). Pour chaque convoyeur de la base de l'usine (table
// courbe), echantillonne la spline (forme-spline.js) et signale :
//  - retour en arriere : un troncon dont le sens s'oppose a la corde (boucle, demi-tour) ;
//  - detour : longueur > 1,5 x la corde (corde > 1 m) ;
//  - virage serre (--serres) : rayon horizontal < 3 m (le jeu accepte 1,8 m ; c'est souvent le bout d'un convoyeur qui
//    arrive en biais dans un connecteur, a juger a l'oeil).
// La garde de client.js refuse deja a la pose les deux premiers defauts ; ce controle sert pour l'existant.
// node courbes.js [--depuis <id>] [--pieces a,b,...] [--etat f1.json,f2.json] [--tout] [--serres]
//   --depuis : pieces dont le numero est inferieur (posees apres : le jeu numerote en decroissant) ; --etat : convoyeurs
//   cites dans des fichiers d'etat (liens, troncons) ; par defaut, les convoyeurs poses depuis le numero 2146500000.
// La base doit etre a jour (base.js suivre). Sortie : une ligne par convoyeur signale, puis le bilan.
'use strict';
const fs = require('fs');
const path = require('path');
const db = require('./usine-db.js').open({ readonly: true });
const { forme, defaut } = require('./forme-spline');

const argv = process.argv.slice(2);
const opt = (n) => { const i = argv.indexOf('--' + n); return i < 0 ? null : argv[i + 1]; };
const num = (p) => Number(String(p).split('_').pop());

function choisir() {
  if (opt('pieces')) return opt('pieces').split(',').map((s) => s.trim());
  if (opt('etat')) {
    const out = new Set();
    for (const f of opt('etat').split(',')) {
      const txt = fs.readFileSync(path.isAbsolute(f) ? f : path.join(__dirname, f), 'utf8');
      for (const m of txt.matchAll(/Build_ConveyorBelt\w+_C_\d+/g)) out.add(m[0]);
    }
    return [...out];
  }
  const depuis = Number(opt('depuis') || 2146500000);
  return db.prepare("select path from piece where retire_t is null and classe like 'Build_ConveyorBelt%'").all()
    .map((r) => r.path).filter((p) => argv.includes('--tout') || num(p) < depuis);
}

const pieces = choisir();
const get = db.prepare('select c.points, p.x, p.y, p.z from courbe c join piece p on p.path = c.piece where c.piece like ?');
let vus = 0, sans = 0;
const signales = [];
for (const p of pieces) {
  const r = get.get('%' + String(p).split('.').pop());
  if (!r || !r.points) { sans++; continue; }
  vus++;
  const f = forme(JSON.parse(r.points)), why = defaut(f);
  if (argv.includes('--serres') && f.rayon < 3) why.push('virage de ' + f.rayon.toFixed(1) + ' m');
  if (why.length) signales.push({ p, f, why, at: { x: Math.round(r.x / 100), y: Math.round(r.y / 100), z: Math.round(r.z / 100) } });
}
signales.sort((a, b) => a.f.recul - b.f.recul);
for (const s of signales) console.log(String(s.p).split('.').pop().padEnd(36), ('(' + s.at.x + ' ; ' + s.at.y + ' ; ' + s.at.z + ' m)').padEnd(26), s.why.join(', '));
console.log('\n' + vus + ' convoyeurs controles, ' + signales.length + ' signales' + (sans ? ', ' + sans + ' sans courbe dans la base' : ''));
