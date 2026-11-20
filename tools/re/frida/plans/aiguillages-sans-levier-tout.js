// Aiguillages sans levier sur TOUS les rails de la partie (scan de la carte entiere), et pas seulement ceux des etats
// des plans comme aiguillages-sans-levier.js : le 29/10/2026, un aiguillage sans levier au carrefour N211 (raccord fait
// par railLink lors de la reprise de la nuit, hors de tout etat) restait sur la liaison ; les wagons des trains venant de
// la diagonale y etaient recales (sauts de 25 a 47 m mesures), d'ou une collision et deux trains deraillés (utilisateur :
// « comment t'as pu louper ca ? »). Meme sortie que aiguillages-sans-levier.js, lue par poser-leviers.js.
// node aiguillages-sans-levier-tout.js   -> aiguillages-sans-levier.json
'use strict';
const fs = require('fs');
const path = require('path');
const { call } = require('./client');

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function rpc(...a) { for (let i = 0; ; i++) { try { return await call(...a); } catch (e) { if (i >= 8) throw e; await sleep(1500); } } }

(async () => {
  const tracks = (await rpc('scan', 'FGBuildableRailroadTrack', null, 0, 100000, {})).items;
  const out = [], seen = new Set();
  let switches = 0;
  for (const t of tracks) {
    const r = await rpc('rails', t.path);
    for (const c of r.connections || []) {
      if ((c.connections || []).length < 2) continue;
      const connector = t.path + '.' + c.name;
      if (seen.has(connector)) continue;
      seen.add(connector);
      switches++;
      const s = await rpc('switchPosition', connector);
      if (!s.switchControl) out.push({ rail: t.path, name: c.name, connector, at: c.location, graph: r.graph, branches: s.branches });
    }
  }
  fs.writeFileSync(path.join(__dirname, 'aiguillages-sans-levier.json'), JSON.stringify(out, null, 1) + '\n');
  console.log(tracks.length, 'rails,', switches, 'aiguillages,', out.length, 'sans levier');
  for (const o of out) console.log(' ', o.rail.split('_C_').pop() + '.' + o.name, 'graphe', o.graph, '(' + [o.at.x, o.at.y, o.at.z].map((v) => Math.round(v / 100)).join(' ; ') + ')');
})().catch((e) => { console.log('ERREUR', e.message); process.exitCode = 1; });
