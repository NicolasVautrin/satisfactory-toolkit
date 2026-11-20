// Controle d'aller-retour d'une sauvegarde avec le parseur du projet (lib/shared/parser.js : accroches et conversion au
// format 4.x, lib/shared/saveFormat.js) : lecture, ajout d'objets de chaque famille crees par satisfactoryLib, ecriture
// d'une copie, relecture, comparaison des valeurs. A relancer apres une mise a jour du jeu ou du parseur.
// Fait le 11/11/2026 sur la sauvegarde automatique de la partie (278 270 objets) : relecture complete (aucun objet lu
// partiellement), 45 objets sur 48 identiques, ecarts attendus (reels relus en simple precision, texte sans historique
// note -1 au lieu de 255). Durees : lecture ~110 s, ecriture ~120 s, relecture ~340 s.
// usage : node --max-old-space-size=8192 tools/saveRoundTrip.js <sauvegarde.sav> <copie ecrite.sav>
'use strict';
const path = require('path');
const { Parser } = require('../lib/shared/parser');
const { boolValue, tagsOf } = require('../lib/shared/saveFormat');
const lib = require('../satisfactoryLib');
const { readFileAsArrayBuffer, writeSaveToFile, initSession, Vector3D } = lib;

const [src, out] = process.argv.slice(2);
if (!src || !out || path.resolve(src) === path.resolve(out)) throw new Error('usage : node tools/saveRoundTrip.js <sauvegarde.sav> <copie ecrite.sav> (copie distincte)');
const secs = (t) => Math.round((Date.now() - t) / 1000);

let t = Date.now();
const save = Parser.ParseSave(path.basename(src), readFileAsArrayBuffer(src));
console.log('lecture', secs(t), 's ; accroches du parseur :', Parser && require('../lib/shared/parser').PATCHES.join(' | '));
const all0 = Object.values(save.levels).flatMap((l) => l.objects);
const tagged = all0.find((o) => o.properties && o.properties.Tags);
console.log('etiquettes du premier objet etiquete :', tagged ? tagged.instanceName.split('.').pop() + ' ' + JSON.stringify(tagsOf(tagged)) : 'aucun');
const cons = all0.find((o) => /Build_ConstructorMk1_C$/.test(o.typePath || '') && o.properties.mProductivityMonitorEnabled);
if (cons) { const p = cons.properties.mProductivityMonitorEnabled; console.log('booleen relu : mProductivityMonitorEnabled =', p.value, '(drapeaux', p.flags + ')'); }

const main = Object.values(save.levels).find((l) => l.objects && l.objects.length > 1000);
initSession();
const V = (x, y, z) => new Vector3D(x, y, z), X = 1000000; // loin de tout, la copie n'est pas faite pour etre chargee
const cases = {
  constructeur: () => lib.Constructor.create(X, 0, 0),
  convoyeur: () => lib.ConveyorBelt.create({ pos: V(X, 2000, 0), dir: V(0, 1, 0) }, { pos: V(X, 4000, 0), dir: V(0, -1, 0) }, 6),
  tuyau: () => lib.Pipe.create({ pos: V(X + 500, 2000, 0), dir: V(0, 1, 0) }, { pos: V(X + 500, 4000, 0), dir: V(0, -1, 0) }, 2),
  repartiteur: () => lib.ConveyorSplitter.create(X + 1000, 0, 0),
  ascenseur: () => lib.ConveyorLift.create(V(X + 2000, 0, 0), 1200),
  jonction: () => lib.PipeJunction.create(X + 3000, 0, 0),
  poteau: () => lib.ConveyorPole.create(X + 4000, 0, 0),
  rail: () => lib.RailroadTrack.create({ pos: V(X, 10000, 0), dir: V(1, 0, 0) }, { pos: V(X + 3000, 10000, 0), dir: V(1, 0, 0) }),
  gare: () => lib.TrainStation.create(X, 20000, 0, undefined, { name: 'ESSAI ALLER-RETOUR' }),
  signal: () => lib.RailroadSignal.create(X, 30000, 0),
};
const made = {};
for (const [k, f] of Object.entries(cases)) {
  try { made[k] = f().allObjects(); for (const o of made[k]) main.objects.push(o); } catch (e) { console.log(k.padEnd(13), 'CREATION ECHEC', e.message); }
}
// proprietes avant ecriture (format 3.x), sans les champs de format, pour comparer les valeurs relues
const strip = (v) => JSON.parse(JSON.stringify(v, (k, x) => (['ueType', 'subtype', 'structValueFields', 'propertyTagType', 'flags', 'type'].includes(k) ? undefined : x)));
const before = {};
for (const objs of Object.values(made)) for (const o of objs) before[o.instanceName] = strip(o.properties);

t = Date.now();
const n = writeSaveToFile(save, out);
console.log('ecriture', Math.round(n / 1048576), 'Mo en', secs(t), 's');

t = Date.now();
let partial = 0;
const warn = console.warn;
console.warn = (m, ...r) => { if (/could not be read fully/.test(String(m))) partial++; else if (!/dumped as raw bytes/.test(String(m))) warn(m, ...r); };
const back = Parser.ParseSave(path.basename(out), readFileAsArrayBuffer(out));
console.warn = warn;
console.log('relecture', secs(t), 's ; objets lus partiellement :', partial);
const all = new Map(Object.values(back.levels).flatMap((l) => l.objects).map((o) => [o.instanceName, o]));
// valeurs de structures en tableau : format 3.x enveloppe { value: {...} }, format 4.x direct
const norm = (x) => JSON.stringify(x, (kk, v) => (v && typeof v === 'object' && !Array.isArray(v) && v.value && v.value.properties && Object.keys(v).length <= 2 ? v.value : v));
for (const [k, objs] of Object.entries(made)) {
  let ok = 0; const bad = [];
  for (const o of objs) {
    const r = all.get(o.instanceName);
    if (!r) { bad.push(o.instanceName.split('.').pop() + ' absent'); continue; }
    const a = before[o.instanceName], b = strip(r.properties);
    for (const [pn, pv] of Object.entries(r.properties)) {
      const ps = [].concat(pv);
      if (ps.some((p) => p && p.propertyTagType && p.propertyTagType.name === 'BoolProperty')) {
        const bb = [].concat(b[pn]); bb.forEach((x, i) => { if (x) x.value = boolValue(ps[i]); }); b[pn] = bb.length === 1 ? bb[0] : bb;
      }
    }
    if (norm(a) === norm(b)) { ok++; continue; }
    const ks = Object.keys(a).filter((x) => norm(a[x]) !== norm(b[x]));
    bad.push(o.instanceName.split('.').pop() + ' : ' + ks.join(','));
    for (const kk of ks) console.log('   ecart', kk, 'avant', JSON.stringify(a[kk]).slice(0, 220), '| relu', JSON.stringify(b[kk]).slice(0, 220));
  }
  console.log(k.padEnd(13), objs.length, 'objets,', ok, 'identiques', bad.length ? '| DIFFERENCES ' + bad.slice(0, 3).join(' ; ') : '');
}
