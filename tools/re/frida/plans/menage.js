// Menage d'une zone : ilots de reseau orphelins, relus en jeu et non dans la base (utilisateur, 16/11/2026 : « faut
// vraiment que tu trouves un moyen de faire un menage clean », « je crois que les reseaux sont renommes, pas sur que tu
// captes ca dans la base ») : une piece de reseau demontee apres le batiment ou elle est accrochee est reinscrite par le
// jeu sous un nouveau numero, bouts libres (client.js rattrape desormais ces pieces au demontage, par le journal).
// Ilot : pieces de reseau (tuyaux, pompes, jonctions, vannes, convoyeurs, ascenseurs, repartiteurs, fusionneurs)
// raccordees entre elles sans jamais toucher autre chose (machine, extracteur, conteneur, quai, piece hors de la zone) ni
// une piece des etats donnes (--garde : chantier en cours). Une chaine tuyau - pompe - tuyau abandonnee en est un ; une
// piece seule sans aucun raccord aussi. Machines jamais demontees ici.
// usage : node menage.js <x0,y0,x1,y1 en m> [--zmin m] [--zmax m] [--garde etat.json,...] [--demonte]
'use strict';
const fs = require('fs');
const path = require('path');
const { call } = require('./client');

const argv = process.argv.slice(2);
const opt = (k, d) => { const i = argv.indexOf('--' + k); return i >= 0 ? argv[i + 1] : d; };
const [x0, y0, x1, y1] = argv[0].split(',').map((v) => Number(v) * 100);
const zmin = Number(opt('zmin', '-30')) * 100, zmax = Number(opt('zmax', '200')) * 100;
const DEMONTE = argv.includes('--demonte');
const RESEAU = ['Build_PipelineMK2_C', 'Build_Pipeline_C', 'Build_PipelinePump_C', 'Build_PipelinePumpMk2_C', 'Build_PipelineJunction_Cross_C',
  'Build_PipelineValve_C', 'Build_ConveyorBeltMk6_C', 'Build_ConveyorBeltMk5_C', 'Build_ConveyorLiftMk6_C', 'Build_ConveyorAttachmentSplitter_C',
  'Build_ConveyorAttachmentMerger_C', 'Build_ConveyorAttachmentSplitterSmart_C', 'Build_ConveyorAttachmentSplitterProgrammable_C',
  'Build_ConveyorAttachmentMergerPriority_C'];
const actorOf = (c) => c.split('.').slice(0, -1).join('.');

const garde = new Set();
for (const f of (opt('garde', '') || '').split(',').filter(Boolean)) {
  const s = JSON.parse(fs.readFileSync(path.resolve(__dirname, f), 'utf8'));
  for (const t of ['actors', 'links']) for (const p of Object.values(s[t] || {})) garde.add(p);
}

(async () => {
  const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2, r = Math.hypot(x1 - x0, y1 - y0) / 2 + 2000;
  const dedans = (l) => l.x >= x0 && l.x <= x1 && l.y >= y0 && l.y <= y1 && l.z >= zmin && l.z <= zmax;
  const pieces = new Map(); // path -> { cls, voisins: [paths] }
  for (const cls of RESEAU) {
    const res = await call('scan', cls, { x: cx, y: cy, z: 0 }, r, 5000, {});
    for (const it of res.items.filter((i) => dedans(i.location))) {
      const conns = await call('connections', it.path).catch(() => []);
      pieces.set(it.path, { cls, voisins: conns.filter((c) => c.connected && c.to).map((c) => actorOf(c.to)) });
    }
  }
  // ancree : piece gardee, ou voisine d'une piece qui n'est pas du reseau de la zone (machine, piece hors zone)
  const ancree = (p) => garde.has(p) || pieces.get(p).voisins.some((v) => !pieces.has(v));
  const vu = new Set(), ilots = [];
  for (const p of pieces.keys()) {
    if (vu.has(p)) continue;
    const comp = [], file = [p];
    vu.add(p);
    while (file.length) {
      const q = file.shift();
      comp.push(q);
      for (const v of pieces.get(q).voisins) if (pieces.has(v) && !vu.has(v)) { vu.add(v); file.push(v); }
    }
    if (!comp.some(ancree)) ilots.push(comp);
  }
  const orphelins = ilots.flat(), parCls = {};
  for (const o of orphelins) { const c = pieces.get(o).cls; parCls[c] = (parCls[c] || 0) + 1; }
  console.log(pieces.size, 'pieces de reseau dans la zone ;', ilots.length, 'ilots orphelins,', orphelins.length, 'pieces :', JSON.stringify(parCls));
  if (DEMONTE && orphelins.length) {
    for (let i = 0; i < orphelins.length; i += 200) console.log('  lot', i / 200 + 1, JSON.stringify(await call('dismantleMany', orphelins.slice(i, i + 200), true)));
  }
  process.exit(0);
})().catch((e) => { console.error('ECHEC :', e.message); process.exit(1); });
