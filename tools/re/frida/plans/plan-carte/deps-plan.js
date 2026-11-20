// Fermeture des fichiers du plan de la carte (pour les recopier dans le projet, 20/11/2026) : depuis les chaines et les
// outils d'analyse, suit les noms de fichiers du dossier cites dans chaque script ; classe chaque fichier en script,
// entree (lue, jamais ecrite par un script du plan) ou sortie (ecrite par un script du plan). Ecrit deps-plan.json.
'use strict';
const fs = require('fs');
const path = require('path');
const S = __dirname + '/';
const ENTREES = ['essai-tout.ps1', 'essai-rapide.ps1', 'essai-haut.ps1', 'tournees-carte.ps1', 'suivi.js', 'ecart-temps.js', 'carte-gisements.js',
  'carte-eau.js', 'carte-eau-sites.js', 'carte-regions.js', 'carte-eau-regions.js', 'carte-plan.js', 'bilan-nuke.js', 'fabriques-nuke.js',
  'liberes-carburant.js', 'passe-carburant.js', 'sites-carburant.js', 'analyse-convergence.js', 'postes-cout.py', 'trains-flux.js', 'fer-reste.js',
  'plan-niveaux.py', 'plan-haut.py', 'plan-schema.py', 'inexploites.js', 'gisements-gardes.js', 'recompte-haut.js', 'cpsat_lp.py', 'cpsat_hint.py',
  'cpsat_tournees.py', 'maj-doc-haut.js', 'maj-doc-redim.js', 'maj-doc-petrole.js', 'deps-plan.js', 'chaine-nuke.js', 'reseau-plan.js', 'convoyeurs-km.js',
  'essai-portees.ps1', 'mesure-placement.js', 'beton-local.js', 'passe2.js', 'inventaire-poutres-nuke.js', 'passe1.js', 'passe-alu.js', 'passe-petrole.js', 'passe-modules.js', 'poles-gare.js', 'tournees.js', 'reseau-voie.js', 'liberes-modules.js'].filter((f) => fs.existsSync(S + f));
const tous = new Set(fs.readdirSync(S).filter((f) => fs.statSync(S + f).isFile()));
const script = (f) => /\.(js|py|ps1)$/.test(f);
const vus = new Set(), file = [...ENTREES];
const cites = new Map(); // fichier -> fichiers cites
while (file.length) {
  const f = file.pop(); if (vus.has(f)) continue; vus.add(f);
  const t = fs.readFileSync(S + f, 'utf8');
  const noms = new Set();
  for (const m of t.matchAll(/[A-Za-z0-9_\-.]+\.(?:js|py|ps1|json|jpg|png|csv|txt)\b/g)) if (tous.has(m[0]) && m[0] !== f) noms.add(m[0]);
  // noms construits : passe5-<k>.json, reste5-<k>.json, hubs-haut-<k>.json, etc.
  for (const m of t.matchAll(/'([a-z0-9\-]+)-' \+ (?:k|NV|n|\(NV - 1\)|i) \+ '(\.json|-sol\.json)'/g)) for (const g of tous) if (g.startsWith(m[1] + '-') && g.endsWith(m[2])) noms.add(g);
  cites.set(f, [...noms]);
  for (const n of noms) if (script(n) && !vus.has(n)) file.push(n);
}
// sorties : ecrites par un script du plan
const ecrits = new Set();
for (const f of vus) {
  const t = fs.readFileSync(S + f, 'utf8');
  for (const re of [/writeFileSync\(S \+ '([^']+)'/g, /writeFileSync\(S \+ \(?[^,]*?'([a-z0-9\-.]+\.json)'/g, /open\(S \+ '([^']+)', 'w'\)/g, /\*>>? ([A-Za-z0-9_\-.]+)/g, /Set-Content ([A-Za-z0-9_\-.]+)/g, /Copy-Item [A-Za-z0-9_\-.\\]+ ([A-Za-z0-9_\-.]+\.json)\b/g, /'([a-z0-9\-]+\.json)'\)\);?\s*$/gm]) for (const m of t.matchAll(re)) ecrits.add(m[1]);
}
const donnees = new Set(); for (const f of vus) for (const n of cites.get(f)) if (!script(n)) donnees.add(n);
const scripts = [...vus].sort(), entrees = [...donnees].filter((d) => !ecrits.has(d)).sort(), sorties = [...donnees].filter((d) => ecrits.has(d)).sort();
const taille = (f) => fs.statSync(S + f).size;
fs.writeFileSync(S + 'deps-plan.json', JSON.stringify({ scripts, entrees, sorties }, null, 1));
console.log('scripts', scripts.length, '| entrees', entrees.length, (entrees.reduce((a, f) => a + taille(f), 0) / 1e6).toFixed(1), 'Mo | sorties', sorties.length, (sorties.reduce((a, f) => a + taille(f), 0) / 1e6).toFixed(1), 'Mo');
console.log('ENTREES :', entrees.map((f) => f + ' (' + Math.round(taille(f) / 1e3) + ' ko)').join(', '));

