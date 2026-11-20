// Diagnostic de tuyaux (lecture seule ; utilisateur, 29/10/2026 : « il faut que tu apprennes a diagnostiquer un pipe »),
// comme la fenetre du jeu (RPC pipeFluid) : pour chaque tuyau et jonction d'un etat de plan dont la
// cle correspond au motif, fluide, contenu (L et % du maximum) et debit (% du debit maximal, m3/min pour un tuyau).
// Debit instantane : le fluide fait des allers-retours d'un releve a l'autre, relever plusieurs fois ; son signe suit le
// sens de pose du tuyau (A CONFIRMER : les releves du 29/10 ne concordent pas tous). Lire contenu ET debit troncon par
// troncon : un reseau raccorde peut etre en train de se remplir (contenu qui monte de l'amont vers l'aval), bloque (plein,
// debit nul) ou vide en aval d'un point qui ne passe pas.
// usage : node diag-tuyaux.js <fichier-state.json> <motif de cle> [--vides]   (--vides : seulement ce qui est vide)
//        node diag-tuyaux.js --acteurs <acteur>[,<acteur>...]
const fs = require('fs');
const { call } = require('./client');
const DIR = __dirname + '/';
const PREFIX = '/Game/FactoryGame/Map/GameLevel01/Persistent_Level.Persistent_Level:PersistentLevel.';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function rpc(...a) { for (let i = 0; ; i++) { try { return await call(...a); } catch (e) { if (i >= 6) throw e; await sleep(1500); } } }
const court = (c) => (c ? String(c).split('.').pop().replace(/^Desc_|_C$/g, '') : '-');
(async () => {
  const vides = process.argv.includes('--vides');
  let items;
  if (process.argv[2] === '--acteurs') {
    items = process.argv[3].split(',').map((a) => [a, a.includes('/') ? a : PREFIX + a.replace(/^.*PersistentLevel\./, '')]);
  } else {
    const st = JSON.parse(fs.readFileSync(DIR + process.argv[2], 'utf8')), re = new RegExp(process.argv[3]);
    items = Object.entries(Object.assign({}, st.actors, st.links)).filter(([k, v]) => re.test(k) && /Pipeline(MK2_C|_C|Junction|Pump)/.test(v));
  }
  for (let i = 0; i < items.length; i += 20) {
    const part = items.slice(i, i + 20);
    const r = await rpc('pipeFluid', part.map(([, p]) => p));
    for (const [j, x] of r.entries()) {
      const [k, p] = part[j];
      if (x.error) { console.log(k.padEnd(36), 'ERREUR', x.error); continue; }
      if (vides && x.contentL > 0) continue;
      let f = '-';
      try { f = court((await rpc('dump', p, 1, 1, ['mCachedFluidDescriptor'])).mCachedFluidDescriptor); } catch (e) { /* jonction */ }
      console.log(k.padEnd(36), String(x.contentL).padStart(6), 'L', String(x.contentPct).padStart(5), '% | debit', String(x.flowPct).padStart(6), '%',
        x.flowM3min === null ? '' : String(x.flowM3min).padStart(7) + ' m3/min', '|', f);
    }
  }
})().catch((e) => { console.log('ERREUR', e.message); process.exitCode = 1; });
