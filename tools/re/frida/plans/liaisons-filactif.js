// Une liaison par pile entre le filactif (Q) et les limiteurs IA (A) des unites 1 et 2 du bloc EM (utilisateur, 30/10/2026 :
// « go », apres le chiffrage du module 3). Constat en jeu : dans chaque unite, le collecteur des 3 piles de filactif et
// l'arrivee des 3 piles de limiteurs sont une seule ligne Mk6 (1 200/min) pour 27 fabriques (2 430) et 24 limiteurs (2 400) :
// filactif plein en haut des piles Q, limiteurs a sec en haut des piles A (capacite ~120 limiteurs/min pour ~208 au module 3).
// Montage : on coupe le collecteur de Q entre les piles (convoyeurs « collecteur 2>1 » et « 1>0 ») et l'arrivee du filactif
// de A (« arrivee 0 0>1 » et « 1>2 ») ; la pile 0 garde la liaison existante (relais 12 m a l'ouest), les piles 1 et 2
// recoivent chacune la leur : sortie ouest de leur fusionneur de collecteur -> relais (fusionneur cap 90 comme celui de la
// pile 0, 4,5 m a l'ouest du collecteur, entre les deux lignes, a l'est des poteaux de la pile voisine) -> entree ouest de
// leur repartiteur d'arrivee. Chaque pile : 9 fabriques (810/min) pour 8 limiteurs (800/min).
// node liaisons-filactif.js relais [--dry] | bascule [--dry] [--unite 1|2]     etat : liaisons-filactif-state.json
'use strict';
const fs = require('fs');
const path = require('path');
const { call, short } = require('./client');

const DRY = process.argv.includes('--dry');
const phase = process.argv[2];
const ui = process.argv.indexOf('--unite');
const UNITES = ui > 0 ? [Number(process.argv[ui + 1])] : [1, 2];
const FILE = path.join(__dirname, 'liaisons-filactif-state.json');
const st = fs.existsSync(FILE) ? JSON.parse(fs.readFileSync(FILE, 'utf8')) : { actors: {}, links: {}, removed: {} };
const save = () => { if (!DRY) fs.writeFileSync(FILE, JSON.stringify(st, null, 1) + '\n'); };
const pile = (e, u) => JSON.parse(fs.readFileSync(path.join(__dirname, 'barres-em-' + e + u + '-pile-state.json'), 'utf8'));
const MRG = 'Recipe_ConveyorAttachmentMerger_C', BELT = 'Recipe_ConveyorBeltMk6_C';
const AIR = { ignore: ['FGCDInvalidFloor'] };
const Y_RELAIS = -229450, Z_RELAIS = 6600; // comme les relais de la pile 0 (barres-em.js liaisons)
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
// l'hote ne traite qu'un appel a la fois (veilles en tache de fond) : on reessaie
async function rpc(...a) { for (let i = 0; ; i++) { try { return await call(...a); } catch (e) { if (i >= 8 || !/occupe|busy|ECONN|timeout/i.test(e.message)) throw e; await sleep(1500); } } }
async function free(actor, name) {
  const c = (await rpc('connections', actor)).find((k) => k.name === name);
  if (!c) throw new Error('connecteur ' + name + ' absent sur ' + short(actor));
  return !c.connected;
}

const PHASES = {
  async relais() {
    for (const u of UNITES) for (const s of [1, 2]) {
      const k = 'relais Q' + u + '>A' + u + ' pile ' + s;
      if (st.actors[k]) { console.log(k.padEnd(30), 'deja pose', short(st.actors[k])); continue; }
      const col = (await rpc('pose', pile('Q', u).parts['collecteur pile ' + s])).location;
      const at = { x: Math.round(col.x - 450), y: Y_RELAIS, z: Z_RELAIS };
      const r = await rpc('build', MRG, at, 90, Object.assign({ dryRun: DRY }, AIR));
      const bad = (r.blocking || []).length;
      console.log(k.padEnd(30), r.built ? short(r.actor) : bad ? 'REFUSE ' + JSON.stringify(r.blocking) : 'valide (essai)', JSON.stringify(at));
      if (!DRY && !r.built) throw new Error(k + ' refuse');
      if (r.built) { st.actors[k] = r.actor; save(); }
    }
  },

  // Par unite : coupe des 4 convoyeurs puis pose des 4 liaisons (coupure de l'unite le temps de la pose)
  async bascule() {
    for (const u of UNITES) {
      const q = pile('Q', u), a = pile('A', u);
      const coupes = [['Q' + u + ' collecteur 2>1', q.belts['collecteur 2>1']], ['Q' + u + ' collecteur 1>0', q.belts['collecteur 1>0']],
        ['A' + u + ' arrivee 0 0>1', a.belts['arrivee 0 0>1']], ['A' + u + ' arrivee 0 1>2', a.belts['arrivee 0 1>2']]];
      for (const s of [1, 2]) if (!st.actors['relais Q' + u + '>A' + u + ' pile ' + s]) throw new Error('relais de la pile ' + s + ' de l\'unite ' + u + ' absent (phase relais)');
      if (DRY) { for (const [k, p] of coupes) console.log(k.padEnd(30), 'a demonter', short(p)); continue; }
      for (const [k, p] of coupes) {
        if (st.removed[k]) continue;
        const r = await rpc('dismantle', p, true); // poses par barres-em.js lors d'une autre session de l'agent

        console.log(k.padEnd(30), 'demonte', JSON.stringify(r).slice(0, 120));
        st.removed[k] = p; save();
      }
      await sleep(1500);
      for (const s of [1, 2]) {
        const R = st.actors['relais Q' + u + '>A' + u + ' pile ' + s];
        const col = q.parts['collecteur pile ' + s], arr = a.parts['arrivee 0 pile ' + s];
        for (const [k, from, fn, to, tn] of [['Q' + u + ' pile ' + s + ' > relais', col, 'Output1', R, 'Input1'],
          ['relais > A' + u + ' pile ' + s, R, 'Output1', arr, 'Input1']]) {
          if (st.links[k]) continue;
          if (!(await free(from, fn)) || !(await free(to, tn))) throw new Error(k + ' : connecteur encore occupe (' + short(from) + '.' + fn + ' / ' + short(to) + '.' + tn + ')');
          const r = await rpc('belt', BELT, from, fn, { path: to, name: tn }, {});
          if (!r.built || !r.snapped || r.snapped.some((x) => x === null)) throw new Error(k + ' : ' + (r.built ? 'bout non accroche ' + JSON.stringify(r.snapped) : 'refuse ' + JSON.stringify(r.blocking)));
          st.links[k] = r.actor; save();
          console.log(k.padEnd(30), short(r.actor));
        }
      }
    }
  },
};

if (!PHASES[phase]) { console.error('usage : node liaisons-filactif.js <' + Object.keys(PHASES).join('|') + '> [--dry] [--unite 1|2]'); process.exit(1); }
PHASES[phase]().catch((e) => { console.log('ERREUR', e.message); process.exitCode = 1; });
