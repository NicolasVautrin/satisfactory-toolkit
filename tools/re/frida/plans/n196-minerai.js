// N196 E257 : lignes de minerai (hologramme « n196-minerai », n196-minerai-plan.js ; utilisateur, 02/12/2026 : « ok go pour
// les lignes de minerai »). Repere du site (n196.js) : u vers l'est, v vers le sud (m).
//  - epine : deux piles de convoyeurs le long de v 0 (pile-convoyeurs.js) : basse (pied 50 m : etages 53 / 55 / 57) et
//    haute (pied 80 m : 83 / 85 / 87) ; une ligne par tete, qui entre dans sa tete par un convoyeur courbe depuis une colonne
//    10 m avant elle (pas de relais de plus) ; etages repartis pour qu'aucune colonne ne porte deux lignes au meme etage ;
//  - fer : N198 (sortie a l'est) -> repartiteur -> stators bas (colonne d'ascenseurs) et fusionneur sur la ligne des stators
//    hauts ; N195 (bout est) ouvre la ligne des stators hauts ; N178 -> le long de u 87 a 86 m -> fusionneur sur cette ligne ;
//  - cuivre sud : N162 -> le long de u -12 a 60 m (N184 entre par un relais) -> repartiteurs D1 / D2 / D3 entre la conduite
//    d'eau sud et les tetes -> ascenseurs -> poudre 2 / 3 (bas, haut) ;
//  - cuivre nord-est : N275 -> N212 -> le long de u 136 a 60 m -> repartiteurs -> poudre 1 / 4 ;
//  - cuivre nord-ouest : N248 -> etage 5 de la pile du canyon (colonnes 23 -> 31) -> repartiteur -> poudre 0.
// Phases : piles (ecrit les plans de pile) | axe | colonnes | foreuses | fer198 | fer195 | fer178 | sud | nordEst | nordOuest
//          | verifie  [--dry]
// Etat : n196-minerai-state.json (non versionne) ; plans de pile layouts/pile-n196-minerai-{bas,haut}.json
'use strict';

const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');
const client = require('./client');
const { short, etiquettes } = client;
const { poseur, REC } = require('./pose-lib');

const DRY = process.argv.includes('--dry');
const P = poseur({ fichier: path.join(__dirname, 'n196-minerai-state.json'), dry: DRY, nom: 'minerai N196', appel: client.call });
const { st, save, A } = P;
const call = client.call;
const TAG = 'module:n196', CIRC = 'circuit:n196';
const PRE = '/Game/FactoryGame/Map/GameLevel01/Persistent_Level.Persistent_Level:PersistentLevel.';
const G = { x: 256762, y: -196055 };
const W = (u, v, zm) => ({ x: Math.round(G.x + 100 * u), y: Math.round(G.y + 100 * v), z: Math.round(zm * 100) });
const SITE = () => JSON.parse(fs.readFileSync(path.join(__dirname, 'n196-state.json'), 'utf8')).actors;

// piles de l'epine : colonnes (u, d'ouest en est), pied (uu)
const PILES = {
  bas: { nom: 'n196-minerai-bas', base: 5000, cols: [-125, -92, -68, -48, 0, 20, 40, 84, 136] },
  haut: { nom: 'n196-minerai-haut', base: 8000, cols: [-125, -95, -64, -40, -20, 0, 48, 68, 112, 136, 165] },
};
const CU_SUD = ['Copper:N162E253>N196E257', 'Copper:N184E256>N196E257'], CU_NE = ['Copper:N212E270>N196E257', 'Copper:N275E288>N196E257'];
const CU_NO = ['Copper:N248E233>N196E257'], FER = ['Iron:N198E257>N196E257', 'Iron:N178E266>N196E257', 'Iron:N195E277>N196E257'];
// lignes : id, pile, etage, u d'entree, u de sortie, tete (bande, etage), source (cle de st.actors du connecteur de depart),
// lignes du plan
const LIGNES = [
  ['stators-bas', 'bas', 3, 0, -92, ['stators', 'bas'], 'de stators-bas', ['Iron:N198E257>N196E257']],
  ['poudre0-bas', 'bas', 1, -125, -68, ['poudre 0', 'bas'], 'de poudre0-bas', CU_NO],
  ['poudre2-bas', 'bas', 2, 0, -48, ['poudre 2', 'bas'], 'de poudre2-bas', CU_SUD],
  ['poudre3-bas', 'bas', 1, 0, 20, ['poudre 3', 'bas'], 'de poudre3-bas', CU_SUD],
  ['poudre1-bas', 'bas', 2, 136, 40, ['poudre 1', 'bas'], 'de poudre1-bas', CU_NE],
  ['poudre4-bas', 'bas', 1, 136, 84, ['poudre 4', 'bas'], 'de poudre4-bas', CU_NE],
  ['stators-haut', 'haut', 3, 165, -64, ['stators', 'haut'], 'de stators-haut', FER],
  ['poudre0-haut', 'haut', 1, -125, -40, ['poudre 0', 'haut'], 'de poudre0-haut', CU_NO],
  ['poudre2-haut', 'haut', 2, 0, -20, ['poudre 2', 'haut'], 'de poudre2-haut', CU_SUD],
  ['poudre3-haut', 'haut', 1, 0, 48, ['poudre 3', 'haut'], 'de poudre3-haut', CU_SUD],
  ['poudre1-haut', 'haut', 2, 136, 68, ['poudre 1', 'haut'], 'de poudre1-haut', CU_NE],
  ['poudre4-haut', 'haut', 1, 136, 112, ['poudre 4', 'haut'], 'de poudre4-haut', CU_NE],
];
const layoutFile = (p) => path.join(__dirname, 'layouts', 'pile-' + PILES[p].nom + '.json');
// plan de pile : connecteur de depart = st.actors[source] (« <acteur>.<connecteur> »), absent : ligne pas encore posable
function ecrirePiles() {
  const site = SITE();
  for (const [p, Pp] of Object.entries(PILES)) {
    const ci = (u) => { const i = Pp.cols.indexOf(u); if (i < 0) throw new Error('pile ' + p + ' : pas de colonne en u ' + u); return i; };
    const lignes = LIGNES.filter((l) => l[1] === p).map(([id, , etage, ue, us, [b, f], src, plan]) => {
      const tete = site[b + ' ' + f + ' minerai tete'];
      return { id, etage, entree: ci(ue), sortie: ci(us), de: st.actors[src] || null, a: tete ? short(tete) + '.Input1' : null, plan };
    });
    const lay = { nom: Pp.nom, colonnes: Pp.cols.map((u) => Object.assign(W(u, 0, 0), { base: Pp.base, z: undefined })), lignes };
    for (const c of lay.colonnes) delete c.z;
    fs.writeFileSync(layoutFile(p), JSON.stringify(lay, null, 1) + '\n');
  }
}
// pile-convoyeurs.js sur une pile (etape, --ligne optionnelle)
function pile(p, etape, ligne) {
  const args = [path.join(__dirname, 'pile-convoyeurs.js'), path.relative(__dirname, layoutFile(p)), etape].concat(ligne ? ['--ligne', ligne] : []).concat(DRY ? ['--dry'] : []);
  const env = Object.assign({}, process.env, { FG_ETIQUETTES: [TAG, CIRC, 'role:minerai'].join(',') });
  let out;
  try { out = execFileSync(process.execPath, args, { cwd: __dirname, encoding: 'utf8', maxBuffer: 64 << 20, env }); }
  catch (e) { out = String(e.stdout || '') + String(e.stderr || ''); if (!(e.status === 9 && !/ECHEC|ERREUR|Error/.test(out))) { console.log(out.split('\n').filter((l) => l.trim()).slice(-8).join('\n')); throw new Error('pile ' + p + ' ' + etape + (ligne ? ' ' + ligne : '')); } }
  return out;
}

// foreuses (foreuses.js --nom n196-minerai) : gisement -> { foreuse, cap, sortie }
const FOR = () => JSON.parse(fs.readFileSync(path.join(__dirname, 'foreuses-n196-minerai-state.json'), 'utf8'));
const TM = () => require('./trajet-lib')({ P, call, REC });
// connecteur de sortie libre d'une piece (ascenseur : bras du haut), tourne vers d (vecteur {x, y}) si donne
async function libre(a, d) {
  const cs = (await call('connections', a)).filter((c) => c.direction === 'output' && !c.connected);
  if (d) cs.sort((p, q) => (q.normal.x * d.x + q.normal.y * d.y) - (p.normal.x * d.x + p.normal.y * d.y));
  if (!cs.length) throw new Error('aucune sortie libre sur ' + short(a));
  return short(a) + '.' + cs[0].name;
}
// colonne d'ascenseurs depuis un connecteur jusqu'a z (uu), bras vers `sortie` : depart d'une ligne de pile (st.actors[cle])
async function departColonne(cle, de, sensDe, z, sortie) {
  if (st.actors[cle] || DRY) return st.actors[cle];
  const pn = await TM().port(de, 'output', sensDe), z0 = (await call('connections', de)).find((c) => c.name === pn).location.z;
  const top = await TM().colonne(cle, de, sensDe, z0, z, sortie);
  st.actors[cle] = await libre(top); save();
  console.log(cle.padEnd(44), st.actors[cle]);
  return st.actors[cle];
}
// fusionneur pose sur le convoyeur d'une ligne de pile, entre deux colonnes, a u (m)
async function fusionneurSurPile(cle, p, ligne, u) {
  if (st.actors[cle] || DRY) return st.actors[cle];
  const ps = JSON.parse(fs.readFileSync(path.join(__dirname, 'pile-' + PILES[p].nom + '-state.json'), 'utf8'));
  for (const b of ps.lignes[ligne] || []) {
    const cs = await call('connections', b), a0 = cs.find((c) => c.name === 'ConveyorAny0'), a1 = cs.find((c) => c.name === 'ConveyorAny1');
    const u0 = (a0.location.x - G.x) / 100, u1 = (a1.location.x - G.x) / 100;
    if (Math.min(u0, u1) + 4 > u || Math.max(u0, u1) - 4 < u) continue;
    const at = { x: Math.round(G.x + 100 * u), y: Math.round((a0.location.y + a1.location.y) / 2), z: Math.round((a0.location.z + a1.location.z) / 2) };
    const r = await call('buildAim', REC.merger, { x: at.x, y: at.y, z: at.z + 300 }, at, { onActor: b });
    if (!r.built) throw new Error(cle + ' : fusionneur refuse ' + JSON.stringify(r.blocking || r).slice(0, 150));
    st.actors[cle] = r.actor; save();
    console.log(cle.padEnd(44), 'construit', short(r.actor), 'cap', Math.round(r.hologram ? r.hologram.rotation.yaw : 0));
    return r.actor;
  }
  throw new Error(cle + ' : pas de troncon de ' + ligne + ' en u ' + u);
}
const posePile = (p, ligne) => { ecrirePiles(); const o = pile(p, 'convoyeurs', ligne); console.log(('pile ' + ligne).padEnd(44), o.split('\n').filter((l) => /NON|ECHEC|REFUS|BLOQUANT/.test(l)).slice(0, 3).join(' / ') || 'ok'); };

const PHASES = {
  // fer N195 (sortie a l'ouest, (191 ; 10)) : colonne jusqu'a l'etage 3 de la pile haute (87 m), bras a l'ouest ; ligne
  // des stators hauts de la colonne 165 a la colonne -64
  async fer195() {
    etiquettes(TAG, CIRC, 'role:minerai', 'ligne:Iron:N195E277>N196E257');
    const f = FOR()['223'];
    await departColonne('de stators-haut', f.foreuse, 'O', 8700, 'O');
    etiquettes(TAG, CIRC, 'role:minerai');
    if (!DRY) posePile('haut', 'stators-haut');
  },
  // fer N198 (sortie a l'est, (6 ; -19)) : repartiteur S198 (12 ; -19) ; sud -> colonne jusqu'a 57 m (etage 3 bas) ->
  // stators bas ; est -> colonne jusqu'a 87 m, bras au sud -> fusionneur sur la ligne des stators hauts en u 24
  async fer198() {
    etiquettes(TAG, CIRC, 'role:minerai', 'ligne:Iron:N198E257>N196E257');
    const f = FOR()['35'];
    const sp = await P.build('fer198 repartiteur', REC.splitter, Object.assign(W(12, (f.sortie.y - G.y) / 100, 0), { z: f.sortie.z + 100 }), 0, { ignore: ['FGCDInvalidFloor'] });
    await P.link('fer198 foreuse > repartiteur', REC.belt, f.foreuse, 'Output0', sp, 'Input1');
    await departColonne('de stators-bas', sp, 'S', 5700, 'S');
    const haut = await departColonne('fer198 vers stators haut', sp, 'E', 8700, 'S');
    const M = await fusionneurSurPile('fer198 fusionneur', 'haut', 'stators-haut', 24);
    if (haut && M && !st.links['fer198 > stators haut']) { const i = haut.lastIndexOf('.'); await P.link('fer198 > stators haut', REC.belt, PRE + haut.slice(0, i), haut.slice(i + 1), M, await TM().port(M, 'input', 'N')); }
    etiquettes(TAG, CIRC, 'role:minerai');
    if (!DRY) posePile('bas', 'stators-bas');
  },
  // fer N178 (sortie au nord, (87 ; 170)) : colonne jusqu'a 86 m -> le long de u 87 vers le nord -> fusionneur sur la ligne
  // des stators hauts en u 90 (entree sud)
  async fer178() {
    etiquettes(TAG, CIRC, 'role:minerai', 'ligne:Iron:N178E266>N196E257');
    const f = FOR()['49'], u = (f.sortie.x - G.x) / 100;
    const M = await fusionneurSurPile('fer178 fusionneur', 'haut', 'stators-haut', 90);
    await TM().trajet('fer178', f.foreuse, 'N', [Object.assign({ col: true, sortie: 'N' }, W(u, 165, 86)), W(u, 120, 86), W(u, 12, 86)], M, 'S');
  },
  // cuivre sud : N162 (sortie au nord, (-39 ; 336)) -> colonne a 60 m -> diagonale -> le long de u -12 -> relais (-12 ; 106)
  // (entree est : N184, colonne a 60 m) -> D1 (-12 ; 24) ; D1 -> D2 (-12 ; 16) : nord -> colonne jusqu'a 53 m -> poudre 3
  // bas ; ouest -> colonne jusqu'a 83 m -> poudre 3 haut ; D1 -> D3 (10 ; 24) : nord -> colonne jusqu'a 55 m -> poudre 2 bas ;
  // est -> colonne jusqu'a 85 m -> poudre 2 haut
  async sud() {
    etiquettes(TAG, CIRC, 'role:minerai', 'ligne:' + CU_SUD[0]);
    const air = { ignore: ['FGCDInvalidFloor'] };
    const D1 = await P.build('sud D1', REC.splitter, W(-12, 24, 60), -90, air);
    const D2 = await P.build('sud D2', REC.splitter, W(-12, 16, 60), -90, air);
    const D3 = await P.build('sud D3', REC.splitter, W(10, 24, 60), 0, air);
    await P.link('sud D1 > D2', REC.belt, D1, 'Output1', D2, 'Input1');
    if (!st.links['sud D1 > D3']) await P.link('sud D1 > D3', REC.belt, D1, DRY ? 'Output2' : await TM().port(D1, 'output', 'E'), D3, 'Input1');
    const f162 = FOR()['185'], u162 = (f162.sortie.x - G.x) / 100;
    await TM().trajet('cuivre sud', f162.foreuse, 'N', [Object.assign({ col: true, sortie: 'N' }, W(u162, 330, 60)), W(-12, 300, 60), W(-12, 200, 60), W(-12, 106, 60), W(-12, 62, 60)], D1, 'S', { diag: true });
    etiquettes(TAG, CIRC, 'role:minerai', 'ligne:' + CU_SUD[1]);
    const f184 = FOR()['188'], R = A('cuivre sud 3');
    if (R && !st.links['cuivre sud N184 > fin']) await TM().trajet('cuivre sud N184', f184.foreuse, 'N', [Object.assign({ col: true, sortie: 'O' }, W((f184.sortie.x - G.x) / 100, 104, 60))], R, 'E');
    etiquettes(TAG, CIRC, 'role:minerai', 'ligne:' + CU_SUD[0]);
    await departColonne('de poudre3-bas', D2, 'N', 5300, 'N');
    await departColonne('de poudre3-haut', D2, 'O', 8300, 'N');
    await departColonne('de poudre2-bas', D3, 'N', 5500, 'N');
    await departColonne('de poudre2-haut', D3, 'E', 8500, 'N');
    etiquettes(TAG, CIRC, 'role:minerai');
    if (!DRY) for (const [p, l] of [['bas', 'poudre3-bas'], ['haut', 'poudre3-haut'], ['bas', 'poudre2-bas'], ['haut', 'poudre2-haut']]) posePile(p, l);
  },
  // cuivre nord-est : N212 (sortie au sud, (136 ; -147)) -> colonne a 60 m -> le long de u 136 -> relais R (136 ; -120)
  // (entree est : N275 en diagonale) -> relais (136 ; -24) tourne a l'est -> repartiteurs E1..E4 (144 / 152 / 160 / 168 ; -24),
  // sorties sud -> colonnes -> poudre 4 bas, poudre 1 bas, poudre 4 haut, poudre 1 haut
  async nordEst() {
    etiquettes(TAG, CIRC, 'role:minerai', 'ligne:' + CU_NE[0]);
    const air = { ignore: ['FGCDInvalidFloor'] };
    const E = [];
    for (const [i, u] of [144, 152, 160, 168].entries()) E.push(await P.build('ne E' + (i + 1), REC.splitter, W(u, -24, 60), 0, air));
    for (let i = 1; i < E.length; i++) await P.link('ne E' + i + ' > E' + (i + 1), REC.belt, E[i - 1], 'Output1', E[i], 'Input1');
    const f212 = FOR()['192_0'], u212 = (f212.sortie.x - G.x) / 100;
    await TM().trajet('cuivre ne', f212.foreuse, 'S', [Object.assign({ col: true, sortie: 'S' }, W(u212, -140, 60)), W(136, -120, 60), W(136, -24, 60)], E[0], 'O');
    etiquettes(TAG, CIRC, 'role:minerai', 'ligne:' + CU_NE[1]);
    const f275 = FOR()['215'], R = A('cuivre ne 1');
    if (R && !st.links['cuivre ne N275 > fin']) await TM().trajet('cuivre ne N275', f275.foreuse, 'S', [Object.assign({ col: true, sortie: 'S' }, W((f275.sortie.x - G.x) / 100, -770, 60)), W(146, -120, 60)], R, 'E', { diag: true });
    etiquettes(TAG, CIRC, 'role:minerai', 'ligne:' + CU_NE[0]);
    for (const [i, [cle, z]] of [['de poudre4-bas', 5300], ['de poudre1-bas', 5500], ['de poudre4-haut', 8300], ['de poudre1-haut', 8500]].entries()) await departColonne(cle, E[i], 'S', z, 'S');
    etiquettes(TAG, CIRC, 'role:minerai');
    if (!DRY) for (const [p, l] of [['bas', 'poudre4-bas'], ['bas', 'poudre1-bas'], ['haut', 'poudre4-haut'], ['haut', 'poudre1-haut']]) posePile(p, l);
  },
  // cuivre nord-ouest : N248 (sortie au sud-est, (-228 ; -513)) -> colonne a 89 m -> diagonale -> relais (-128 ; -372)
  // tourne vers la colonne 23 de la pile du canyon -> etage 1 du canyon, colonnes 23 -> 30 (ligne cuivre-n196 ajoutee a
  // layouts/pile-n192-canyon.json) -> repartiteur W1 (-136 ; -30 ; 53 m) : sud -> poudre 0 bas ; est -> colonne jusqu'a
  // 83 m -> poudre 0 haut
  async nordOuest() {
    etiquettes(TAG, CIRC, 'role:minerai', 'ligne:' + CU_NO[0]);
    const lay = path.join(__dirname, 'layouts', 'pile-n192-canyon.json'), L = JSON.parse(fs.readFileSync(lay, 'utf8'));
    const c23 = L.colonnes[23], c30 = L.colonnes[30];
    const W1 = await P.build('no W1', REC.splitter, Object.assign(W(-136, -30, 0), { z: c30.base + 300 }), 90, { ignore: ['FGCDInvalidFloor'] });
    const f = FOR()['202'], R = W(-128, -372, 0);
    const d = { x: c23.x - R.x, y: c23.y - R.y }, n = Math.hypot(d.x, d.y);
    // montee en pente douce le long de la diagonale (13 -> 89 m sur 170 m, relais intermediaires) : une colonne d'ascenseurs
    // a 570 m du joueur est refusee au-dessus de 50 m (« rien sous le point ni sous le joueur », 02/12/2026), et le premier
    // ascenseur s'accrochait en biais a la sortie au sud-est de la foreuse (bras du haut vers l'arriere)
    const u0 = (f.sortie.x - G.x) / 100 + 4, v0 = (f.sortie.y - G.y) / 100 + 4;
    await TM().trajet('cuivre no', f.foreuse, { x: Math.SQRT1_2, y: Math.SQRT1_2 },
      [W(u0, v0, f.sortie.z / 100 + 0.5), Object.assign(R, { z: c23.base + 300 })], null, { x: -d.x / n, y: -d.y / n }, { diag: true });
    if (DRY) return;
    if (!st.actors['de cuivre-n196']) { st.actors['de cuivre-n196'] = short(A('cuivre no 1')) + '.Output1'; save(); }
    let ligne = L.lignes.find((l) => l.id === 'cuivre-n196');
    if (!ligne) { ligne = { id: 'cuivre-n196', etage: 1, entree: 23, sortie: 30, de: null, a: null, plan: CU_NO }; L.lignes.push(ligne); }
    Object.assign(ligne, { de: st.actors['de cuivre-n196'], a: short(W1) + '.Input1' });
    fs.writeFileSync(lay, JSON.stringify(L, null, 1) + '\n');
    const env = Object.assign({}, process.env, { FG_ETIQUETTES: [TAG, CIRC, 'role:minerai'].join(',') });
    let out;
    try { out = execFileSync(process.execPath, [path.join(__dirname, 'pile-convoyeurs.js'), 'layouts/pile-n192-canyon.json', 'convoyeurs', '--ligne', 'cuivre-n196'], { cwd: __dirname, encoding: 'utf8', maxBuffer: 64 << 20, env }); }
    catch (e) { out = String(e.stdout || '') + String(e.stderr || ''); if (!(e.status === 9 && !/ECHEC|ERREUR|Error/.test(out))) { console.log(out.split('\n').filter((l) => l.trim()).slice(-6).join('\n')); throw new Error('pile du canyon cuivre-n196'); } }
    console.log('canyon cuivre-n196'.padEnd(44), out.split('\n').filter((l) => /NON|ECHEC|REFUS|BLOQUANT/.test(l)).slice(0, 3).join(' / ') || 'ok');
    if (!st.actors['de poudre0-bas']) { st.actors['de poudre0-bas'] = short(W1) + '.Output1'; save(); }
    await departColonne('de poudre0-haut', W1, 'E', 8300, 'S');
    etiquettes(TAG, CIRC, 'role:minerai');
    for (const l of ['poudre0-bas', 'poudre0-haut']) posePile(l.endsWith('bas') ? 'bas' : 'haut', l);
  },
  // courant des foreuses (foreuses.js ne cable pas) : poteau Mk3 a 7 m de la foreuse (cote oppose a la sortie), chaine de
  // poteaux en l'air (60 m au plus, monte de 10 m en cas de refus) jusqu'au poteau libre du circuit principal le plus proche
  async courant() {
    etiquettes(TAG, CIRC, 'role:courant');
    const principal = (await call('power', PRE + 'Build_PowerPoleMk3_C_2146725382')).circuitId;
    const air = { ignore: ['FGCDInvalidFloor'] };
    const poser = async (cle, at) => {
      for (let t = 0; t < 4; t++) {
        const p = { x: Math.round(at.x), y: Math.round(at.y), z: Math.round(at.z + 1000 * t) };
        const r = await call('build', REC.pole, p, 0, Object.assign({ dryRun: true }, air));
        if (r.blocking && r.blocking.length) continue;
        return P.build(cle, REC.pole, p, 0, air);
      }
      throw new Error(cle + ' : poteau refuse');
    };
    for (const [g, f] of Object.entries(FOR())) {
      const cle = 'courant ' + g;
      if (st.wires[cle + ' reseau']) continue;
      const pose = await call('pose', f.foreuse), loc = pose.location, a = (pose.rotation.yaw * Math.PI) / 180;
      const p0 = await poser(cle + ' poteau 0', { x: loc.x - 700 * Math.cos(a), y: loc.y - 700 * Math.sin(a), z: loc.z + 200 });
      if (DRY) continue;
      await P.cables([[p0, f.foreuse]], () => cle + ' foreuse');
      const q = (await call('pose', p0)).location;
      let best = null;
      for (const R of [9000, 30000, 100000]) {
        const items = ((await call('scan', 'FGBuildablePowerPole', q, R, 120, {})).items || []).filter((it) => !it.path.endsWith(short(p0)))
          .map((it) => Object.assign({ d: Math.hypot(it.location.x - q.x, it.location.y - q.y, it.location.z - q.z) }, it)).sort((x, y) => x.d - y.d);
        for (const it of items) { const pw = await call('power', it.path); if (pw.circuitId === principal && pw.wires < pw.maxWires) { best = it; break; } }
        if (best) break;
      }
      if (!best) throw new Error(cle + ' : aucun poteau du circuit principal a moins de 1 km');
      const nb = Math.ceil(best.d / 6000) - 1;
      let prev = p0;
      for (let i = 1; i <= nb; i++) {
        const t = i / (nb + 1);
        const pi = await poser(cle + ' poteau ' + i, { x: q.x + (best.location.x - q.x) * t, y: q.y + (best.location.y - q.y) * t, z: q.z + (best.location.z - q.z) * t });
        await P.cables([[prev, pi]], () => cle + ' chaine ' + i);
        prev = pi;
      }
      await P.cables([[prev, best.path]], () => cle + ' reseau');
      st.wires[cle + ' reseau'] = true; save();
      console.log(cle.padEnd(44), Math.round(best.d / 100) + ' m,', nb, 'relais, circuit', (await call('power', f.foreuse)).circuitId);
    }
  },
  async verifie() {
    for (const [p, Pp] of Object.entries(PILES)) { ecrirePiles(); const o = pile(p, 'verifie'); console.log(o.split('\n').filter((l) => l.trim()).slice(-14).join('\n')); }
    for (const [g, f] of Object.entries(FOR())) { const m = await call('machine', f.foreuse); console.log(('foreuse ' + g).padEnd(16), Math.round(m.productivity * 100) + '%', 'courant', m.power && m.power.hasPower); }
  },
  // sortie des stators (104,4, sta:N196E257>N254E135) vers l'arrivee 0 de la pile des barres EM du bloc nord-est
  // (nuke-n192-barres-em, tete 2146833282, entree Input1 a l'est, 66 m) par les piles deja posees : collecteur des stators
  // (pile 1, sortie au sud, (-105 ; 187 ; 115 m)) -> colonne jusqu'a l'etage 2 du canyon (38 m) -> canyon etage 2, colonnes
  // 36 -> 0 -> tronc etage 12 (55 m), 7 -> 1 -> pile sud etage 2 (69 m), 7 -> 0 -> plaine etage 2 (79 m), 7 -> 2 -> relais
  // K2 (115 300 ; -265 623 ; 79 m) -> convoyeur en pente (13 m sur 34 m) dans la tete. Etages choisis pour que chaque
  // passage d'une pile a l'autre soit un convoyeur direct en pente douce (0,36 a 0,38), sans ascenseur loin du joueur.
  async sortieStators() {
    const STA = 'sta:N196E257>N254E135';
    etiquettes(TAG, CIRC, 'role:sortie', 'ligne:' + STA);
    const Tr = require('./tracer');
    const enZone = async (box, f) => { const src = DRY ? [] : await Tr.loadArea(box); if (!DRY) await new Promise((r) => setTimeout(r, 15000)); try { return await f(); } finally { if (src.length) await call('streamingSourceRemove', src); } };
    // la ligne est ecrite dans les quatre plans avant toute pose (« a: pile:<plan> » cherche la meme ligne dans l'autre plan)
    const ecrireLigne = (fichier, ligne) => {
      const f = path.join(__dirname, 'layouts', fichier), L = JSON.parse(fs.readFileSync(f, 'utf8'));
      const i = L.lignes.findIndex((l) => l.id === ligne.id);
      if (i < 0) L.lignes.push(ligne); else L.lignes[i] = Object.assign(L.lignes[i], ligne);
      fs.writeFileSync(f, JSON.stringify(L, null, 1) + '\n');
    };
    const LIG = {
      'pile-n192-canyon.json': { id: 'stators-n196', etage: 2, entree: 36, sortie: 0, a: 'pile:pile-n192-tronc.json', plan: [STA] },
      'pile-n192-tronc.json': { id: 'stators-n196', etage: 12, entree: 7, sortie: 1, de: 'pile:pile-n192-canyon.json', a: 'pile:pile-n192-sud.json', plan: [STA] },
      'pile-n192-sud.json': { id: 'stators-n196', etage: 2, entree: 7, sortie: 0, de: 'pile:pile-n192-tronc.json', a: 'pile:pile-n192-plaine.json', plan: [STA] },
      'pile-n192-plaine.json': { id: 'stators-n196', etage: 2, entree: 7, sortie: 2, de: 'pile:pile-n192-sud.json', plan: [STA] },
    };
    if (!DRY) for (const [f, l] of Object.entries(LIG)) ecrireLigne(f, l);
    const lignePile = (fichier, ligne) => {
      if (!DRY) ecrireLigne(fichier, ligne);
      if (DRY) { console.log(('pile ' + fichier + ' ' + ligne.id).padEnd(44), 'a poser'); return; }
      const env = Object.assign({}, process.env, { FG_ETIQUETTES: [TAG, CIRC, 'role:sortie'].join(',') });
      let out;
      try { out = execFileSync(process.execPath, [path.join(__dirname, 'pile-convoyeurs.js'), 'layouts/' + fichier, 'convoyeurs', '--ligne', ligne.id], { cwd: __dirname, encoding: 'utf8', maxBuffer: 64 << 20, env }); }
      catch (e) { out = String(e.stdout || '') + String(e.stderr || ''); if (!(e.status === 9 && !/ECHEC|ERREUR|Error/.test(out))) { console.log(out.split('\n').filter((l) => l.trim()).slice(-6).join('\n')); throw new Error('pile ' + fichier + ' ' + ligne.id); } }
      console.log(('pile ' + fichier + ' ' + ligne.id).padEnd(44), out.split('\n').filter((l) => /NON|ECHEC|REFUS|BLOQUANT/.test(l)).slice(0, 3).join(' / ') || 'ok');
    };
    // 1. collecteur des stators -> colonne jusqu'a l'etage 2 du canyon, au sud de sa colonne 36
    const coll = PRE + 'Build_ConveyorAttachmentMerger_C_2146261847';
    const C = JSON.parse(fs.readFileSync(path.join(__dirname, 'layouts', 'pile-n192-canyon.json'), 'utf8')).colonnes;
    const z36 = C[36].base + 300 + 200;
    if (!st.actors['de stators-n196']) {
      // relais (-137 ; 236) tourne a l'ouest : la colonne s'accroche devant lui, a 3 m (u -140)
      await TM().trajet('stators sortie', coll, 'S', [W(-105, 236, 115), W(-137, 236, 115), Object.assign({ col: true, sortie: 'N' }, W(-140, 236, z36 / 100))], null, 'N');
      const k = Object.keys(st.links).filter((x) => /^stators sortie \d+ ascenseur (\d+)\/\1$/.test(x))[0];
      if (k && !DRY) { st.actors['de stators-n196'] = await libre(st.links[k]); save(); console.log('de stators-n196'.padEnd(44), st.actors['de stators-n196']); }
    }
    const plan = [STA];
    // 2. canyon, etage 2, colonnes 36 -> 0
    await enZone({ x0: 150000, y0: -265000, x1: 248000, y1: -170000 }, async () => lignePile('pile-n192-canyon.json', { id: 'stators-n196', etage: 2, entree: 36, sortie: 0, de: st.actors['de stators-n196'] || null, a: 'pile:pile-n192-tronc.json', plan }));
    // 3. tronc etage 12, 7 -> 1 ; 4. sud etage 2, 7 -> 0 ; 5. plaine etage 2, 7 -> 2 -> K2
    await enZone({ x0: 108000, y0: -272000, x1: 160000, y1: -238000 }, async () => {
      lignePile('pile-n192-tronc.json', { id: 'stators-n196', etage: 12, entree: 7, sortie: 1, de: 'pile:pile-n192-canyon.json', a: 'pile:pile-n192-sud.json', plan });
      lignePile('pile-n192-sud.json', { id: 'stators-n196', etage: 2, entree: 7, sortie: 0, de: 'pile:pile-n192-tronc.json', a: 'pile:pile-n192-plaine.json', plan });
      const K2 = await P.build('stators K2', REC.merger, { x: 115300, y: -265623, z: 7900 }, 180, { ignore: ['FGCDInvalidFloor'] });
      lignePile('pile-n192-plaine.json', { id: 'stators-n196', etage: 2, entree: 7, sortie: 2, de: 'pile:pile-n192-sud.json', a: K2 && !DRY ? short(K2) + '.Input1' : null, plan });
      await P.link('stators K2 > barres EM', REC.belt, K2, 'Output1', PRE + 'Build_ConveyorAttachmentSplitter_C_2146833282', 'Input1');
    });
  },
  async piles() { ecrirePiles(); console.log('plans de pile ecrits :', Object.keys(PILES).map((p) => path.basename(layoutFile(p))).join(', ')); },
  async axe() {
    ecrirePiles();
    for (const p of Object.keys(PILES)) console.log(pile(p, 'axe').split('\n').filter((l) => l.trim()).slice(-14).join('\n'));
  },
  async colonnes() {
    ecrirePiles();
    for (const p of Object.keys(PILES)) { const o = pile(p, 'colonnes'); console.log(('colonnes ' + p).padEnd(28), o.split('\n').filter((l) => /NON|ECHEC|REFUS|poteaux/.test(l)).slice(-4).join(' / ') || 'ok'); }
  },
};

(async () => {
  const noms = (process.argv[2] || '').split(',').filter(Boolean);
  if (!noms.length || noms.some((n) => !PHASES[n])) { console.error('usage : node n196-minerai.js <' + Object.keys(PHASES).join('|') + '>[,...] [--dry]'); process.exit(2); }
  for (const n of noms) { console.log('=== ' + n + (DRY ? ' (essai)' : '')); await PHASES[n](); }
  if (DRY) await P.controle();
})().then(() => process.exit(0), (e) => { console.error('ECHEC', e.message); process.exit(1); });
