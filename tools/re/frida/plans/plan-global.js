// Plan global de l'optimiseur dans la base de l'usine (utilisateur, 14/11/2026 : « t'as peut etre moyen de mettre le plan
// global en base aussi non, ca sera plus facile ») : la solution du solveur de points (tools/solver/analyzeSinkPoints.js,
// sortie sinkAnalysis_<heure>.json) dans les tables plan_* de usine.sqlite (usine-db.js), gardees d'un chargement de la
// base a l'autre ; vue plan_ecart : machines du plan contre machines en place, par recette.
//
//   node plan-global.js charger [<sinkAnalysis.json>]       defaut : tools/solver/sinkAnalysis_163330.json (le plan retenu)
//   node plan-global.js ecart [--machine motif] [--json]     par recette : plan, en place, equivalent a 100 %, couvert
//
// Le plan : variables recipe_<recette> (value = machines a 100 %, flows = debits par machine, < 0 consommes, PowerUnit en
// MW), mine_<objet> (extraction /min), sink_<objet> (value = debit au broyeur, flows.sink = points par objet), gen_* et
// npp_* (generateurs : nombre, flux par generateur) ; objective = points par minute ; generatorClock = cadence des
// generateurs.
'use strict';
const fs = require('fs');
const path = require('path');
const { open, meta, tx } = require('./usine-db');

const argv = process.argv.slice(2);
const DEFAUT = path.join(__dirname, '..', '..', '..', 'solver', 'sinkAnalysis_163330.json');
const opt = (n) => { const i = argv.indexOf('--' + n); return i < 0 ? null : argv[i + 1]; };
const objetDe = (f) => f.replace(/^flow_/, '');

function charger() {
  const src = argv[1] && !argv[1].startsWith('--') ? path.resolve(argv[1]) : DEFAUT;
  const p = JSON.parse(fs.readFileSync(src, 'utf8'));
  const db = open();
  const n = { recette: 0, flux: 0, extraction: 0, sink: 0, generateur: 0, objet: 0, autre: [] };
  tx(db, () => {
    for (const t of ['plan', 'plan_objet', 'plan_recette', 'plan_flux', 'plan_extraction', 'plan_sink', 'plan_generateur']) db.exec('delete from ' + t);
    const ip = db.prepare('insert into plan(cle, valeur) values (?, ?)');
    ip.run('source', path.basename(src)); ip.run('charge_t', String(Date.now()));
    ip.run('objectif', String(p.objective)); ip.run('cadence_generateurs', String(p.generatorClock));
    const io = db.prepare('insert into plan_objet(objet, nom, radioactif, fluide) values (?, ?, ?, ?)');
    for (const [k, v] of Object.entries(p.items || {})) { io.run(k, v.name || null, v.radioactive ? 1 : 0, v.liquid ? 1 : 0); n.objet++; }
    const ir = db.prepare('insert into plan_recette(recette, nom, machine, alternative, produit, machines) values (?, ?, ?, ?, ?, ?)');
    const ifl = db.prepare('insert into plan_flux(recette, objet, par_machine) values (?, ?, ?)');
    const ie = db.prepare('insert into plan_extraction(objet, debit) values (?, ?)');
    const is = db.prepare('insert into plan_sink(objet, debit, points) values (?, ?, ?)');
    const ig = db.prepare('insert into plan_generateur(genre, nombre, flux) values (?, ?, ?)');
    for (const [k, v] of Object.entries(p.variables || {})) {
      const flows = v.flows || {};
      if (k.startsWith('recipe_')) {
        const rec = k.slice(7), info = (p.recipes || {})[rec] || {};
        ir.run(rec, info.name || null, info.machine || null, info.alternate ? 1 : 0, info.mainProduct || null, v.value); n.recette++;
        for (const [f, d] of Object.entries(flows)) { ifl.run(rec, objetDe(f), d); n.flux++; }
      } else if (k.startsWith('mine_')) { ie.run(k.slice(5), v.value); n.extraction++; }
      else if (k.startsWith('sink_')) { is.run(k.slice(5), v.value, flows.sink === undefined ? null : flows.sink); n.sink++; }
      else if (/^(gen|npp)_/.test(k)) { ig.run(k, v.value, JSON.stringify(Object.fromEntries(Object.entries(flows).map(([f, d]) => [objetDe(f), d])))); n.generateur++; }
      else n.autre.push(k);
    }
  });
  meta(db, 'plan_source', path.basename(src));
  console.log('plan ' + path.basename(src) + ' : ' + n.recette + ' recettes (' + n.flux + ' flux), ' + n.extraction + ' extractions, ' + n.sink + ' objets au broyeur, '
    + n.generateur + ' genres de generateurs, ' + n.objet + ' objets ; objectif ' + Math.round(p.objective).toLocaleString('fr-FR') + ' points/min'
    + (n.autre.length ? ' ; variables non reconnues : ' + n.autre.join(' ') : ''));
}

function ecart() {
  const db = open();
  const src = db.prepare("select valeur from plan where cle = 'source'").get();
  if (!src) throw new Error('plan absent de la base : node plan-global.js charger');
  const motif = opt('machine');
  let rows = db.prepare('select * from plan_ecart').all();
  if (motif) rows = rows.filter((r) => new RegExp(motif, 'i').test(String(r.machine)));
  rows.sort((a, b) => (b.plan - b.equivalent) - (a.plan - a.equivalent));
  if (argv.includes('--json')) { console.log(JSON.stringify(rows, null, 1)); return; }
  console.log('plan ' + src.valeur + ' contre l\'usine (machines a 100 %, en marche)');
  console.log('recette'.padEnd(44), 'machine'.padEnd(16), 'plan'.padStart(8), 'en place'.padStart(9), 'equiv.'.padStart(8), 'couvert'.padStart(8));
  for (const r of rows) {
    console.log(String(r.nom || r.recette).slice(0, 43).padEnd(44), String(r.machine || '').replace(/^Desc_|_C$/g, '').slice(0, 15).padEnd(16), r.plan.toFixed(1).padStart(8),
      String(r.en_place).padStart(9), r.equivalent.toFixed(1).padStart(8), (r.couvert === null ? '-' : Math.round(r.couvert * 100) + ' %').padStart(8));
  }
  const tot = db.prepare('select sum(plan) p, sum(min(equivalent, plan)) e from plan_ecart').get();
  console.log('total : ' + Math.round(tot.p) + ' machines au plan, ' + Math.round(tot.e) + ' couvertes (' + Math.round((tot.e / tot.p) * 100) + ' %)');
}

const cmd = argv[0];
try {
  if (cmd === 'charger') charger();
  else if (cmd === 'ecart') ecart();
  else throw new Error('usage : node plan-global.js charger [<sinkAnalysis.json>] | ecart [--machine motif] [--json]');
} catch (e) { console.error('ECHEC :', e.message); process.exitCode = 1; }
