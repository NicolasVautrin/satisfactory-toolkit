// Purge d'une ligne de convoyeurs (objets etrangers bloques devant les machines) SANS DEMONTAGE (01/12/2026, S222 :
// oscillateurs dans la ligne du quartz de la silice, quartz dans celle des oscillateurs des barres d'uranium ;
// utilisateur : « t'as une procedure pour nettoyer une ligne ? », puis « y'a vraiment pas moyen d'etre plus fin que de
// tout demonter ? »). Les objets etrangers sont retires un par un des chaines de convoyeurs par la fonction du jeu
// AFGConveyorChainActor::Factory_RemoveItemAt (RPC chainPurge de l'agent), et des tampons des repartiteurs / fusionneurs
// (removeItems). Plus besoin de demonter et reposer les convoyeurs (ancienne procedure de convoyeurs.md, gare 33).
//  releve  : suit le flux vers l'aval depuis un ou plusieurs connecteurs (--de <acteur>.<connecteur>, separes par des
//            virgules), a travers convoyeurs, ascenseurs, repartiteurs (toutes les sorties raccordees) et fusionneurs,
//            jusqu'aux machines ; releve les chaines qui portent un objet hors de --objets (noms courts :
//            RawQuartz,Stone) et les tampons sales. Ecrit purge-<nom>-state.json.
//  purge   : retire les objets etrangers des chaines relevees, puis des tampons ; repasse (nouveau releve) tant qu'il en
//            reste, 4 passes au plus (un tampon vide apres coup peut avoir repousse un objet dans un convoyeur).
//  verifie : nouveau releve, sans rien retirer.
// Usage : node purge.js releve|purge|verifie --nom <nom> [--de <acteur>.<connecteur>[,...] --objets <A,B>] [--max n]
//   (--de / --objets : au premier releve ; repris de l'etat ensuite)
'use strict';

const fs = require('fs');
const path = require('path');
const { call, short } = require('./client');

const argv = process.argv.slice(2);
const opt = (k) => { const i = argv.indexOf('--' + k); return i >= 0 ? argv[i + 1] : undefined; };
const PRE = '/Game/FactoryGame/Map/GameLevel01/Persistent_Level.Persistent_Level:PersistentLevel.';
const full = (p) => (p.startsWith('/Game') ? p : PRE + p);
const nom = opt('nom');
if (!nom) throw new Error('--nom obligatoire');
const FICHIER = path.join(__dirname, 'purge-' + nom + '-state.json');
const st = fs.existsSync(FICHIER) ? JSON.parse(fs.readFileSync(FICHIER, 'utf8')) : {};
const save = () => fs.writeFileSync(FICHIER, JSON.stringify(st, null, 1) + '\n');
const court = (c) => String(c).split('.').pop().replace(/^Desc_|_C$/g, '');
const LOGI = /ConveyorBelt|ConveyorLift/;
const ATTACH = /ConveyorAttachment|Splitter|Merger/;
const departs = () => (opt('de') ? opt('de').split(',').filter(Boolean) : st.departs || []);
const bons = () => (opt('objets') ? opt('objets').split(',').filter(Boolean) : st.objets || []);

async function tampon(att) {
  const d = await call('dump', att, 1, 1, ['mBufferInventory']);
  if (!d.mBufferInventory || typeof d.mBufferInventory !== 'string') return { inv: null, objets: {} };
  const i = await call('dump', d.mBufferInventory, 4, 60, ['mInventoryStacks']);
  const objets = {};
  for (const x of i.mInventoryStacks || []) { if (!x.NumItems) continue; const c = String(x.Item && x.Item.ItemClass); objets[c] = (objets[c] || 0) + x.NumItems; }
  return { inv: d.mBufferInventory, objets };
}

// parcours vers l'aval : chaines (une piece representante chacune, avec ses objets) et repartiteurs / fusionneurs
async function releve() {
  const B = bons();
  if (!departs().length || !B.length) throw new Error('--de et --objets obligatoires au premier releve');
  const max = Number(opt('max') || 800);
  const file = departs().map((d) => { const i = d.lastIndexOf('.'); return [full(d.slice(0, i)), d.slice(i + 1)]; });
  const vus = new Set(), chaines = new Map(), attaches = new Set(file.filter(([a]) => ATTACH.test(a)).map(([a]) => a));
  let n = 0;
  while (file.length && n++ < max) {
    const [a, cn] = file.shift();
    const c = (await call('connections', a)).find((x) => x.name === cn);
    if (!c || !c.connected) continue;
    const b = c.to.slice(0, c.to.lastIndexOf('.')), via = c.to.slice(c.to.lastIndexOf('.') + 1);
    if (vus.has(b)) continue;
    vus.add(b);
    if (LOGI.test(b)) {
      const r = await call('chainPurge', b, B, 0, true);
      if (r.chain && !chaines.has(r.chain)) chaines.set(r.chain, { piece: b, objets: r.items || {}, etrangers: r.foreign || 0 });
    } else if (ATTACH.test(b)) attaches.add(b);
    else continue; // machine, stockage : fin de branche
    const cs = (await call('connections', b)).filter((x) => /Conveyor|Input|Output/.test(x.name));
    for (const s of cs.filter((x) => x.name !== via && (x.direction === 'output' || x.name === 'ConveyorAny1') && x.connected)) file.push([b, s.name]);
  }
  const sales = [...chaines.entries()].filter(([, v]) => v.etrangers > 0).map(([ch, v]) => Object.assign({ chaine: ch }, v));
  const tamponsSales = {};
  for (const a of attaches) {
    const t = await tampon(a);
    const e = Object.entries(t.objets).filter(([k]) => !B.includes(court(k)));
    if (e.length) tamponsSales[a] = { inv: t.inv, objets: Object.fromEntries(e) };
  }
  const tot = {};
  for (const s of sales) for (const [k, v] of Object.entries(s.objets)) if (!B.includes(k)) tot[k] = (tot[k] || 0) + v;
  for (const t of Object.values(tamponsSales)) for (const [k, v] of Object.entries(t.objets)) tot[court(k) + ' (tampons)'] = (tot[court(k) + ' (tampons)'] || 0) + v;
  Object.assign(st, { nom, departs: departs(), objets: B, releve_t: Date.now(), parcourues: vus.size, chaines: chaines.size, sales, attaches: [...attaches], tamponsSales });
  save();
  console.log('parcouru :', vus.size, 'pieces,', chaines.size, 'chaines,', attaches.size, 'repartiteurs / fusionneurs ; sales :', sales.length, 'chaines,', Object.keys(tamponsSales).length, 'tampons ; objets etrangers', JSON.stringify(tot));
  return { sales, tamponsSales };
}

const PHASES = {
  releve,
  verifie: releve,
  async purge() {
    let r = st.sales ? { sales: st.sales, tamponsSales: st.tamponsSales || {} } : await releve();
    const total = {};
    for (let passe = 1; passe <= 4; passe++) {
      if (!r.sales.length && !Object.keys(r.tamponsSales).length) break;
      console.log('passe', passe, ':', r.sales.length, 'chaines,', Object.keys(r.tamponsSales).length, 'tampons');
      for (const s of r.sales) {
        const x = await call('chainPurge', s.piece, bons(), 5000, false);
        for (const [k, v] of Object.entries(x.removed || {})) total[k] = (total[k] || 0) + v;
        if (x.error) console.log('   ', short(s.piece), x.error);
      }
      for (const [a, t] of Object.entries(r.tamponsSales)) {
        for (const [cls, k] of Object.entries(t.objets)) {
          await call('removeItems', t.inv, k, cls);
          total[court(cls) + ' (tampons)'] = (total[court(cls) + ' (tampons)'] || 0) + k;
        }
      }
      r = await releve();
    }
    console.log('retires :', JSON.stringify(total));
  },
};

const ph = argv[0];
if (!PHASES[ph]) { console.error('usage : node purge.js releve|purge|verifie --nom <nom> [--de ...] [--objets ...]'); process.exit(2); }
PHASES[ph]().then(() => process.exit(0)).catch((e) => { console.error('ECHEC', e.message); process.exit(1); });
