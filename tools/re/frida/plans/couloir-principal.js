// Couloir principal des modules nucleaires (plan-couloir-principal.html ; utilisateur, 30/10/2026 : « en rearrangeant
// tout t'as moyen de faire passer tout dans le couloir principal ? », « refais le plan avec tout en bas », « on rase tout
// et on recommence » = les arrivees seulement, routes des sources gardees jusqu'a l'entree du couloir (« A, go »)).
// Toutes les arrivees des trois modules passent par une pile de poteaux empilables (pile-convoyeurs.js) le long de
// x -944, etages de 2 m de 48 a 88 m ; dans chaque module, sorties directes vers les tetes des piles U1, et un
// embranchement dans la bande libre entre le plutonium et l'uranium (filactif B, beton, poutres, barres EM du plutonium,
// dissipateurs), avec une petite pile par direction. Lignes partagees (produits qui tiennent sur un convoyeur pour les
// trois modules) : un repartiteur par module dans la pile. Uranium : au ras de l'eau, hors du couloir.
// Ce fichier calcule le plan de pose (phase plans) : colonnes, lignes et etages de chaque pile (layouts/pile-couloir-*
// .json), repartiteurs, entrees des lignes, descentes de silice vers les melangeurs. Les phases de pose suivent.
// usage : node couloir-principal.js plans [--ecrire] ; demi-module 4 : plan4 [--ecrire] (voir « Demi-module 4 »)
// Etat : couloir-principal-state.json.
'use strict';
const fs = require('fs');
const path = require('path');
const { call, short, etiquettes } = require('./client');

const argv = process.argv.slice(2);
const phase = argv[0];
const ECRIRE = argv.includes('--ecrire');
const DIR = __dirname, LAY = path.join(DIR, 'layouts');
const FILE = path.join(DIR, 'couloir-principal-state.json');
const st = fs.existsSync(FILE) ? JSON.parse(fs.readFileSync(FILE, 'utf8')) : { actors: {}, links: {} };
const save = () => fs.writeFileSync(FILE, JSON.stringify(st, null, 1) + '\n');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function rpc(...a) { for (let i = 0; ; i++) { try { return await call(...a); } catch (e) { if (i >= 8 || /introuvable/.test(e.message)) throw e; await sleep(1500); } } }

// --- Geometrie --------------------------------------------------------------------------------------------------------
const XT = -94400;          // axe du tronc
const BASE = 4500;          // pied des colonnes : accroche de l'etage 1 a 48 m (accroche 3 m au-dessus du pied)
const Z0 = 4800, PAS = 200; // etage e (1..) : Z0 + PAS * (e - 1)
const etage = (zm) => Math.round((zm * 100 - Z0) / PAS) + 1;
const Y0 = -224000;         // premiere colonne du tronc (les entrees arrivent du sud, de l'ouest et de l'est)
// Champ de raffineries sous le couloir au sud du module 1 (trois rangees de y -2 245 a -2 393, toits a 47-53 m, sur
// toute la largeur du couloir ; essai a blanc et controle de l'axe du 30/10/2026) : les colonnes au-dessus ont leur pied a
// 55 m (etage 1 a 58 m, etages sur les metres pairs comme la grille des entrees) ; les lignes redescendent de 10 m a leur
// etage entre la derniere de ces colonnes et la suivante.
// La cheminee de chaque raffinerie de l'axe (x -945 a -943) monte a 62 m : au-dessus du champ, l'axe passe 3 m a l'est.
const Y_RAFF = -240000, BASE_RAFF = 5500, XT_RAFF = -94100;
const baseAt = (y) => (y > Y_RAFF ? BASE_RAFF : BASE);
const xAt = (y) => (y > Y_RAFF ? XT_RAFF : XT);
const zEtage = (y, e) => baseAt(y) + 300 + PAS * (e - 1); // accroche de l'etage e a la colonne en y
const YDIS = -287100;       // entree des dissipateurs, par l'est, entre les modules 2 et 3 (y de leur ligne actuelle)
const PORTEE = 4600;        // portee maximale entre deux colonnes (convoyeur de 56 m au plus, marge)
// lignes du tronc : etage (m), produit, module (0 = partagee), tete visee ; lignes des embranchements : etage dans la
// bande (zBande) et dans leur petite pile (zSous). Etages choisis au controle de l'axe du 30/10/2026 :
//  - 64 et 66 m vides : dans chaque module, la ligne des barres de combustible (radioactives, gardee) traverse le couloir
//    vers l'ouest a 65 m (y -2 487, -2 725, -2 955) ;
//  - une courbe de 28 m (sortie laterale vers U1b, tronc -> bande) rattrape 10 m au plus, une de 39 m (sorties U1c)
//    14 m (pente 0,55 au point le plus raide, 1,5 fois la moyenne) : chaque ligne au plus pres de sa tete, les lignes
//    des embranchements descendent par paliers (tronc, bande, petite pile, tete) ;
//  - petites piles au-dessus des lignes gardees des embranchements : u2c a 66 m (barres EM de U1b vers U2b a 58 m, en
//    travers de x -857), puc a 70 m (collecteur des cellules de plutonium a 65 m) ; poutres a 60 m sur pub, a l'est de la
//    ligne du broyeur des barres de plutonium (65 m) ; em-pu et dissipateurs a 4 m l'un de l'autre (a 2 m, leurs courbes
//    passent a 1,7 m).
const LIGNES = [
  { id: 'em-u', z: 48, prod: 'barres EM (uranium)', m: 0, pile: 'U1b', arr: 0 },
  { id: 'rotors', z: 50, prod: 'rotors', m: 0, pile: 'U1b', arr: 2 },
  { id: 'filactif-a-1', z: 52, prod: 'filactif A', m: 1, pile: 'U1c', arr: 0 },
  { id: 'filactif-a-2', z: 54, prod: 'filactif A', m: 2, pile: 'U1c', arr: 0 },
  { id: 'filactif-a-3', z: 56, prod: 'filactif A', m: 3, pile: 'U1c', arr: 0 },
  { id: 'soufre-1', z: 58, prod: 'soufre', m: 1, pile: 'U1c', arr: 2 },
  { id: 'soufre-2', z: 60, prod: 'soufre', m: 2, pile: 'U1c', arr: 2 },
  { id: 'soufre-3', z: 62, prod: 'soufre', m: 3, pile: 'U1c', arr: 2 },
  { id: 'poutres', z: 68, prod: 'poutres', m: 0, pile: 'PuB', arr: 0, bande: 'pub', zBande: 68, zSous: 60 },
  { id: 'silice-1', z: 70, prod: 'silice', m: 1, pile: 'U1c', arr: 1, melangeurs: true },
  { id: 'silice-2', z: 72, prod: 'silice', m: 2, pile: 'U1c', arr: 1, melangeurs: true },
  { id: 'silice-3', z: 74, prod: 'silice', m: 3, pile: 'U1c', arr: 1, melangeurs: true },
  { id: 'oscillateurs', z: 76, prod: 'oscillateurs', m: 0, pile: 'U1b', arr: 1 },
  { id: 'filactif-b-1', z: 78, prod: 'filactif B', m: 1, pile: 'U2c', arr: 0, bande: 'u2c', zBande: 72, zSous: 66 },
  { id: 'filactif-b-2', z: 80, prod: 'filactif B', m: 2, pile: 'U2c', arr: 0, bande: 'u2c', zBande: 74, zSous: 66 },
  { id: 'filactif-b-3', z: 82, prod: 'filactif B', m: 3, pile: 'U2c', arr: 0, bande: 'u2c', zBande: 76, zSous: 66 },
  { id: 'beton-1', z: 84, prod: 'beton', m: 1, pile: 'PuC', arr: 0, bande: 'puc', zBande: 80, zSous: 70 },
  { id: 'beton-2', z: 86, prod: 'beton', m: 2, pile: 'PuC', arr: 0, bande: 'puc', zBande: 80, zSous: 70 },
  { id: 'beton-3', z: 88, prod: 'beton', m: 3, pile: 'PuC', arr: 0, bande: 'puc', zBande: 80, zSous: 70 },
  { id: 'em-pu', z: 90, prod: 'barres EM (plutonium)', m: 0, pile: 'PuB', arr: 1, bande: 'pub', zBande: 82, zSous: 76 },
  { id: 'dissipateurs', z: 92, prod: 'dissipateurs', m: 0, pile: 'PuB', arr: 2, bande: 'pub', zBande: 84, zSous: 80 },
];
// bande de chaque module (y = yGap) : premiere colonne 30 m a l'est du tronc (sorties laterales de 28 m), derniere a
// x -780, a la verticale de la petite pile pub (passage droit vers le sud, a l'est des tetes PuB et du broyeur)
const XS_BANDE = [XT + 3000, -87700, -86000, -83000, -80500, -78000];
const SORTIE_BANDE = { u2c: 1, puc: 2, pub: 5 }; // colonne de la bande d'ou part chaque petite pile
const ROWS = ['U1c', 'U1b', 'U2c', 'PuB', 'PuC'];
// Entrees (option A : les routes depuis les sources sont gardees jusqu'au relais de coupe ; tout ce qui est en aval est
// demonte). col : colonne du tronc ou la ligne entre (0 : par le sud ; 1 a 4 : par l'est, ~20 m au sud de la colonne).
// Lignes du couloir coupees juste apres leur coin vers le nord ; lignes empilees sur x -840 coupees dans l'ordre, de la
// plus basse (la plus au sud) a la plus haute, pour qu'un ascenseur ne traverse jamais une ligne gardee ; filactif coupe
// au relais du pied de sa pile. Soufre des modules 1 et 2 : une seule ligne (q2 et foreuse), son relais de coupe devient
// un repartiteur (avant -> module 2, ouest -> module 1).
const COUPES = {
  'silice-1': { f: 'module1', k: 'silice cellules 4.1', col: 0 },
  'soufre-2': { f: 'module1', k: 'soufre 5.1', col: 0, rep: 'N' },
  'soufre-1': { f: 'module1', k: 'soufre 5.1', col: 0, rep: 'O' },
  'soufre-3': { f: 'module3', k: 'soufre3 6.1', col: 0 },
  'em-u': { f: 'module1', k: 'barres EM 4.1', col: 0 },
  'oscillateurs': { f: 'module1', k: 'oscillateurs 3.1', col: 0 },
  'rotors': { f: 'module1', k: 'rotors 6.1', col: 0 },
  'em-pu': { f: 'module1', k: 'barres EM Pu 1.1', col: 0 },
  'poutres': { f: 'module1', k: 'poutres 3', col: 0 },
  'filactif-a-3': { f: 'module3', k: 'filactif3 A 0', col: 1 },
  'filactif-b-3': { f: 'module3', k: 'filactif3 B 0', col: 1 },
  // A2 : au sud du relais 0 (65 m), le collecteur de la pile A2 (67 m) ferme la sortie ; coupe au relais 1, en haut de
  // l'ascenseur (106 m)
  'filactif-a-2': { f: 'module2', k: 'filactif2 A 1', col: 2 },
  'filactif-b-2': { f: 'module2', k: 'filactif2 B 0', col: 2 },
  'filactif-a-1': { f: 'module1', k: 'filactif A 0', col: 3 },
  'filactif-b-1': { f: 'module1', k: 'filactif B 0', col: 3 },
  'silice-3': { f: 'module3', k: 'silice3bis 4.14', col: 3 },
  'silice-2': { f: 'module2', k: 'silice2 4.15', col: 4 },
  'beton-1': { f: 'module1', k: 'beton 6.16', col: 4 },
  'beton-2': { f: 'module1', k: 'beton equi B 9.14', col: 4 },
  'beton-3': { f: 'module1', k: 'beton equi L3 2.15', col: 4 },
  // dissipateurs : la ligne actuelle arrive par l'est le long de y -2 871 a 100 m (relais tous les 45 m) ; coupee au
  // dernier relais avant l'ancien coin (2.8, ~x -722), dont la sortie ouest donne directement sur la pile couloir-dissip
  // (colonne 0 a x -760, 92 m) : pas de chemin a tracer
  'dissipateurs': { f: 'module1', k: 'dissipateurs 2.8', direct: true },
};

// tetes des piles d'un module (pile.js) et debut de l'epine de silice des melangeurs, lus en jeu
async function lireModule(n) {
  const t = {};
  for (const g of ROWS) {
    const ps = JSON.parse(fs.readFileSync(path.join(DIR, 'module' + n + '-' + g + '-pile-state.json'), 'utf8'));
    for (let k = 0; k < 3; k++) {
      const a = ps.parts['arrivee ' + k + ' pile 0'];
      if (!a) continue;
      // entree de l'arrivee : cote ouest pour les tetes U, est pour celles du plutonium (releve du 30/10/2026)
      const sx = /^Pu/.test(g) ? 1 : -1;
      const c = (await rpc('connections', a)).filter((x) => /Input/.test(x.name)).sort((p, q) => sx * (q.normal.x - p.normal.x))[0];
      t[g + k] = { a, port: c.name, x: Math.round(c.location.x), y: Math.round(c.location.y), z: Math.round(c.location.z), nx: Math.round(c.normal.x) };
    }
  }
  const ms = JSON.parse(fs.readFileSync(path.join(DIR, 'module' + n + '-state.json'), 'utf8'));
  const rs = (await rpc('pose', ms.actors['silice rangee 0']));
  const l = (rs[0] || rs).location;
  t.epine = { a: ms.actors['silice rangee 0'], x: Math.round(l.x), y: Math.round(l.y), z: Math.round(l.z) };
  // rangees : y des tetes ; bande libre entre plutonium et uranium au milieu des tetes PuB et U1b
  t.yUc = t.U1c0.y; t.yUb = t.U1b0.y; t.yGap = Math.round((t.PuB0.y + t.U1b0.y) / 2);
  t.ySil = Math.max(t.epine.y + 1600, t.yGap + 3500); // au sud de l'epine, et assez loin de la bande
  return t;
}

// colonnes du tronc : y imposes (de part et d'autre des repartiteurs, colonnes de sortie), completes tous les PORTEE
function colonnesTronc(M) {
  const ys = new Set([Y0, YDIS + 1500, YDIS - 1500]);
  for (const t of M) {
    ys.add(t.ySil + 1500); ys.add(t.ySil - 1500);       // repartiteur de la silice des melangeurs entre les deux
    ys.add(t.yGap + 2000);                                // sorties vers l'embranchement (courbes)
    // repartiteurs de la bande entre yGap + 2000 et yGap - 1900 (a yGap - 1500, la queue d'un accelerateur de particules
    // des modules 2 et 3 monte a 45,5 m sous le pied de la colonne : controle de l'axe du 30/10/2026)
    ys.add(t.yGap - 1900);
    ys.add(t.yUb + 1500); ys.add(t.yUc + 2500);           // repartiteurs U1b entre les deux ; sorties U1c depuis yUc + 2500
  }
  const fin = M[M.length - 1].yUc + 2500;
  const l = [...ys].filter((y) => y >= fin).sort((a, b) => b - a);
  const out = [l[0]];
  for (let i = 1; i < l.length; i++) {
    const a = out[out.length - 1], b = l[i];
    if (a - b < 800) continue; // colonnes trop proches : la premiere suffit
    const n = Math.ceil((a - b) / PORTEE);
    for (let k = 1; k < n; k++) out.push(Math.round(a - ((a - b) * k) / n));
    out.push(b);
  }
  return out;
}
const idxCol = (cols, y) => { const i = cols.indexOf(y); if (i < 0) throw new Error('colonne absente en y ' + y); return i; };
// derniere colonne au sud de y (sens de marche vers le nord : y decroissants)
const avant = (cols, y) => { let j = -1; cols.forEach((c, i) => { if (c > y) j = i; }); return j; };

// Dissipateurs : entree par l'est a YDIS (pile d'entree couloir-dissip, vers l'ouest), repartiteur d'entree dans le tronc
// tourne a l'ouest (entree a l'est, sorties nord et sud) ; vers le sud a contre-sens jusqu'aux modules 2 puis 1, vers le
// nord jusqu'au module 3 ; un repartiteur par module a la bande, sortie laterale vers la bande.
function dissipateurs(L, e, M, cols, tronc, bandes, pieces) {
  const jN = idxCol(cols, YDIS - 1500), jS = idxCol(cols, YDIS + 1500);
  pieces.push({ key: 'rep dissipateurs entree', type: 'repartiteur', x: XT, y: YDIS, z: L.z * 100, cap: 180, ligne: L.id, sorties: 'nord et sud' });
  // 8 m au nord de yGap : a yGap, il chevauchait celui des barres EM du plutonium, 2 m plus bas a la meme verticale
  // (degagement souple refuse a la pose du 30/10/2026)
  const rep = (n, cap) => { const key = 'rep dissipateurs m' + n; pieces.push({ key, type: 'repartiteur', x: XT, y: M[n - 1].yGap - 800, z: L.z * 100, cap, ligne: L.id, module: n, cote: 'est', vers: 'bande-m' + n }); return key; };
  const bande = (n, key) => {
    const head = M[n - 1][L.pile + L.arr];
    bandes['bande-m' + n].lignes.push({ id: L.id, etage: etage(L.zBande), de: 'couloir:' + key + '.cote', entree: 0, sortie: SORTIE_BANDE.pub, a: 'pile:pile-couloir-pub-m' + n + '.json' });
    bandes['pub-m' + n].lignes.push({ id: L.id, etage: etage(L.zSous), de: 'pile:pile-couloir-bande-m' + n + '.json', entree: 0, sortie: 0, a: head.a + '.' + head.port });
  };
  // nord : module 3
  const k3 = rep(3, -90);
  tronc.lignes.push({ id: 'dissipateurs>3', etage: e, de: 'couloir:rep dissipateurs entree.nord', entree: jN, sortie: avant(cols, M[2].yGap), a: 'couloir:' + k3 + '.entree' });
  bande(3, k3);
  // sud, a contre-sens : module 2 puis module 1 (colonnes parcourues dans l'ordre decroissant)
  const k2 = rep(2, 90), k1 = rep(1, 90);
  const nord = (y) => { let j = -1; cols.forEach((c, i) => { if (c < y && j < 0) j = i; }); return j; }; // premiere colonne au nord de y
  tronc.lignes.push({ id: 'dissipateurs>2', etage: e, de: 'couloir:rep dissipateurs entree.sud', entree: jS, sortie: nord(M[1].yGap), a: 'couloir:' + k2 + '.entree' });
  bande(2, k2);
  tronc.lignes.push({ id: 'dissipateurs>1', etage: e, de: 'couloir:' + k2 + '.avant', entree: nord(M[1].yGap) - 1, sortie: nord(M[0].yGap), a: 'couloir:' + k1 + '.entree' });
  bande(1, k1);
  // pile d'entree, de la ligne actuelle (a l'est) jusqu'au repartiteur d'entree
  bandes.dissip = { nom: 'couloir-dissip', colonnes: [-76000, -80500, -85000, -89500, -92400].map((x) => ({ x, y: YDIS, base: BASE })), lignes: [
    { id: L.id, etage: e, de: 'couloir:entree dissipateurs', entree: 0, sortie: 4, a: 'couloir:rep dissipateurs entree.entree' }] };
}

async function plans() {
  const M = [];
  for (const n of [1, 2, 3]) M.push(await lireModule(n));
  const cols = colonnesTronc(M);
  const C = cols.map((y) => ({ x: xAt(y), y, base: baseAt(y) }));
  const tronc = { nom: 'couloir-tronc', colonnes: C, lignes: [] };
  const pieces = []; // repartiteurs et departs a poser hors des piles
  const bandes = {};
  const lay = (nom) => 'layouts/pile-couloir-' + nom + '.json';
  for (const [i, t] of M.entries()) {
    const n = i + 1;
    // piles de l'embranchement du module : bande (vers l'est), u2c (vers le nord), puc et pub (une colonne, vers le sud)
    bandes['bande-m' + n] = { nom: 'couloir-bande-m' + n, colonnes: XS_BANDE.map((x) => ({ x, y: t.yGap, base: BASE })), lignes: [] };
    bandes['u2c-m' + n] = { nom: 'couloir-u2c-m' + n, colonnes: [{ x: -85700, y: t.yGap - 2500, base: BASE }, { x: -85700, y: t.yUc + 2200, base: BASE }], lignes: [] };
    // petites piles d'une colonne : lignes vers le sud (tetes du plutonium au sud de leurs piles) ; puc a l'ouest de la
    // ligne des cellules de plutonium CA > CB (x -848, 65 m), que sa courbe vers la tete PuC croisait a mi-pente
    bandes['puc-m' + n] = { nom: 'couloir-puc-m' + n, colonnes: [{ x: -85000, y: t.yGap + 2500, base: BASE, dir: { x: 0, y: 1 } }], lignes: [] };
    bandes['pub-m' + n] = { nom: 'couloir-pub-m' + n, colonnes: [{ x: -78000, y: t.yGap + 2500, base: BASE, dir: { x: 0, y: 1 } }], lignes: [] };
  }
  for (const L of LIGNES) {
    const e = etage(L.z);
    if (L.id === 'dissipateurs') { dissipateurs(L, e, M, cols, tronc, bandes, pieces); continue; }
    const mods = L.m ? [L.m] : [1, 2, 3];
    let de = 'couloir:entree ' + L.id, entree = COUPES[L.id] ? COUPES[L.id].col : 0;
    for (const n of mods) {
      const t = M[n - 1];
      const head = t[L.pile + L.arr];
      // repartiteur de la ligne dans ce module (lignes partagees ; silice : vers les melangeurs)
      let ySplit = null;
      if (L.m === 0 && L.bande) ySplit = t.yGap;
      else if (L.m === 0) ySplit = L.id === 'rotors' ? t.yUb - 700 : t.yUb;
      if (L.melangeurs) ySplit = t.ySil;
      if (ySplit !== null) {
        const key = 'rep ' + L.id + ' m' + n;
        pieces.push({ key, type: 'repartiteur', x: XT, y: ySplit, z: L.z * 100, cap: -90, ligne: L.id, module: n,
          cote: L.melangeurs ? 'ouest' : 'est', vers: L.melangeurs ? 'epine m' + n : L.bande ? 'bande-m' + n : L.pile + L.arr + ' m' + n });
        const jIn = avant(cols, ySplit);
        tronc.lignes.push({ id: L.id + (L.m === 0 || L.melangeurs ? '>' + n : ''), etage: e, de, entree, sortie: jIn, a: 'couloir:' + key + '.entree' });
        de = 'couloir:' + key + '.avant'; entree = jIn + 1;
        if (L.m === 0) {
          // sortie laterale du repartiteur : vers la tete (U1b) ou vers la bande du module
          if (L.bande) {
            const b = bandes['bande-m' + n];
            b.lignes.push({ id: L.id, etage: etage(L.zBande), de: 'couloir:' + key + '.cote', entree: 0, sortie: SORTIE_BANDE[L.bande], a: 'pile:' + lay(L.bande + '-m' + n).replace('layouts/', '') });
            const s = bandes[L.bande + '-m' + n];
            s.lignes.push({ id: L.id, etage: etage(L.zSous), de: 'pile:' + ('pile-couloir-bande-m' + n + '.json'), entree: 0, sortie: s.colonnes.length - 1, a: head.a + '.' + head.port });
          } else pieces[pieces.length - 1].tete = head.a + '.' + head.port;
          continue;
        }
      }
      // fin de ligne d'un module : tete U1c, ou embranchement
      if (L.bande) {
        const jOut = idxCol(cols, t.yGap + 2000);
        tronc.lignes.push({ id: L.id, etage: e, de, entree, sortie: jOut, a: 'pile:pile-couloir-bande-m' + n + '.json' });
        const b = bandes['bande-m' + n];
        b.lignes.push({ id: L.id, etage: etage(L.zBande), de: 'pile:pile-couloir-tronc.json', entree: 0, sortie: SORTIE_BANDE[L.bande], a: 'pile:pile-couloir-' + L.bande + '-m' + n + '.json' });
        const s = bandes[L.bande + '-m' + n];
        s.lignes.push({ id: L.id, etage: etage(L.zSous), de: 'pile:pile-couloir-bande-m' + n + '.json', entree: 0, sortie: s.colonnes.length - 1, a: head.a + '.' + head.port });
      } else {
        const jOut = idxCol(cols, t.yUc + 2500);
        tronc.lignes.push({ id: L.id, etage: e, de, entree, sortie: jOut, a: head.a + '.' + head.port });
      }
    }
  }
  // resume
  console.log('tronc :', C.length, 'colonnes de y', cols[0], 'a', cols[cols.length - 1], '| portee max', Math.max(...cols.slice(1).map((y, i) => cols[i] - y)) / 100, 'm');
  for (const [i, t] of M.entries()) console.log('module', i + 1, ': silice', t.ySil, '| bande', t.yGap, '| U1b', t.yUb, '| U1c', t.yUc, '| epine', t.epine.y);
  console.log('lignes du tronc :', tronc.lignes.length, '| repartiteurs :', pieces.length);
  for (const l of tronc.lignes) console.log('  ', l.id.padEnd(16), 'etage', String(l.etage).padStart(2), '(' + (Z0 + PAS * (l.etage - 1)) / 100 + ' m)', 'c' + l.entree, '> c' + l.sortie, '->', l.a.replace(/^.*PersistentLevel\./, ''));
  for (const [k, b] of Object.entries(bandes)) console.log('  pile', k.padEnd(9), b.colonnes.length, 'colonne(s),', b.lignes.length, 'ligne(s) :', b.lignes.map((l) => l.id + '@' + (Z0 + PAS * (l.etage - 1)) / 100).join(' '));
  // petites piles (embranchements, entree des dissipateurs) : chaque colonne commence a l'etage de sa ligne la plus
  // basse, pied pose en l'air (utilisateur, 31/10/2026 : « t'y as ete un peu fort avec les poteaux de convoyeur pour les
  // bretelles de distribution » : 23 poteaux par colonne pour une ligne a 92 m) ; socle negatif : memes etages, memes
  // hauteurs d'accroche
  for (const b of Object.values(bandes)) {
    b.colonnes.forEach((c, j) => {
      const at = b.lignes.filter((l) => Math.min(l.entree, l.sortie) <= j && j <= Math.max(l.entree, l.sortie));
      if (!at.length) return;
      const k = Math.min(...at.map((l) => l.etage)) - 1;
      if (k > 0) { c.base = c.base + PAS * k; c.socle = -k; }
    });
  }
  if (ECRIRE) {
    fs.writeFileSync(path.join(LAY, 'pile-couloir-tronc.json'), JSON.stringify(tronc, null, 1) + '\n');
    for (const b of Object.values(bandes)) fs.writeFileSync(path.join(LAY, 'pile-' + b.nom + '.json'), JSON.stringify(b, null, 1) + '\n');
    st.plan = { cols, modules: M, pieces };
    save();
    console.log('plans ecrits dans layouts/ (pile-couloir-*.json), repartiteurs dans couloir-principal-state.json');
  }
}

// --- Entrees : calcul des raccords des coupes au tronc (routeur-air.js) -------------------------------------------------
const PREFIX = '/Game/FactoryGame/Map/GameLevel01/Persistent_Level.Persistent_Level:PersistentLevel.';
const etat = (f) => JSON.parse(fs.readFileSync(path.join(DIR, f + '-state.json'), 'utf8'));
const BOITE = { x0: -100000, x1: -76000, y0: -244400, y1: -209000, z0: 4600, z1: 13200 };
// pieces en amont d'un relais de coupe (gardees), parmi celles de l'inventaire
async function amont(cut, inv) {
  const seen = new Set([cut]), q = [cut];
  while (q.length) {
    const a = q.shift();
    for (const c of (await rpc('connections', a)).filter((x) => x.connected && x.direction === 'input')) {
      const d = await rpc('dump', a + '.' + c.name, 1, 1, ['mConnectedComponent']);
      const comp = String(d.mConnectedComponent || ''), owner = comp.slice(0, comp.lastIndexOf('.'));
      if (owner && inv.has(owner) && !seen.has(owner)) { seen.add(owner); q.push(owner); }
    }
  }
  return seen;
}
async function entrees() {
  const R = require('./routeur-air');
  if (!st.plan || !st.plan.cols) throw new Error('plans --ecrire d\'abord');
  if (!st.inventaire) {
    const f = argv[argv.indexOf('--inventaire') + 1];
    if (!argv.includes('--inventaire') || !fs.existsSync(f)) throw new Error('inventaire absent : --inventaire <inventaire-arrivees.json>');
    st.inventaire = JSON.parse(fs.readFileSync(f, 'utf8')).raser; save();
  }
  const inv = new Set(Object.keys(st.inventaire));
  // relais de coupe et pieces gardees en amont
  const kept = new Set(), cuts = {};
  for (const [id, c] of Object.entries(COUPES)) {
    const a = etat(c.f).actors[c.k];
    if (!a) throw new Error(id + ' : relais de coupe ' + c.f + ' : ' + c.k + ' introuvable');
    cuts[id] = a;
    if (!kept.has(a)) for (const p of await amont(a, inv)) kept.add(p);
  }
  // ignores : inventaire hors pieces gardees, et descentes de silice vers les melangeurs (aval des repartiteurs SS)
  const raser = new Set();
  for (const p of inv) if (!kept.has(p)) raser.add(p);
  for (const n of [1, 2, 3]) { const s = etat('module' + n); for (const t of ['actors', 'links']) for (const [k, v] of Object.entries(s[t])) if (/^silice melangeurs (\d|>)/.test(k)) raser.add(String(v)); }
  const ignore = new Set([...raser].map((p) => p.split('.').pop()));
  console.log('coupes :', Object.keys(cuts).length, '| pieces gardees en amont :', kept.size, '| ignorees (a demonter) :', ignore.size);
  // pour les controles des piles (pile-convoyeurs.js axe --ignorer couloir-principal-state.json) et le demontage
  st.gardees = [...kept]; st.ignorer = [...ignore]; st.raser = [...raser]; save();
  if (argv.includes('--ignores')) return;
  const M = await R.monde(BOITE, ignore);
  // Arrivees : le dernier relais de chaque ligne (fusionneur a l'altitude de son etage) ; la pile pose ensuite le
  // convoyeur de ce relais a sa colonne d'entree. Colonne 0 : relais 16 a 28 m au sud de la colonne, a 12 m au plus de
  // l'axe, sortie au nord ; colonnes 1 a 4 (par l'est) : relais 20 a 28 m a l'est du tronc, 12 a 28 m au sud de la
  // colonne, sortie a l'ouest (quart de cercle jusqu'a la colonne). Zones reservees : le tronc et la bande a son est,
  // et l'approche de la colonne 0 (convoyeurs des relais d'arrivee a la colonne).
  const zHaut = zEtage(Y0, etage(92)) + 400;
  R.reserverBoite(M, { x0: XT - 800, x1: XT_RAFF + 800, y0: BOITE.y0, y1: Y0 + 400, z0: 4600, z1: zHaut });
  R.reserverBoite(M, { x0: XT_RAFF + 800, x1: XT_RAFF + 1600, y0: BOITE.y0, y1: Y0 + 400, z0: 4600, z1: zHaut });
  R.reserverBoite(M, { x0: xAt(Y0) - 1400, x1: xAt(Y0) + 1400, y0: Y0 - 400, y1: Y0 + 1200, z0: 4600, z1: zHaut });
  const cols = st.plan.cols, res = st.entrees = {};
  // filactif B avant A (meme pied de piles, A plus a l'est), soufre du module 1 avant celui du module 2 (meme relais)
  const rang = (id) => (/filactif-b|soufre-1/.test(id) ? 0 : 1);
  const ordre = Object.keys(COUPES).filter((id) => !COUPES[id].direct).sort((a, b) => COUPES[b].col - COUPES[a].col || rang(a) - rang(b)); // par l'est d'abord
  // les 8 premiers metres de chaque ligne (sortie du relais de coupe) proteges d'avance : aucune autre ligne n'y passe
  const bouts = {}, protege = (id) => { const { dep } = bouts[id], s = R.cell(M, dep), [dx, dy] = R.DIRS[dep.cap]; return [1, 2].map((t) => R.cle(s.i + dx * t, s.j + dy * t, s.k)); };
  for (const id of ordre) {
    const c = COUPES[id], L = LIGNES.find((x) => x.id === id), cut = cuts[id];
    const p = (await rpc('pose', cut)), loc = (p[0] || p).location;
    let d;
    if (c.rep) d = c.rep === 'N' ? R.dirOf(0, -1) : R.dirOf(-1, 0);
    else { const o = (await rpc('connections', cut)).find((x) => x.direction === 'output'); d = R.dirOf(o.normal.x, o.normal.y); }
    const col = { x: xAt(cols[c.col]), y: cols[c.col], d: { x: 0, y: -1 } }; // le tronc part vers le nord
    const z = zEtage(cols[c.col], etage(L.z)); // altitude de l'etage a la colonne d'entree
    const but = c.col === 0
      ? { x0: col.x - 1200, x1: col.x + 1200, y0: Y0 + 1600, y1: Y0 + 2800, z, sortie: 3, col }
      : { x0: col.x + 2000, x1: col.x + 2800, y0: cols[c.col] + 1200, y1: cols[c.col] + 2800, z, sortie: 2, col };
    bouts[id] = { dep: { x: loc.x, y: loc.y, z: loc.z, cap: d }, but };
    for (const k of protege(id)) M.reserve.add(k);
  }
  let ko = 0;
  for (const id of ordre) {
    const c = COUPES[id], { dep, but } = bouts[id], cut = cuts[id];
    for (const k of protege(id)) M.reserve.delete(k);
    try {
      const r = R.route(M, dep, but);
      const pts = R.relais(M, r.path);
      R.reserver(M, r.path, pts, but);
      res[id] = { cut, rep: c.rep || null, sortie: R.NOMS[dep.cap], col: c.col, points: pts.map(({ x, y, z, lift }) => ({ x, y, z, lift })) };
      let len = 0, court = Infinity, long = 0, prev = dep;
      for (const q of pts) {
        const dl = Math.hypot(q.x - prev.x, q.y - prev.y);
        len += dl + Math.abs(q.z - prev.z);
        if (!q.lift) { court = Math.min(court, dl); long = Math.max(long, dl); }
        prev = q;
      }
      const colXY = { x: xAt(cols[c.col]), y: cols[c.col] }, fin = pts[pts.length - 1];
      console.log(id.padEnd(14), 'c' + c.col, '| sortie', R.NOMS[dep.cap], '| ' + pts.length + ' relais,', pts.filter((q) => q.lift).length, 'ascenseur(s),', Math.round(len / 100), 'm, troncons de',
        Math.round(court / 100), 'a', Math.round(long / 100), 'm | arrivee', [fin.x, fin.y, fin.z].map((v) => Math.round(v / 100)).join(','), 'a', Math.round(Math.hypot(fin.x - colXY.x, fin.y - colXY.y) / 100), 'm de la colonne |', r.explores, 'cases');
    } catch (e) { ko++; console.log(id.padEnd(14), 'ECHEC :', e.message); }
  }
  save();
  console.log(ko ? ko + ' entree(s) sans chemin' : 'toutes les entrees tracees');
}

// --- Descentes de silice vers les melangeurs (routeur-air.js) -----------------------------------------------------------
// Dans chaque module, le repartiteur de silice du tronc (sortie ouest) alimente l'epine des melangeurs a -12 m : son
// premier repartiteur, silice rangee 0 (x -946), pris par son entree sud, comme l'ancienne descente (siliceMelangeurs()
// de module-nuke1.js, demontee). Trace a plat et par ascenseurs verticaux, a l'ouest du tronc (reserve de x -944 a -936
// au-dessus de 44 m) ; l'uranium (x -939, -5 et -1 m) et le collecteur des dechets sont des obstacles.
async function descentes() {
  const R = require('./routeur-air');
  if (!st.ignorer) throw new Error('entrees --ignores d\'abord (pieces a demonter)');
  const ignore = new Set(st.ignorer), res = st.descentes = {};
  for (const n of [1, 2, 3]) {
    const t = st.plan.modules[n - 1], p = st.plan.pieces.find((q) => q.key === 'rep silice-' + n + ' m' + n), e = t.epine;
    // grille calee sur le tronc en x, sur l'entree de l'epine en y et z (relais d'arrivee 8 a 28 m au sud, a 2 m au plus de son axe)
    const box = { x0: XT - 4000, x1: XT + 800, y0: e.y - 1200, y1: p.y + 1200, z0: e.z - 200, z1: p.z + 400 };
    const M = await R.monde(box, ignore);
    R.reserverBoite(M, { x0: XT, x1: XT + 800, y0: box.y0, y1: box.y1, z0: 4400, z1: box.z1 });
    const dep = { x: p.x, y: p.y, z: p.z, cap: 2 };
    const but = { x0: e.x - 200, x1: e.x + 200, y0: e.y + 800, y1: e.y + 2800, z: e.z, sortie: 3, col: { x: e.x, y: e.y, d: { x: 0, y: -1 } } };
    try {
      const r = R.route(M, dep, but);
      const pts = R.relais(M, r.path);
      res[n] = { de: p.key, a: e.a, points: pts.map(({ x, y, z, lift }) => ({ x, y, z, lift })) };
      let len = 0, prev = dep;
      for (const q of pts) { len += Math.hypot(q.x - prev.x, q.y - prev.y) + Math.abs(q.z - prev.z); prev = q; }
      console.log('silice m' + n, '|', pts.length, 'relais,', pts.filter((q) => q.lift).length, 'ascenseur(s),', Math.round(len / 100), 'm |',
        pts.map((q) => (q.lift ? '^' : '') + [q.x, q.y, q.z].map((v) => Math.round(v / 100)).join(',')).join(' > '));
    } catch (err) { console.log('silice m' + n, 'ECHEC :', err.message); }
  }
  save();
}

// --- Pose -------------------------------------------------------------------------------------------------------------
// Memes pieces et memes regles que module-nuke1.js : relais en l'air (fusionneurs), convoyeurs et ascenseurs Mk6,
// ascenseurs verticaux entre relais empiles, degagement souple accepte seul apres un essai a blanc.
// node couloir-principal.js pose <etape> [--dry] ; etapes, dans l'ordre : demonte, colonnes, pieces, entrees, descentes,
// convoyeurs, tetes, verifie. Chaque etape reprend ou elle s'est arretee (etat : actors, links, refs, demontes).
const DRY = argv.includes('--dry');
const AIR = { ignore: ['FGCDInvalidFloor'] }, SOFT = 'FGCDEncroachingSoftClearance';
const MRG = 'Recipe_ConveyorAttachmentMerger_C', SPL = 'Recipe_ConveyorAttachmentSplitter_C';
const BELT = 'Recipe_ConveyorBeltMk6_C', LIFT = 'Recipe_ConveyorLiftMk6_C';
const CAP = { E: 0, S: 90, O: 180, N: -90 }, OPP = { E: 'O', O: 'E', N: 'S', S: 'N' };
const CARD = { N: { x: 0, y: -1 }, S: { x: 0, y: 1 }, E: { x: 1, y: 0 }, O: { x: -1, y: 0 } };
const PERP = { N: ['E', 'O'], S: ['E', 'O'], E: ['N', 'S'], O: ['N', 'S'] };
for (const k of ['actors', 'links', 'refs']) st[k] = st[k] || {};
function report(key, r) {
  const what = r.built ? 'construit ' + short(r.actor) : DRY ? 'valide (essai)' : 'NON construit';
  console.log(key.padEnd(34), what + (r.blocking && r.blocking.length ? ' BLOQUANT=' + JSON.stringify(r.blocking) : ''));
  if (!DRY && !r.built) throw new Error(key + ' : non construit');
}
async function build(key, recipe, at, yaw, opts) {
  if (st.actors[key]) return st.actors[key];
  let r = await rpc('build', recipe, at, yaw, Object.assign({ dryRun: DRY }, opts || AIR));
  // degagement souple seul en cause (relais pres d'un poteau ou d'un autre relais) : accepte apres essai a blanc sans
  // autre refus, comme pour les convoyeurs (link)
  if (!r.built && r.blocking && r.blocking.length === 1 && r.blocking[0] === SOFT) {
    const o = Object.assign({}, opts || AIR);
    o.ignore = [...(o.ignore || []), SOFT];
    const t = await rpc('build', recipe, at, yaw, Object.assign({}, o, { dryRun: true }));
    if (!(t.blocking && t.blocking.length)) { console.log(key.padEnd(34), 'degagement souple seul en cause, accepte'); r = DRY ? t : await rpc('build', recipe, at, yaw, o); }
  }
  report(key, r);
  if (r.built) { st.actors[key] = r.actor; save(); }
  return st.actors[key];
}
async function link(key, recipe, from, fromName, to, toName, opts) {
  if (st.links[key]) return st.links[key];
  if (!from || !to) { console.log(key.padEnd(34), 'a construire'); return null; }
  let r = await rpc('belt', recipe, from, fromName, { path: to, name: toName }, Object.assign({ dryRun: DRY }, opts || {}));
  if (!r.built && r.blocking && r.blocking.length === 1 && r.blocking[0] === SOFT) {
    const o = Object.assign({}, opts || {}, { ignore: [SOFT] });
    const t = await rpc('belt', recipe, from, fromName, { path: to, name: toName }, Object.assign({}, o, { dryRun: true }));
    if (!(t.blocking && t.blocking.length)) { console.log(key.padEnd(34), 'degagement souple seul en cause, accepte'); r = DRY ? t : await rpc('belt', recipe, from, fromName, { path: to, name: toName }, o); }
  }
  report(key, r);
  if (r.built) {
    if (!r.snapped || r.snapped.some((s) => s === null)) throw new Error(key + ' : bout non accroche ' + JSON.stringify(r.snapped));
    st.links[key] = r.actor; save();
  }
  return st.links[key];
}
// connecteur libre dont la normale est la plus proche du point cardinal voulu, ou connecteur nomme
async function port(actor, direction, d) {
  const v = CARD[d];
  if (!v) return d;
  const list = (await rpc('connections', actor)).filter((c) => c.direction === direction && !c.connected);
  const score = (c) => c.normal.x * v.x + c.normal.y * v.y;
  list.sort((a, b) => score(b) - score(a));
  if (!list.length || score(list[0]) < 0.7) throw new Error('aucun connecteur ' + direction + ' libre vers ' + d + ' sur ' + short(actor));
  return list[0].name;
}
async function lien(key, from, fromDir, to, toDir, lift) {
  if (st.links[key]) return st.links[key];
  if (!from || !to) { console.log(key.padEnd(34), 'a construire'); return null; }
  const a = await port(from, 'output', fromDir), b = await port(to, 'input', toDir);
  return link(key, lift ? LIFT : BELT, from, a, to, b, lift ? { snapTolerance: 400 } : undefined);
}
const card = (a, b) => (Math.abs(b.x - a.x) > Math.abs(b.y - a.y) ? (b.x > a.x ? 'E' : 'O') : (b.y > a.y ? 'S' : 'N'));
// Chemin de relais trace par routeur-air.js (trajet() de module-nuke1.js, sans le dernier lien) : chaque point est un
// fusionneur tourne vers le suivant, le dernier vers sortie ; point a la verticale du precedent : ascenseur vertical,
// connecteurs empiles tournes du meme cote L (le relais du haut sort vers L, celui du bas entre par L). Rend le dernier
// relais.
async function chemin(key, from, fromDir, pts, sortie) {
  const vert = (i) => i > 0 && pts[i - 1].x === pts[i].x && pts[i - 1].y === pts[i].y && pts[i - 1].z !== pts[i].z;
  const A = [], O = [], L = [];
  for (let i = 0; i < pts.length; i++) {
    A[i] = i === 0 ? fromDir : vert(i) ? null : card(pts[i - 1], pts[i]);
    O[i] = i < pts.length - 1 ? (vert(i + 1) ? null : card(pts[i], pts[i + 1])) : sortie;
  }
  for (let i = 1; i < pts.length; i++) {
    if (!vert(i)) continue;
    if (vert(i - 1) || !A[i - 1]) throw new Error(key + ' : ascenseur vertical ' + i + ' sans sens d\'arrivee au relais du haut');
    // cote de l'ascenseur : ni l'arrivee au relais du haut, ni la sortie du relais du bas
    L[i] = [A[i - 1], ...PERP[A[i - 1]]].find((d) => d !== OPP[A[i - 1]] && d !== O[i]);
    if (!L[i]) throw new Error(key + ' : pas de cote libre pour l\'ascenseur ' + i);
    O[i - 1] = L[i];
  }
  let prev = from, pd = fromDir;
  for (let i = 0; i < pts.length; i++) {
    const p = pts[i], lift = vert(i), dIn = lift ? OPP[L[i]] : A[i];
    const r = await build(key + ' ' + i, MRG, { x: p.x, y: p.y, z: p.z }, CAP[O[i]], AIR);
    await lien(key + ' > ' + i, prev, pd, r, OPP[dIn], lift);
    prev = r; pd = O[i];
  }
  return prev;
}
// connecteurs d'un repartiteur, par role : entree, avant (dans le sens cap), est / ouest / nord / sud
async function refsRepartiteur(key, actor, cap) {
  if (!actor || st.refs[key + '.entree']) return;
  const cs = await rpc('connections', actor), avant = { [-90]: 'N', 90: 'S', 0: 'E', 180: 'O' }[cap];
  st.refs[key + '.entree'] = actor + '.' + cs.find((c) => c.direction === 'input').name;
  for (const [d, nom] of [['N', 'nord'], ['S', 'sud'], ['E', 'est'], ['O', 'ouest']]) {
    const c = cs.find((x) => x.direction === 'output' && x.normal.x * CARD[d].x + x.normal.y * CARD[d].y > 0.7);
    if (c) st.refs[key + '.' + nom] = actor + '.' + c.name;
    if (c && d === avant) st.refs[key + '.avant'] = actor + '.' + c.name;
  }
  save();
}
const PILES = () => ['dissip', 'tronc', ...[1, 2, 3].flatMap((n) => ['bande-m' + n, 'u2c-m' + n, 'puc-m' + n, 'pub-m' + n])].map((p) => 'layouts/pile-couloir-' + p + '.json');
// tags : etiquettes de plus sur les pieces posees (FG_ETIQUETTES de client.js, ex. module:4) ; extra : options (--ligne <id>)
function pileCmd(file, etape, tags, extra) {
  const args = [path.join(DIR, 'pile-convoyeurs.js'), file, etape, ...(extra || []), ...(DRY ? ['--dry'] : [])];
  console.log('>> node pile-convoyeurs.js', args.slice(1).join(' '));
  const env = tags && tags.length ? Object.assign({}, process.env, { FG_ETIQUETTES: tags.join(',') }) : process.env;
  const r = require('child_process').spawnSync(process.execPath, args, { cwd: DIR, stdio: 'inherit', env });
  if (r.status !== 0) throw new Error('pile-convoyeurs ' + file + ' ' + etape + ' : echec');
}

const ETAPES = {
  // demontage des arrivees : tout ce qui est en aval des relais de coupe, en suivant les raccords vers l'aval (sorties),
  // arret aux tetes et a toute piece des modules ; insensible aux noms (les ascenseurs changent de nom au rechargement :
  // le demontage par la liste des noms du 30/10/2026 en a laisse 64 debout). Avant de demonter, la liste est comparee a
  // l'inventaire : une piece hors inventaire, autre qu'un ascenseur, arrete tout.
  async demonte() {
    if (!st.raser) throw new Error('entrees --ignores d\'abord');
    const owner = (c) => c.slice(0, c.lastIndexOf('.'));
    const garder = new Set(st.gardees);
    for (const f of fs.readdirSync(DIR).filter((x) => /^module\d-.*pile-state\.json$/.test(x))) for (const v of Object.values(JSON.parse(fs.readFileSync(path.join(DIR, f), 'utf8')).parts || {})) garder.add(String(v));
    for (const n of [1, 2, 3]) { const s = etat('module' + n); for (const t of ['actors', 'links']) for (const [k, v] of Object.entries(s[t] || {})) if (/silice rangee|silice epine|barres arrivee|dechets|eau|uranium|centrale|melangeur|regle/.test(k) && !/silice melangeurs/.test(k)) garder.add(String(v)); }
    const coupes = [...new Set([...Object.values(COUPES).map((c) => etat(c.f).actors[c.k])])];
    for (const c of coupes) garder.add(c);
    const vus = new Set(), aval = [], q = [...coupes];
    while (q.length) {
      const a = q.shift();
      for (const c of (await rpc('connections', a)).filter((x) => x.direction === 'output' && x.connected)) {
        const o = owner(String((await rpc('dump', a + '.' + c.name, 1, 1, ['mConnectedComponent'])).mConnectedComponent || ''));
        if (!o || garder.has(o) || vus.has(o) || !/Conveyor/.test(o)) continue;
        vus.add(o); aval.push(o); q.push(o);
      }
    }
    const inv = new Set(Object.keys(st.inventaire)), rz = new Set(st.raser);
    const hors = aval.filter((p) => !inv.has(p) && !rz.has(p)), horsNonLift = hors.filter((p) => !/ConveyorLift/.test(p));
    const manquants = st.raser.filter((p) => !/ConveyorLift/.test(p) && !vus.has(p));
    console.log('en aval des', coupes.length, 'coupes :', aval.length, 'piece(s) | hors inventaire :', hors.length, '(dont', hors.length - horsNonLift.length, 'ascenseurs renommes) | inventaire a raser non atteint (hors ascenseurs) :', manquants.length);
    if (horsNonLift.length) throw new Error('pieces hors inventaire en aval (rien demonte) : ' + horsNonLift.slice(0, 10).map(short).join(' '));
    if (manquants.length) console.log('  non atteintes :', manquants.slice(0, 10).map((p) => short(p) + ' (' + st.inventaire[p] + ')').join(' | '));
    st.demontes = st.demontes || [];
    const fait = new Set(st.demontes), list = aval.filter((p) => !fait.has(p));
    console.log(list.length, 'piece(s) a demonter');
    if (DRY) return;
    // introuvable : nom perime (les ascenseurs changent de nom au rechargement de la partie), compte et signale
    const introuvables = [];
    for (const [i, p] of list.entries()) {
      try { await rpc('dismantle', p, true); } catch (e) { if (!/introuvable/.test(e.message)) throw e; introuvables.push(p); }
      st.demontes.push(p);
      if (i % 25 === 0) { save(); console.log('  ', i + 1, '/', list.length); }
    }
    save();
    console.log('demontage termine ;', introuvables.length, 'introuvable(s) (nom perime ou deja demonte) :', introuvables.map(short).join(' '));
    // ascenseurs sans aucun raccord dans la zone du couloir et des embranchements : doublons des ascenseurs des
    // arrivees (50 le 30/10/2026, deux fois, aux memes endroits, invisibles au suivi des raccords ; vus par l'utilisateur :
    // « t'as encore oublie les lifts ») ; le jeu ne les retire qu'une vingtaine de secondes apres le demontage
    const orph = [];
    for (let y = -212000; y >= -310000; y -= 8000) for (const x of [-96000, -84000]) {
      for (const it of (await rpc('scan', 'Build_ConveyorLiftMk6_C', { x, y, z: 5000 }, 9000, 5000, {})).items) {
        if (it.location.x < -100000 || it.location.x > -74000 || orph.includes(it.path)) continue;
        const cs = await rpc('connections', it.path);
        if (cs.length && cs.every((c) => !c.connected)) orph.push(it.path);
      }
    }
    for (const p of orph) await rpc('dismantle', p, true);
    console.log('ascenseurs sans raccord demontes :', orph.length);
  },
  // colonnes de toutes les piles du couloir
  async colonnes() { for (const f of PILES()) pileCmd(f, 'colonnes'); },
  // repartiteurs du tronc, en l'air a leur etage ; sortie laterale des lignes partagees vers les tetes U1b (tetes)
  async pieces() {
    for (const p of st.plan.pieces) {
      etiquettes('circuit:' + p.ligne, 'role:repartiteur', p.module ? 'module:' + p.module : null);
      const a = await build(p.key, SPL, { x: p.x, y: p.y, z: p.z }, p.cap, AIR);
      await refsRepartiteur(p.key, a, p.cap);
      if (p.cote) st.refs[p.key + '.cote'] = st.refs[p.key + '.' + p.cote]; save();
    }
  },
  // entrees : repartiteur de coupe du soufre, puis chemin de chaque coupe a son relais d'arrivee
  async entrees() {
    if (!st.entrees) throw new Error('entrees (calcul) d\'abord');
    // coupes sans chemin : la pile part directement de la sortie du relais de coupe
    for (const [id, c] of Object.entries(COUPES).filter(([, c]) => c.direct)) {
      if (st.refs['entree ' + id]) continue;
      const a = etat(c.f).actors[c.k], o = (await rpc('connections', a)).find((x) => x.direction === 'output');
      st.refs['entree ' + id] = a + '.' + o.name; save();
    }
    for (const [id, e] of Object.entries(st.entrees)) {
      let from = e.cut;
      etiquettes('circuit:soufre', 'role:coupe');
      if (e.rep) from = await coupeEnRepartiteur('soufre rep', e.cut);
      etiquettes('circuit:' + id, 'role:entree');
      const fin = await chemin('entree ' + id, from, e.sortie, e.points, e.col === 0 ? 'N' : 'O');
      if (fin && !st.refs['entree ' + id]) { st.refs['entree ' + id] = fin + '.' + await port(fin, 'output', e.col === 0 ? 'N' : 'O'); save(); }
    }
  },
  // descentes de silice : chemin du repartiteur (sortie ouest) a l'epine, entree sud
  async descentes() {
    if (!st.descentes) throw new Error('descentes (calcul) d\'abord');
    for (const [n, d] of Object.entries(st.descentes)) {
      etiquettes('circuit:silice-' + n, 'role:descente', 'module:' + n);
      const fin = await chemin('descente silice m' + n, st.actors[d.de], 'O', d.points, 'N');
      await lien('descente silice m' + n + ' > epine', fin, 'N', d.a, 'S');
    }
  },
  async convoyeurs() { for (const f of PILES()) pileCmd(f, 'convoyeurs'); },
  // lignes partagees vers les tetes U1b : convoyeur de la sortie laterale du repartiteur a la tete
  async tetes() {
    for (const p of st.plan.pieces.filter((q) => q.tete)) {
      etiquettes('circuit:' + p.ligne, 'role:tete', 'module:' + p.module);
      const [ca, cn] = [st.refs[p.key + '.cote'], p.tete].map((r) => { const i = r.lastIndexOf('.'); return [r.slice(0, i), r.slice(i + 1)]; });
      await link(p.key + ' > tete', BELT, ca[0], ca[1], cn[0], cn[1]);
    }
  },
  async verifie() { for (const f of PILES()) pileCmd(f, 'verifie'); },
  // Soufre a parts egales entre les modules (utilisateur, 01/11/2026 : « on passe a l'equi-repartition du soufre » ; montage
  // de betonEqui / uraniumEqui) : la ligne A (quai q2 de N211 O119 + foreuse) arrive au repartiteur « soufre rep »
  // (nord -> module 2, ouest -> module 1), la ligne B (trieur de N211 O143) au relais « soufre3 6.1 » (-> module 3). Le
  // relais de B devient un repartiteur SB (son convoyeur de sortie demonte et repose) ; echanges vers les relais des
  // entrees (fusionneurs, entrees libres) : B ouest -> entree soufre-1 0 (par le nord), B est -> entree soufre-2 0 (par
  // l'est), A est -> entree soufre-3 1 (par le sud, +7 m). Chaque ligne : 1/3 de A + 1/3 de B.
  async soufreEqui() {
    etiquettes('circuit:soufre', 'role:equi');
    const src = await require('./tracer').loadArea({ x0: -100000, y0: -225000, x1: -90000, y1: -213000 });
    try { await soufreEqui(); } finally { await rpc('streamingSourceRemove', src); }
  },
  // Entrees simplifiees (utilisateur, 01/11/2026 : « qu'est-ce que tu nous as fait avec les oscillateurs aussi ? », « on
  // va essayer de simplifier la zone ») : le routeur du 30/10 avait trace des detours (oscillateurs : montee de 4 m, retour
  // de 8 m vers le sud, descente de 28 m ; barres EM : 8 m vers l'ouest puis 12 m vers l'est). Chaque ligne descend
  // maintenant d'un seul ascenseur sur son trajet : relais du haut tourne vers l'ouest (la ligne, qui arrive du sud,
  // entre par son cote sud), ascenseur a l'ouest, relais du bas tourne vers l'est, convoyeur vers le relais de depart de la
  // pile (garde).
  async simplifie() {
    const src = await require('./tracer').loadArea({ x0: -104000, y0: -228000, x1: -88000, y1: -208000 });
    try { await simplifie(); } finally { await rpc('streamingSourceRemove', src); }
  },
  // Entree des barres EM du plutonium decalee (utilisateur, 01/11/2026 : « decale-moi cette ligne, genre au-dessus des
  // quickwire ») : elle tournait au nord en x -936 (72 m au milieu des entrees du soufre et des autres lignes) ; elle
  // continue vers l'est a 100 m jusqu'en x -916, monte au nord a l'aplomb des deux lignes de filactif du module 3 (66 et
  // 92 m), puis revient 20 m vers l'ouest jusqu'au relais de depart de la pile (garde, entree est).
  async empuDecale() {
    const src = await require('./tracer').loadArea({ x0: -100000, y0: -226000, x1: -88000, y1: -210000 });
    try {
      etiquettes('circuit:em-pu', 'role:entree');
      const m1 = etat('module1'), coupe = m1.actors['barres EM Pu 1.1'], fin = st.actors['entree em-pu 2'];
      if (!st['decale em-pu']) {
        const keys = [['links', 'entree em-pu > 0'], ['actors', 'entree em-pu 0'], ['links', 'entree em-pu > 1'], ['actors', 'entree em-pu 1'], ['links', 'entree em-pu > 2']];
        const pieces = keys.map(([t, k]) => st[t][k]).filter(Boolean);
        console.log('em-pu : ancien trajet,', pieces.length, 'pieces a demonter');
        if (DRY) return;
        for (const p of pieces.filter((x) => !/Merger/.test(x)).concat(pieces.filter((x) => /Merger/.test(x)))) {
          try { await rpc('dismantle', p, true); } catch (e) { if (!/introuvable/.test(e.message)) throw e; }
        }
        for (const [t, k] of keys) delete st[t][k];
        st['decale em-pu'] = pieces; save();
        await sleep(3000);
      }
      const last = await chemin('decale em-pu', coupe, 'E', [{ x: -91600, y: -214000, z: 10000 }, { x: -91600, y: -217600, z: 10000 }, { x: -91600, y: -221200, z: 10000 }], 'O');
      await lien('decale em-pu > depart', last, 'O', fin, 'E');
    } finally { await rpc('streamingSourceRemove', src); }
  },
  // Barres EM du plutonium entrees par l'est (utilisateur, 01/11/2026, en visant le relais de depart (-936 ; -2 212 ;
  // 100 m) : « celui-la va faire chier pour le repartiteur ») : la ligne continue au nord le long de x -916 a 100 m
  // jusqu'a un relais d'arrivee 20 m au sud de la colonne 1 (comme les lignes de filactif du module 3), puis rejoint le
  // troncon colonne 1 -> colonne 2 de la ligne du tronc (em-pu>1, entree 0 -> 1). Demontes : le relais de depart, le
  // dernier relais de empuDecale et ses deux convoyeurs, les troncons depart -> c0 -> c1 du tronc.
  async empuEst() {
    const src = await require('./tracer').loadArea({ x0: -100000, y0: -232000, x1: -88000, y1: -210000 });
    try {
      etiquettes('circuit:em-pu', 'role:entree');
      const FT = path.join(LAY, 'pile-couloir-tronc.json'), FS = path.join(DIR, 'pile-couloir-tronc-state.json');
      const plan = JSON.parse(fs.readFileSync(FT, 'utf8')), ps = JSON.parse(fs.readFileSync(FS, 'utf8'));
      const ligne = plan.lignes.find((l) => l.id === 'em-pu>1'), segs = ps.lignes['em-pu>1'];
      if (ligne.entree === 0) {
        const pieces = [st.links['decale em-pu > depart'], st.actors['entree em-pu 2'], st.links['decale em-pu > 2'], st.actors['decale em-pu 2'], segs[0], segs[1]].filter(Boolean);
        console.log('em-pu : entree par la colonne 0,', pieces.length, 'pieces a demonter');
        if (DRY) return;
        for (const p of pieces.filter((x) => !/Merger/.test(x)).concat(pieces.filter((x) => /Merger/.test(x)))) {
          try { await rpc('dismantle', p, true); } catch (e) { if (!/introuvable/.test(e.message)) throw e; }
        }
        for (const k of ['decale em-pu > depart', 'decale em-pu > 2']) delete st.links[k];
        for (const k of ['entree em-pu 2', 'decale em-pu 2']) delete st.actors[k];
        st['em-pu est demontes'] = pieces;
        st['em-pu est suite'] = segs[2];                 // troncon c1 -> c2, garde : le nouveau convoyeur s'y raccorde
        ligne.entree = 1; ps.lignes['em-pu>1'] = [null].concat(segs.slice(2));
        fs.writeFileSync(FT, JSON.stringify(plan, null, 2) + '\n'); fs.writeFileSync(FS, JSON.stringify(ps, null, 1)); save();
        await sleep(3000);
      }
      const last = await chemin('em-pu est', st.actors['decale em-pu 1'], 'N', [{ x: -91600, y: -221700, z: 10000 }, { x: -91600, y: -225800, z: 10000 }], 'O');
      if (last && !st.refs['entree em-pu'].startsWith(last)) { st.refs['entree em-pu'] = last + '.' + await port(last, 'output', 'O'); save(); }
      if (!DRY && ps.lignes['em-pu>1'][0] === null) {
        const r = await link('em-pu est > tronc c1', BELT, last, 'Output1', st['em-pu est suite'], 'ConveyorAny0');
        if (r) { ps.lignes['em-pu>1'][0] = r; fs.writeFileSync(FS, JSON.stringify(ps, null, 1)); }
      }
    } finally { await rpc('streamingSourceRemove', src); }
  },
  // Soufre en croix (utilisateur, 01/11/2026 : « on y comprend rien », « y'a de la place pour un repartiteur propre now »,
  // « donc tu separes en 3 les 2 tapis et tu fusionnes 3 * 2 ») : remplace soufreEqui et les chemins d'entree du soufre.
  // Repartiteur A (95 m, garde) ; repartiteur B pose juste au-dessus (101 m) ; ouest / nord / est : A -> fusionneurs F1 /
  // F2 / F3 a 8 m (95 m), B -> relais R1 / R2 / R3 au-dessus d'eux (101 m) -> ascenseur droit de 6 m dans le fusionneur ;
  // sous chaque fusionneur, ascenseur droit jusqu'au niveau de sa ligne (relais D1 / D2 / D3, 68 / 70 / 72 m), puis
  // convoyeur vers le nord jusqu'au relais de depart de la pile (garde, entree arriere). F1 -> module 1, F2 -> module 2,
  // F3 -> module 3.
  async soufreCroix() {
    const src = await require('./tracer').loadArea({ x0: -100000, y0: -226000, x1: -88000, y1: -212000 });
    try { await soufreCroix(); } finally { await rpc('streamingSourceRemove', src); }
  },
  // Trop-plein du soufre vers le demi-module 4 (utilisateur, 12/11/2026 : « pour le souffre on va mettre 2 smart splitters
  // avant le repartiteur 3 voies qui redirigeront l'overflow vers la ligne module 4 », puis « on positionne la ligne du
  // module 4 au dessus de la ligne que je pointe » : les dissipateurs, etage 23 du tronc -> soufre-4 a l'etage 24).
  // Sur chaque arrivee de la croix (A a 95 m, B a 101 m), 12 m au sud de son repartiteur : repartiteur intelligent pose sur
  // le convoyeur (le jeu le coupe en deux), centre -> repartiteur de la croix (tout), sortie est -> trop-plein. Trop-plein
  // de A -> relais TA (8 m a l'est, 95 m) -> ascenseur -> fusionneur J (au-dessus, 101 m) <- trop-plein de B ;
  // J -> ascenseur -> relais H1 (107 m) -> nord a 107 m, au-dessus de la croix -> relais « entree soufre-4 » (15 m au sud
  // de la colonne 0 du tronc) ; tete libre « tete soufre-4 » 33 m au nord de la colonne 24 (94 m), vers le module 4.
  // m1-m3 gardent la priorite : le module 4 ne recoit que ce qu'ils ne prennent pas.
  async soufreTropPlein() {
    const src = await require('./tracer').loadArea({ x0: -100000, y0: -226000, x1: -88000, y1: -212000 });
    try { await soufreTropPlein(); } finally { await rpc('streamingSourceRemove', src); }
  },
  // Silice du module 1 decalee a l'est (utilisateur, 01/11/2026 : « decale un peu a l'est celle-la ») : elle montait le long
  // de x -938 a 90 m, a 1,5 m de l'ascenseur de F2 de la croix du soufre ; elle part maintenant du relais « silice
  // cellules 3 » vers le nord (8 m), l'est jusqu'en x -927 (entre l'ascenseur de F3 et celui des rotors), le nord, puis
  // revient vers l'ouest au nord de la croix et entre par le sud dans le relais d'entree « entree silice-1 0 » (garde).
  // Demontes : le convoyeur 3 -> 4.1, le relais de coupe 4.1 et le convoyeur 4.1 -> entree.
  async siliceEst() {
    const src = await require('./tracer').loadArea({ x0: -100000, y0: -226000, x1: -88000, y1: -212000 });
    try {
      etiquettes('circuit:silice-1', 'role:entree');
      const F1 = path.join(DIR, 'module1-state.json'), m1 = JSON.parse(fs.readFileSync(F1, 'utf8'));
      const R3 = m1.actors['silice cellules 3'], E0 = st.actors['entree silice-1 0'];
      if (!st['silice est demontes']) {
        const pieces = [m1.links['silice cellules > 4.1'], st.links['entree silice-1 > 0'], m1.actors['silice cellules 4.1']].filter(Boolean);
        console.log('silice-1 : ancien trajet,', pieces.length, 'pieces a demonter');
        if (DRY) return;
        for (const p of pieces) { try { await rpc('dismantle', p, true); } catch (e) { if (!/introuvable/.test(e.message)) throw e; } }
        delete m1.links['silice cellules > 4.1']; delete m1.actors['silice cellules 4.1']; fs.writeFileSync(F1, JSON.stringify(m1, null, 1) + '\n');
        delete st.links['entree silice-1 > 0']; st['silice est demontes'] = pieces; save();
        await sleep(2500);
      }
      const r = (await rpc('pose', R3)).location, e = (await rpc('pose', E0)).location;
      const xr = Math.round(r.x), yr = Math.round(r.y), z = Math.round(r.z), xe = Math.round(e.x), XK = -92700, YK = -220200;
      const last = await chemin('silice est', R3, 'N', [{ x: xr, y: yr - 800, z }, { x: XK, y: yr - 800, z }, { x: XK, y: YK, z }, { x: xe, y: YK, z }], 'N');
      await lien('silice est > entree', last, 'N', E0, 'S');
    } finally { await rpc('streamingSourceRemove', src); }
  },
  // Demi-module 4 (plan4 --ecrire d'abord), dans l'ordre : m4colonnes, m4pieces, m4descentes, m4entree, m4convoyeurs,
  // m4tetes, m4verifie
  async m4colonnes() { plan4Pret(); await zone4(() => pileCmd(TRONC, 'colonnes', ['module:4'])); },
  // repartiteurs du module 4 (lignes partagees) : etape pieces, qui saute ceux deja poses
  async m4pieces() { plan4Pret(); await zone4(() => ETAPES.pieces()); },
  async m4descentes() { await zone4(descentes4); },
  async m4entree() {
    const e = plan4Pret().entree;
    const src = await require('./tracer').loadArea({ x0: BOITE.x0, y0: BOITE.y0, x1: BOITE.x1, y1: BOITE.y1 });
    try {
      etiquettes('circuit:filactif-a-4', 'role:entree', 'module:4');
      const fin = await chemin('entree filactif-a-4', e.de, e.sortie, e.points, 'O');
      if (fin && !st.refs['entree filactif-a-4']) { st.refs['entree filactif-a-4'] = fin + '.' + await port(fin, 'output', 'O'); save(); }
    } finally { await rpc('streamingSourceRemove', src); }
  },
  async m4convoyeurs() {
    const ls = plan4Pret().lignes.filter((l) => !opt4('ligne') || l.id === opt4('ligne'));
    await zone4(() => { for (const l of ls) pileCmd(TRONC, 'convoyeurs', ['module:4'], ['--ligne', l.id]); });
  },
  // sorties laterales des repartiteurs du module 4 vers les tetes U1b : etape tetes, qui saute celles deja posees
  async m4tetes() { plan4Pret(); await zone4(() => ETAPES.tetes()); },
  async m4verifie() { plan4Pret(); pileCmd(TRONC, 'verifie'); },
  // bloc 2 (plan4b --ecrire d'abord) : m4bcolonnes, m4bpieces, m4bconvoyeurs
  async m4bcolonnes() { plan4bPret(); await zone4(() => { for (const f of [TRONC, ...PILES4B]) pileCmd(f, 'colonnes', ['module:4']); }); },
  async m4bpieces() { await zone4(pieces4b); },
  // priorite des melangeurs sur les cellules pour la silice, modules 1 a 4 (--module n pour un seul)
  async prioriteSilice() { for (const n of [1, 2, 3, 4].filter((x) => !opt4('module') || x === Number(opt4('module')))) await prioriteSilice(n); },
  // partage 2/3 - 1/3 des lignes communes aux modules 3 et 4 (montage de l'utilisateur ; --ligne <id> pour une seule)
  async m4partage() {
    // oscillateurs : fait a la main par l'utilisateur (12/11/2026) ; son ancien convoyeur de tete n'existe plus
    if (st.links['rep oscillateurs m3 > tete']) { st['oscillateurs m3 tete retiree par l\'utilisateur'] = st.links['rep oscillateurs m3 > tete']; delete st.links['rep oscillateurs m3 > tete']; save(); }
    await zone4(async () => { for (const id of Object.keys(PARTAGE23).filter((x) => !opt4('ligne') || x === opt4('ligne'))) await partage23(id); });
  },
  async m4bconvoyeurs() {
    const ls = plan4bPret().lignes.filter((l) => !opt4('ligne') || l.id === opt4('ligne'));
    await zone4(() => {
      for (const l of ls) pileCmd(TRONC, 'convoyeurs', ['module:4'], ['--ligne', l.id]);
      if (!opt4('ligne')) for (const f of PILES4B) pileCmd(f, 'convoyeurs', ['module:4']);
    });
  },
  // petites piles posees depuis 45 m avant le 31/10/2026 : demonte les poteaux sous l'etage le plus bas de chaque colonne
  // (plan a socle negatif, voir plans()) ; les poteaux au-dessus et les convoyeurs restent
  async allege() {
    let total = 0;
    for (const f of PILES().filter((x) => !/tronc/.test(x))) {
      const p = JSON.parse(fs.readFileSync(path.join(DIR, f), 'utf8')), sf = path.join(DIR, 'pile-' + p.nom + '-state.json');
      const ps = JSON.parse(fs.readFileSync(sf, 'utf8'));
      let n = 0;
      for (const [j, c] of p.colonnes.entries()) {
        const at = p.lignes.filter((l) => Math.min(l.entree, l.sortie) <= j && j <= Math.max(l.entree, l.sortie));
        const col = ps.colonnes[j] || [];
        const garder = (c.socle || 0) + Math.max(0, ...at.map((l) => l.etage)), trop = col.length - garder;
        if (trop <= 0) continue;
        if (!DRY) {
          for (const pole of col.slice(0, trop)) await rpc('dismantle', pole, true);
          ps.colonnes[j] = col.slice(trop);
          fs.writeFileSync(sf, JSON.stringify(ps, null, 1));
        }
        n += trop;
      }
      console.log(p.nom.padEnd(18), DRY ? 'a retirer' : 'retires', n);
      total += n;
    }
    console.log(DRY ? 'a retirer :' : 'poteaux retires :', total);
  },
};
// entrees simplifiees (etape simplifie, zone chargee) ; demontage des pieces du detour (etats du couloir et du module 1),
// puis pose : haut (cap 180) sur le trajet, ascenseur a l'ouest, bas (cap 0) -> entree ouest du relais de depart
async function simplifie() {
  const F1 = path.join(DIR, 'module1-state.json'), m1 = JSON.parse(fs.readFileSync(F1, 'utf8'));
  const S = (id, k) => st.actors['entree ' + id + ' ' + k], L = (id, k) => st.links['entree ' + id + ' > ' + k];
  const LIGNES_S = [
    // oscillateurs : arrivee le long de x -950 a 110 m depuis le relais 2142880698 ; le relais de coupe 3.1 (4 m au sud du
    // nouveau relais du haut, trop pres) et son convoyeur partent aussi ; relais 3 (86 m) garde
    { id: 'oscillateurs', amont: m1.actors['oscillateurs 2'], haut: { x: -94800, y: -222400, z: 11000 },
      bas: S('oscillateurs', 3), neuf: false,
      retirer: [['m1', 'links', 'oscillateurs > 3.1'], ['m1', 'actors', 'oscillateurs 3.1'], ['c', 'links', 'entree oscillateurs > 0'], ['c', 'actors', 'entree oscillateurs 0'],
        ['c', 'links', 'entree oscillateurs > 1'], ['c', 'actors', 'entree oscillateurs 1'], ['c', 'links', 'entree oscillateurs > 2'], ['c', 'actors', 'entree oscillateurs 2'], ['c', 'links', 'entree oscillateurs > 3']] },
    // barres EM : arrivee le long de x -958 a 100 m depuis le relais « barres EM 3 » ; le relais de coupe 4.1 (9 m au sud,
    // 2 m de cote : courbe trop serree) et son convoyeur partent aussi ; nouveau relais du bas 8 m a l'ouest du depart
    { id: 'em-u', amont: m1.actors['barres EM 3'], haut: { x: -96000, y: -222400, z: 10000 },
      bas: { x: -96000, y: -222400, z: 5800 }, depart: S('em-u', 3), neuf: true,
      retirer: [['m1', 'links', 'barres EM > 4.1'], ['m1', 'actors', 'barres EM 4.1'], ['c', 'links', 'entree em-u > 0'], ['c', 'actors', 'entree em-u 0'], ['c', 'links', 'entree em-u > 1'], ['c', 'actors', 'entree em-u 1'],
        ['c', 'links', 'entree em-u > 2'], ['c', 'actors', 'entree em-u 2'], ['c', 'links', 'entree em-u > 3']] },
  ];
  for (const l of LIGNES_S) {
    etiquettes('circuit:' + l.id, 'role:entree');
    const fait = 'simplifie ' + l.id;
    if (!st[fait]) {
      const pieces = l.retirer.map(([f, t, k]) => (f === 'm1' ? m1 : st)[t][k]).filter(Boolean);
      console.log(l.id.padEnd(14), 'detour :', pieces.length, 'pieces a demonter');
      if (DRY) continue;
      for (const p of pieces.filter((x) => !/Merger|Splitter/.test(x)).concat(pieces.filter((x) => /Merger|Splitter/.test(x)))) {
        try { await rpc('dismantle', p, true); } catch (e) { if (!/introuvable/.test(e.message)) throw e; }
      }
      for (const [f, t, k] of l.retirer) delete (f === 'm1' ? m1 : st)[t][k];
      fs.writeFileSync(F1, JSON.stringify(m1, null, 1) + '\n');
      st[fait] = pieces; save();
      await sleep(3000);
    }
    const H = await build('simple ' + l.id + ' haut', MRG, l.haut, CAP.O, AIR);
    const B = l.neuf ? await build('simple ' + l.id + ' bas', MRG, l.bas, CAP.E, AIR) : l.bas;
    await lien('simple ' + l.id + ' > haut', l.amont, 'N', H, 'S');
    await lien('simple ' + l.id + ' descente', H, 'O', B, 'O', true);
    if (l.neuf) await lien('simple ' + l.id + ' > depart', B, 'E', l.depart, 'O');
  }
}

// soufre en croix (etape soufreCroix, zone chargee)
async function soufreCroix() {
  etiquettes('circuit:soufre', 'role:croix');
  const m3 = etat('module3'), SA = st.actors['soufre rep'], S = (k, n) => st.actors['entree soufre-' + k + ' ' + n];
  const depart = { 1: S(1, 2), 2: S(2, 3), 3: S(3, 3) };
  if (!st['croix demontes']) {
    const ancien = Object.keys(st.links).filter((k) => /^soufre equi /.test(k) || /^entree soufre-\d > /.test(k)).map((k) => ['links', k])
      .concat(Object.keys(st.actors).filter((k) => /^soufre equi /.test(k) || (/^entree soufre-\d \d+$/.test(k) && !Object.values(depart).includes(st.actors[k]))).map((k) => ['actors', k]));
    const pieces = ancien.map(([t, k]) => st[t][k]);
    console.log('ancien montage du soufre :', pieces.length, 'pieces a demonter (repartiteur A et departs de pile gardes)');
    if (DRY) { console.log('   ', ancien.map(([, k]) => k).join(' | ')); return; }
    for (const p of pieces.filter((x) => !/Attachment/.test(x)).concat(pieces.filter((x) => /Attachment/.test(x)))) {
      try { await rpc('dismantle', p, true); } catch (e) { if (!/introuvable/.test(e.message)) throw e; }
    }
    st['croix demontes'] = pieces;
    for (const [t, k] of ancien) delete st[t][k];
    save();
    await sleep(3000);
  }
  const a = (await rpc('pose', SA)).location, X = Math.round(a.x), Y = Math.round(a.y), ZA = Math.round(a.z), ZB = ZA + 600, D8 = 800;
  const SB = await build('croix B', SPL, { x: X, y: Y, z: ZB }, CAP.N, AIR);
  await lien('croix B amont', m3.actors['soufre3 5'], 'N', SB, 'S');
  // [module, position, cap du fusionneur, entree de A, cap du relais, cote de son ascenseur, cote de la descente, hauteur]
  const BR = [
    [1, { x: X - D8, y: Y }, CAP.O, 'E', CAP.S, 'S', 'O', 6800],
    [2, { x: X, y: Y - D8 }, CAP.E, 'S', CAP.N, 'N', 'E', 7000],
    [3, { x: X + D8, y: Y }, CAP.E, 'O', CAP.S, 'S', 'E', 7200],
  ];
  const dirA = { 1: 'O', 2: 'N', 3: 'E' };
  for (const [m, p, capF, entA, capR, coteR, coteD, zD] of BR) {
    const F = await build('croix F' + m, MRG, { x: p.x, y: p.y, z: ZA }, capF, AIR);
    const R = await build('croix R' + m, MRG, { x: p.x, y: p.y, z: ZB }, capR, AIR);
    const D = await build('croix D' + m, MRG, { x: p.x, y: p.y, z: zD }, CAP.N, AIR);
    await lien('croix A > F' + m, SA, dirA[m], F, entA);
    await lien('croix B > R' + m, SB, dirA[m], R, OPP[dirA[m]]);
    await lien('croix R' + m + ' > F' + m, R, coteR, F, coteR, true);
    await lien('croix F' + m + ' > D' + m, F, coteD, D, coteD, true);
    await lien('croix D' + m + ' > depart', D, 'N', depart[m], 'S');
  }
}

// repartiteur pose sur un convoyeur deja construit : le jeu le coupe en deux et raccorde les moities
// (AFGConveyorAttachmentHologram -> ConfigureComponents -> AFGBuildableConveyorBelt::Split) ; il prend le sens du
// convoyeur. Rend la piece et les deux moities (amont -> Input1, Output1 -> aval)
async function surConvoyeur(key, recipe, belt, at) {
  if (st.actors[key]) return st.actors[key];
  const vise = { x: at.x, y: at.y, z: at.z + 300 };
  const pre = await rpc('buildAim', recipe, vise, at, { onActor: belt, dryRun: true });
  if (DRY) { report(key, pre); return null; }
  // degagement souple seul en cause : accepte (meme regle que build et link), apres un essai a blanc qui le leve
  const souple = pre.blocking && pre.blocking.length === 1 && pre.blocking[0] === SOFT;
  if (pre.blocking && pre.blocking.length && !souple) throw new Error(key + ' : refuse ' + JSON.stringify(pre.blocking));
  if (souple) {
    const t = await rpc('buildAim', recipe, vise, at, { onActor: belt, dryRun: true, ignore: [SOFT] });
    if (t.blocking && t.blocking.length) throw new Error(key + ' : refuse ' + JSON.stringify(t.blocking));
    console.log(key.padEnd(34), 'degagement souple seul en cause, accepte');
  }
  const r = await rpc('buildAim', recipe, vise, at, souple ? { onActor: belt, ignore: [SOFT] } : { onActor: belt });
  report(key, r);
  if (!r.built) throw new Error(key + ' : non construit ' + JSON.stringify(r).slice(0, 800));
  st.actors[key] = r.actor; save();
  return r.actor;
}
async function voisin(comp) {
  const s = String((await rpc('dump', comp, 1, 3, ['mConnectedComponent'])).mConnectedComponent || '');
  return s ? s.slice(0, s.lastIndexOf('.')) : null;
}
// trop-plein du soufre vers le module 4 (etape soufreTropPlein, zone chargee)
async function soufreTropPlein() {
  etiquettes('circuit:soufre-4', 'role:trop-plein');
  st.rules = st.rules || {};
  const SMART = 'Recipe_ConveyorAttachmentSplitterSmart_C';
  const SA = st.actors['soufre rep'], SB = st.actors['croix B'];
  const a = (await rpc('pose', SA)).location, X = Math.round(a.x), Y = Math.round(a.y), ZA = Math.round(a.z), ZB = ZA + 600;
  const YS = Y + 1233, XE = X + 800, ZH = ZB + 600, YH2 = Y - 3467; // 12 m au sud de la croix, 8 m a l'est, 107 m
  // repartiteurs intelligents sur les deux arrivees ; les cles de la croix suivent la moitie aval (arrivee du repartiteur)
  for (const [k, S, z, cle] of [['soufre4 SA', SA, ZA, 'soufre rep amont'], ['soufre4 SB', SB, ZB, 'croix B amont']]) {
    if (!st.actors[k]) {
      const belt = await voisin(S + '.Input1');
      if (!belt || !/ConveyorBelt/.test(belt)) throw new Error(k + ' : arrivee de ' + short(S) + ' introuvable');
      const P = await surConvoyeur(k, SMART, belt, { x: X, y: YS, z });
      if (!P) continue;
      st.links[k + ' amont'] = await voisin(P + '.Input1');
      st.links[cle] = await voisin(P + '.Output1');
      if (!st.links[cle] || (await voisin(st.links[cle] + '.ConveyorAny1')) !== S) throw new Error(k + ' : sortie centrale pas raccordee au repartiteur de la croix');
      save();
    }
    const P = st.actors[k];
    if (!P || st.rules[k]) continue;
    // sortie est = trop-plein ; regle 0 = centre (Output1), 1 = Output2, 2 = Output3 (commandes.md)
    const est = await port(P, 'output', 'E');
    const r = await rpc('smartRules', P, [{ item: 'any', output: 0 }, { item: 'overflow', output: est === 'Output2' ? 1 : 2 }]);
    st.rules[k] = est; save();
    console.log(('regles ' + k).padEnd(34), est, JSON.stringify(r.rules).replace(/\/Game\/FactoryGame\/[^"]*\./g, ''));
  }
  const TA = await build('soufre4 TA', MRG, { x: XE, y: YS, z: ZA }, CAP.S, AIR);
  const J = await build('soufre4 J', MRG, { x: XE, y: YS, z: ZB }, CAP.E, AIR);
  const H1 = await build('soufre4 H1', MRG, { x: XE, y: YS, z: ZH }, CAP.N, AIR);
  const H2 = await build('entree soufre-4', MRG, { x: XE, y: YH2, z: ZH }, CAP.N, AIR);
  await lien('soufre4 SA > TA', st.actors['soufre4 SA'], 'E', TA, 'O');
  await lien('soufre4 SB > J', st.actors['soufre4 SB'], 'E', J, 'O');
  await lien('soufre4 TA > J', TA, 'S', J, 'S', true);
  await lien('soufre4 J > H1', J, 'E', H1, 'E', true);
  await lien('soufre4 H1 > H2', H1, 'N', H2, 'S');
  if (H2 && !st.refs['entree soufre-4']) { st.refs['entree soufre-4'] = H2 + '.' + await port(H2, 'output', 'N'); save(); }
  // tete libre au bout du tronc (colonne 24, etage 24 = 94 m), 33 m au nord, vers le module 4
  const tronc = JSON.parse(fs.readFileSync(path.join(DIR, 'layouts', 'pile-couloir-tronc.json'), 'utf8'));
  const c24 = tronc.colonnes[tronc.colonnes.length - 1], zT = c24.base + 300 + 23 * 200;
  const T = await build('tete soufre-4', MRG, { x: c24.x, y: c24.y - 3300, z: zT }, CAP.N, AIR);
  if (T && !st.refs['tete soufre-4']) { st.refs['tete soufre-4'] = T + '.' + await port(T, 'input', 'S'); save(); }
}

// --- Demi-module 4 (plan-demi-module.html, « Arrivees » ; utilisateur, 12/11/2026 : « ok go pour les arrivees ») -------
// Tronc prolonge de 230 m vers le nord, de la derniere colonne du module 3 aux tetes U1c / U1b du demi-module, au montage
// du module 3 decale comme les tetes (harmonie) :
//  - lignes partagees (barres EM, rotors, oscillateurs) : de la sortie avant (libre) du repartiteur du module 3 a celui du
//    module 4, a leur etage ; sortie est -> tete U1b (etape tetes) ;
//  - silice : la sortie est, libre, du repartiteur des melangeurs du module 3 (nord -> tete U1c1 du module 3, ouest ->
//    melangeurs du module 3) part vers le demi-module : 2/3 au module 3, 1/3 au demi-module, le partage du plan sans
//    repartiteur de plus ; etage 13 (72 m), libre de la colonne 21 au bout du tronc (silice-2 s'arrete au module 2) ;
//  - soufre : la ligne soufre-4 (trop-plein, etage 24, 94 m) repart de sa tete libre « tete soufre-4 » ; descente a l'ouest
//    du tronc jusqu'a 62 m (etage 8, celui de soufre-3), puis le tronc ;
//  - filactif : ligne neuve depuis la sortie libre de la pile A4 (900/min, toute vers U1c : pas de U2c au demi-module),
//    entree par l'est a l'etage 25 (96 m, le seul libre sur tout le tronc ; 64 et 66 m restent vides pour les barres de
//    combustible), descente a l'ouest du tronc jusqu'a 56 m (etage 5, celui de filactif-a-3), puis le tronc.
// Colonnes : regle de colonnesTronc() sur les y du module 4. La bande, les piles du plutonium et la silice des melangeurs
// du demi-module (bloc 2) ne sont pas posees : leurs y sont ceux du module 3 decales comme les tetes U (rien de lu en jeu),
// pour que le bloc 2 n'ait pas de colonne a inserer (les lignes designent les colonnes par leur rang). Une colonne 10 m au
// sud de la tete soufre-4 (la regle en mettait une a 1,3 m d'elle) ; les descentes passent entre la tete et la colonne
// suivante, 8 m a l'ouest de l'axe (place controlee hors du jeu : rien entre 40 et 100 m).
// node couloir-principal.js plan4 [--ecrire] ; puis pose m4colonnes ... m4verifie
const TRONC = 'layouts/pile-couloir-tronc.json';
const opt4 = (n) => { const i = argv.indexOf('--' + n); return i < 0 ? null : argv[i + 1]; };
function plan4Pret() { if (!st.plan4) throw new Error('plan4 --ecrire d\'abord'); return st.plan4; }
// zone du module 4 et du tronc chargee pendant la pose (le jeu controle les pieces contre l'existant)
async function zone4(fn) {
  const src = await require('./tracer').loadArea({ x0: -100000, y0: -332000, x1: -86000, y1: -286000 });
  try { return await fn(); } finally { if (src) await rpc('streamingSourceRemove', src); }
}
// tetes U1c / U1b du module 4 : entree ouest de chaque repartiteur d'arrivee (lireModule)
async function tetes4() {
  const t = {};
  for (const g of ['U1c', 'U1b']) {
    const ps = JSON.parse(fs.readFileSync(path.join(DIR, 'module4-' + g + '-pile-state.json'), 'utf8'));
    for (let k = 0; k < 3; k++) {
      const a = ps.parts['arrivee ' + k + ' pile 0'];
      const c = (await rpc('connections', a)).filter((x) => /Input/.test(x.name)).sort((p, q) => p.normal.x - q.normal.x)[0];
      if (c.connected) throw new Error('tete ' + g + k + ' du module 4 deja raccordee');
      t[g + k] = { a, port: c.name, x: Math.round(c.location.x), y: Math.round(c.location.y), z: Math.round(c.location.z) };
    }
  }
  return t;
}
// colonnes au nord de y0 : y imposes, completes tous les PORTEE (meme regle que colonnesTronc)
function colonnesApres(y0, ys) {
  const l = [...new Set(ys)].filter((y) => y < y0).sort((a, b) => b - a), out = [];
  let a = y0;
  for (const b of l) {
    if (a - b < 800) continue;
    const n = Math.ceil((a - b) / PORTEE);
    for (let k = 1; k < n; k++) out.push(Math.round(a - ((a - b) * k) / n));
    out.push(b); a = b;
  }
  return out;
}
async function plan4() {
  const tronc = JSON.parse(fs.readFileSync(path.join(DIR, TRONC), 'utf8'));
  const m3 = st.plan.modules[2], t4 = await tetes4(), dY = t4.U1b0.y - m3.yUb;
  const yGap = m3.yGap + dY, ySil = m3.ySil + dY; // derives du module 3 (bloc 2 du demi-module pas encore pose)
  const n0 = st.plan4 ? st.plan4.n0 : tronc.colonnes.length - 1, c24 = tronc.colonnes[n0];
  if (c24.y !== m3.yUc + 2500) throw new Error('plan4 : colonne ' + n0 + ' attendue au bout du module 3 (y ' + (m3.yUc + 2500) + '), trouvee en y ' + c24.y);
  const T = (await rpc('pose', st.actors['tete soufre-4'])).location, Ty = Math.round(T.y), Tz = Math.round(T.z);
  const ys = colonnesApres(c24.y, [Ty + 1000, ySil + 1500, ySil - 1500, yGap + 2000, yGap - 1900, t4.U1b0.y + 1500, t4.U1c0.y + 2500]);
  const cols = [...tronc.colonnes.slice(0, n0 + 1).map((c) => c.y), ...ys], nF = cols.length - 1;
  // descentes : 8 m a l'ouest de l'axe, relais du bas sur l'axe, puis le tronc a la premiere colonne au nord d'elles
  const XO = XT - 800, zS = zEtage(c24.y, 8), zF = zEtage(c24.y, 5), zH = zEtage(c24.y, 25);
  const descentes = {
    'soufre-4': [{ x: XT, y: Ty - 800, z: Tz }, { x: XO, y: Ty - 800, z: Tz }, { x: XO, y: Ty - 800, z: zS }, { x: XT, y: Ty - 800, z: zS }],
    'filactif-a-4': [{ x: XO, y: c24.y - 2000, z: zH }, { x: XO, y: c24.y - 2800, z: zH }, { x: XO, y: c24.y - 2800, z: zF }, { x: XT, y: c24.y - 2800, z: zF }],
  };
  const yBas = Math.min(...Object.values(descentes).map((p) => p[p.length - 1].y));
  const jD = cols.findIndex((y, j) => j > n0 && y < yBas - 1500);
  for (const q of Object.values(descentes).flat().filter((p) => p.x === XT)) {
    const j = cols.findIndex((y) => Math.abs(y - q.y) < 400);
    if (j >= 0) throw new Error('plan4 : relais de descente (y ' + q.y + ') a moins de 4 m de la colonne ' + j);
  }
  const pieces = [], lignes = [];
  for (const id of ['em-u', 'rotors', 'oscillateurs']) {
    const L = LIGNES.find((x) => x.id === id), head = t4['U1b' + L.arr], key = 'rep ' + id + ' m4';
    const ySplit = id === 'rotors' ? t4.U1b0.y - 700 : t4.U1b0.y;
    pieces.push({ key, type: 'repartiteur', x: XT, y: ySplit, z: L.z * 100, cap: -90, ligne: id, module: 4, cote: 'est', vers: 'U1b' + L.arr + ' m4', tete: head.a + '.' + head.port });
    lignes.push({ id: id + '>4', etage: etage(L.z), de: 'couloir:rep ' + id + ' m3.avant', entree: n0, sortie: avant(cols, ySplit), a: 'couloir:' + key + '.entree' });
  }
  const rs = st.plan.pieces.find((p) => p.key === 'rep silice-3 m3');
  lignes.push({ id: 'silice-4', etage: 13, de: 'couloir:rep silice-3 m3.est', entree: avant(cols, rs.y) + 1, sortie: nF, a: t4.U1c1.a + '.' + t4.U1c1.port });
  lignes.push({ id: 'soufre-4>4', etage: 8, de: 'couloir:descente soufre-4.sortie', entree: jD, sortie: nF, a: t4.U1c2.a + '.' + t4.U1c2.port });
  lignes.push({ id: 'filactif-a-4>4', etage: 5, de: 'couloir:descente filactif-a-4.sortie', entree: jD, sortie: nF, a: t4.U1c0.a + '.' + t4.U1c0.port });
  // entree du filactif : sortie libre du pied de la pile A4 -> relais 20 a 28 m a l'est du tronc, 12 a 28 m au sud d'une
  // colonne 1 a 4, a l'etage 25 (routeur-air.js ; les entrees posees sont des obstacles reels), la plus courte
  const A4 = JSON.parse(fs.readFileSync(path.join(DIR, 'filactif-A4-pile-state.json'), 'utf8')).parts['pile 0 sortie etage 0'];
  const o = (await rpc('connections', A4)).find((c) => c.direction === 'output' && !c.connected);
  if (!o) throw new Error('plan4 : sortie du pied de la pile A4 deja prise');
  let entree = st.plan4 && st.plan4.entree;
  if (!entree || argv.includes('--entree')) {
    const R = require('./routeur-air');
    // les pieces du tronc ne sont pas des obstacles : l'approche de la colonne passe 2 m au-dessus de soufre-4 (ecart normal
    // de la pile), que le tube de tracer.js attrape (meme exclusion que l'axe de pile-convoyeurs.js) ; boite de A4 au tronc
    const ps = JSON.parse(fs.readFileSync(path.join(DIR, 'pile-couloir-tronc-state.json'), 'utf8'));
    const propres = new Set([].concat(...ps.colonnes, ...Object.values(ps.lignes)).filter(Boolean).map(short));
    const box = { x0: BOITE.x0, x1: -82000, y0: BOITE.y0, y1: -214000, z0: BOITE.z0, z1: BOITE.z1 };
    const src = await require('./tracer').loadArea({ x0: box.x0, y0: box.y0, x1: box.x1, y1: box.y1 });
    let M;
    try { M = await R.monde(box, propres); } finally { if (src) await rpc('streamingSourceRemove', src); }
    const zHaut = zEtage(Y0, 25) + 400;
    R.reserverBoite(M, { x0: XT - 800, x1: XT_RAFF + 800, y0: BOITE.y0, y1: Y0 + 400, z0: 4600, z1: zHaut });
    R.reserverBoite(M, { x0: XT_RAFF + 800, x1: XT_RAFF + 1600, y0: BOITE.y0, y1: Y0 + 400, z0: 4600, z1: zHaut });
    const loc = (await rpc('pose', A4)).location, dep = { x: loc.x, y: loc.y, z: loc.z, cap: R.dirOf(o.normal.x, o.normal.y) };
    for (const k of [1, 2, 3, 4]) {
      const col = { x: xAt(cols[k]), y: cols[k], d: { x: 0, y: -1 } }, z = zEtage(cols[k], 25);
      const but = { x0: col.x + 2000, x1: col.x + 2800, y0: cols[k] + 1200, y1: cols[k] + 2800, z, sortie: 2, col };
      try {
        const r = R.route(M, dep, but), pts = R.relais(M, r.path);
        let len = 0, prev = dep;
        for (const q of pts) { len += Math.hypot(q.x - prev.x, q.y - prev.y) + Math.abs(q.z - prev.z); prev = q; }
        console.log('entree filactif-a-4 c' + k, '|', pts.length, 'relais,', pts.filter((q) => q.lift).length, 'ascenseur(s),', Math.round(len / 100), 'm |',
          pts.map((q) => (q.lift ? '^' : '') + [q.x, q.y, q.z].map((v) => Math.round(v / 100)).join(',')).join(' > '));
        if (!entree || len < entree.len) entree = { de: A4, sortie: R.NOMS[dep.cap], k, len, points: pts.map(({ x, y, z, lift }) => ({ x, y, z, lift })) };
      } catch (e) { console.log('entree filactif-a-4 c' + k, 'ECHEC :', e.message); }
    }
    if (!entree) throw new Error('plan4 : aucune entree pour le filactif de A4');
  }
  lignes.push({ id: 'filactif-a-4', etage: 25, de: 'couloir:entree filactif-a-4', entree: entree.k, sortie: n0, a: 'couloir:descente filactif-a-4.entree' });
  // aucune ligne existante au meme etage sur les memes colonnes
  for (const l of lignes) {
    const [a, b] = [Math.min(l.entree, l.sortie), Math.max(l.entree, l.sortie)];
    const x = tronc.lignes.find((m) => m.etage === l.etage && m.id !== l.id && Math.min(m.entree, m.sortie) <= b && a <= Math.max(m.entree, m.sortie));
    if (x) throw new Error('plan4 : ' + l.id + ' (etage ' + l.etage + ', c' + a + '-c' + b + ') croise ' + x.id + ' (c' + x.entree + '-c' + x.sortie + ')');
  }
  console.log('colonnes du module 4 : c' + (n0 + 1) + '-c' + nF, ys.join(' '), '| portees', ys.map((y, i) => ((i ? ys[i - 1] : c24.y) - y) / 100).join(' '), 'm');
  console.log('derives du module 3 (bloc 2) : bande', yGap, '| silice des melangeurs', ySil);
  for (const l of lignes) console.log('  ', l.id.padEnd(16), 'etage', String(l.etage).padStart(2), '(' + zEtage(cols[l.sortie], l.etage) / 100 + ' m)', 'c' + l.entree, '> c' + l.sortie, '<-', l.de.replace(/^.*PersistentLevel\./, ''), '->', l.a.replace(/^.*PersistentLevel\./, ''));
  for (const p of pieces) console.log('   piece', p.key, [p.x, p.y, p.z].join(','), '->', p.vers);
  for (const [k, p] of Object.entries(descentes)) console.log('   descente', k, p.map((q) => [q.x, q.y, q.z / 100].join(',')).join(' > '));
  if (!ECRIRE) return;
  if (tronc.colonnes.length === n0 + 1) for (const y of ys) tronc.colonnes.push({ x: XT, y, base: BASE });
  for (const l of lignes) { const i = tronc.lignes.findIndex((m) => m.id === l.id); if (i < 0) tronc.lignes.push(l); else tronc.lignes[i] = l; }
  fs.writeFileSync(path.join(DIR, TRONC), JSON.stringify(tronc, null, 1) + '\n');
  for (const p of pieces) if (!st.plan.pieces.some((q) => q.key === p.key)) st.plan.pieces.push(p);
  st.plan4 = { n0, ys, lignes, pieces, descentes, entree };
  save();
  console.log('plan du module 4 ecrit (' + TRONC + ', couloir-principal-state.json)');
}
// --- Demi-module 4, bloc 2 (utilisateur, 12/11/2026 : « on branche tout avant d'amener l'uranium ») -------------------
// Arrivees des piles du plutonium et silice des melangeurs, montage du module 3 decale comme les piles :
//  - poutres, barres EM du plutonium, dissipateurs (lignes partagees) : sortie avant (libre) du repartiteur du module 3 ->
//    repartiteur du module 4 a la bande (dissipateurs 8 m au nord), sortie est -> bande-m4 -> pub-m4 -> tetes PuB ;
//  - beton (2/3 - 1/3 du plan) : sur beton-3, entre c19 et c20, repartiteur S pose sur le convoyeur (le jeu le coupe) :
//    avant -> module 3 ; ouest -> boucle 8 m a l'ouest de l'axe -> fusionneur M pose sur le convoyeur c20-c21 (deuxieme
//    voie du module 3) ; est -> beton-4 (etage 20, 86 m, libre de c20 au bout : beton-2 s'arrete au module 2) ->
//    bande-m4 -> puc-m4 -> tete PuC ;
//  - silice des melangeurs : repartiteur pose sur silice-4 au y de la silice des melangeurs (entre c27 et c28), sortie
//    ouest -> descente (routeur-air.js, comme descentes()) -> entree sud de « silice rangee 0 » du module 4.
// Les convoyeurs coupes par une pose sont remplaces par leurs deux moities dans l'etat de la pile.
// node couloir-principal.js plan4b [--ecrire] ; puis pose m4bcolonnes, m4bpieces, m4bconvoyeurs, m4verifie
const PILES4B = ['bande-m4', 'puc-m4', 'pub-m4'].map((p) => 'layouts/pile-couloir-' + p + '.json');
function plan4bPret() { if (!st.plan4b) throw new Error('plan4b --ecrire d\'abord'); return st.plan4b; }
async function plan4b() {
  const p4 = plan4Pret(), tronc = JSON.parse(fs.readFileSync(path.join(DIR, TRONC), 'utf8'));
  const cols = tronc.colonnes.map((c) => c.y), nF = cols.length - 1, m3 = st.plan.modules[2];
  // tetes des piles du plutonium du module 4 (entree est, comme lireModule)
  const t4 = {};
  for (const g of ['PuC', 'PuB']) {
    const ps = JSON.parse(fs.readFileSync(path.join(DIR, 'module4-' + g + '-pile-state.json'), 'utf8'));
    for (let k = 0; k < 3; k++) {
      const a = ps.parts['arrivee ' + k + ' pile 0'];
      if (!a) continue;
      const c = (await rpc('connections', a)).filter((x) => /Input/.test(x.name)).sort((p, q) => q.normal.x - p.normal.x)[0];
      if (c.connected) throw new Error('tete ' + g + k + ' du module 4 deja raccordee');
      t4[g + k] = { a, port: c.name, x: Math.round(c.location.x), y: Math.round(c.location.y), z: Math.round(c.location.z) };
    }
  }
  const yGap = m3.yGap + (cols[nF] - cols[p4.n0]), ySil = m3.ySil + (cols[nF] - cols[p4.n0]);
  if (!cols.includes(yGap + 2000) || !cols.includes(yGap - 1900)) throw new Error('plan4b : colonnes de la bande absentes (yGap ' + yGap + ')');
  const lignes = [], pieces = [];
  for (const id of ['poutres', 'em-pu', 'dissipateurs']) {
    const L = LIGNES.find((x) => x.id === id), key = 'rep ' + id + ' m4', p3 = st.plan.pieces.find((q) => q.key === 'rep ' + id + ' m3');
    const ySplit = id === 'dissipateurs' ? yGap - 800 : yGap;
    pieces.push({ key, type: 'repartiteur', x: XT, y: ySplit, z: L.z * 100, cap: -90, ligne: id, module: 4, cote: 'est', vers: 'bande-m4' });
    lignes.push({ id: id + '>4', etage: etage(L.z), de: 'couloir:rep ' + id + ' m3.avant', entree: avant(cols, p3.y) + 1, sortie: avant(cols, ySplit), a: 'couloir:' + key + '.entree' });
  }
  const j19 = cols.indexOf(-288600), j20 = j19 + 1;
  lignes.push({ id: 'beton-4', etage: 20, de: 'couloir:beton4 S.est', entree: j20, sortie: cols.indexOf(yGap + 2000), a: 'pile:pile-couloir-bande-m4.json' });
  // insertions sur des convoyeurs de la pile du tronc (y entre les deux colonnes du troncon)
  const zB = zEtage(cols[j19], 21), yS = cols[j19] - 1000, yM = cols[j20] - 1000;
  const insertions = [
    { key: 'beton4 S', recette: SPL, ligne: 'beton-3', j: j19, at: { x: XT, y: yS, z: zB } },
    { key: 'beton4 M', recette: MRG, ligne: 'beton-3', j: j20, at: { x: XT, y: yM, z: zB } },
    { key: 'rep silice-4 m4', recette: SPL, ligne: 'silice-4', j: cols.findIndex((y, j) => y > ySil && cols[j + 1] < ySil), at: { x: XT, y: ySil, z: zEtage(ySil, 13) } },
  ];
  const boucle = [{ x: XT - 800, y: yS, z: zB }, { x: XT - 800, y: yM, z: zB }];
  // petites piles de l'embranchement, montage de plans() (bande, puc et pub : colonnes et socles du module 3)
  const bandes = {
    'bande-m4': { nom: 'couloir-bande-m4', colonnes: XS_BANDE.map((x) => ({ x, y: yGap, base: BASE })), lignes: [
      { id: 'poutres', etage: 11, de: 'couloir:rep poutres m4.cote', entree: 0, sortie: SORTIE_BANDE.pub, a: 'pile:pile-couloir-pub-m4.json' },
      { id: 'beton-4', etage: 17, de: 'pile:pile-couloir-tronc.json', entree: 0, sortie: SORTIE_BANDE.puc, a: 'pile:pile-couloir-puc-m4.json' },
      { id: 'em-pu', etage: 18, de: 'couloir:rep em-pu m4.cote', entree: 0, sortie: SORTIE_BANDE.pub, a: 'pile:pile-couloir-pub-m4.json' },
      { id: 'dissipateurs', etage: 19, de: 'couloir:rep dissipateurs m4.cote', entree: 0, sortie: SORTIE_BANDE.pub, a: 'pile:pile-couloir-pub-m4.json' }] },
    'puc-m4': { nom: 'couloir-puc-m4', colonnes: [{ x: -85000, y: yGap + 2500, base: BASE, dir: { x: 0, y: 1 } }], lignes: [
      { id: 'beton-4', etage: 12, de: 'pile:pile-couloir-bande-m4.json', entree: 0, sortie: 0, a: t4.PuC0.a + '.' + t4.PuC0.port }] },
    'pub-m4': { nom: 'couloir-pub-m4', colonnes: [{ x: -78000, y: yGap + 2500, base: BASE, dir: { x: 0, y: 1 } }], lignes: [
      { id: 'poutres', etage: 7, de: 'pile:pile-couloir-bande-m4.json', entree: 0, sortie: 0, a: t4.PuB0.a + '.' + t4.PuB0.port },
      { id: 'em-pu', etage: 15, de: 'pile:pile-couloir-bande-m4.json', entree: 0, sortie: 0, a: t4.PuB1.a + '.' + t4.PuB1.port },
      { id: 'dissipateurs', etage: 17, de: 'pile:pile-couloir-bande-m4.json', entree: 0, sortie: 0, a: t4.PuB2.a + '.' + t4.PuB2.port }] },
  };
  for (const b of Object.values(bandes)) {
    b.colonnes.forEach((c, j) => {
      const at = b.lignes.filter((l) => Math.min(l.entree, l.sortie) <= j && j <= Math.max(l.entree, l.sortie));
      const k = Math.min(...at.map((l) => l.etage)) - 1;
      if (k > 0) { c.base = c.base + PAS * k; c.socle = -k; }
    });
  }
  // descente de la silice des melangeurs (routeur, montage de descentes())
  const m4 = JSON.parse(fs.readFileSync(path.join(DIR, 'module4-state.json'), 'utf8'));
  const ea = m4.actors['silice rangee 0'];
  if (!ea) throw new Error('plan4b : epine de silice du module 4 absente (module-nuke1.js siliceRangees4 --module=4)');
  const el = (await rpc('pose', ea)).location, e = { a: ea, x: Math.round(el.x), y: Math.round(el.y), z: Math.round(el.z) };
  const pr = insertions[2].at;
  let descente = st.plan4b && st.plan4b.descente;
  if (!descente || argv.includes('--descente')) {
    const R = require('./routeur-air');
    const box = { x0: XT - 4000, x1: XT + 800, y0: e.y - 1200, y1: pr.y + 1200, z0: e.z - 200, z1: pr.z + 400 };
    const M = await R.monde(box, new Set());
    R.reserverBoite(M, { x0: XT, x1: XT + 800, y0: box.y0, y1: box.y1, z0: 4400, z1: box.z1 });
    const dep = { x: pr.x, y: pr.y, z: pr.z, cap: 2 };
    const but = { x0: e.x - 200, x1: e.x + 200, y0: e.y + 800, y1: e.y + 2800, z: e.z, sortie: 3, col: { x: e.x, y: e.y, d: { x: 0, y: -1 } } };
    const r = R.route(M, dep, but), pts = R.relais(M, r.path);
    descente = { a: e.a, points: pts.map(({ x, y, z, lift }) => ({ x, y, z, lift })) };
  }
  for (const l of lignes) {
    const [a, b] = [Math.min(l.entree, l.sortie), Math.max(l.entree, l.sortie)];
    const x = tronc.lignes.find((m) => m.etage === l.etage && m.id !== l.id && Math.min(m.entree, m.sortie) <= b && a <= Math.max(m.entree, m.sortie));
    if (x) throw new Error('plan4b : ' + l.id + ' (etage ' + l.etage + ', c' + a + '-c' + b + ') croise ' + x.id + ' (c' + x.entree + '-c' + x.sortie + ')');
  }
  console.log('bande du module 4 y', yGap, '| silice des melangeurs y', ySil, '| epine', e.x, e.y, e.z);
  for (const l of lignes) console.log('  ', l.id.padEnd(16), 'etage', String(l.etage).padStart(2), 'c' + l.entree, '> c' + l.sortie, '<-', l.de, '->', l.a);
  for (const p of pieces) console.log('   piece', p.key, [p.x, p.y, p.z].join(','));
  for (const i of insertions) console.log('   insertion', i.key, 'sur', i.ligne, 'c' + i.j + '-c' + (i.j + 1), [i.at.x, i.at.y, i.at.z].join(','));
  console.log('   boucle du beton', boucle.map((q) => [q.x, q.y, q.z].join(',')).join(' > '));
  console.log('   descente silice m4', descente.points.map((q) => (q.lift ? '^' : '') + [q.x, q.y, q.z].map((v) => Math.round(v / 100)).join(',')).join(' > '));
  for (const [k, b] of Object.entries(bandes)) console.log('   pile', k, b.colonnes.map((c) => [c.x, c.y, c.base, c.socle].join(',')).join(' | '), '|', b.lignes.map((l) => l.id + '@' + l.etage).join(' '));
  if (!ECRIRE) return;
  for (const l of lignes) { const i = tronc.lignes.findIndex((m) => m.id === l.id); if (i < 0) tronc.lignes.push(l); else tronc.lignes[i] = l; }
  fs.writeFileSync(path.join(DIR, TRONC), JSON.stringify(tronc, null, 1) + '\n');
  for (const [k, b] of Object.entries(bandes)) fs.writeFileSync(path.join(LAY, 'pile-' + b.nom + '.json'), JSON.stringify(b, null, 1) + '\n');
  for (const p of pieces) if (!st.plan.pieces.some((q) => q.key === p.key)) st.plan.pieces.push(p);
  st.plan4b = { lignes, pieces, insertions, boucle, descente, yGap, ySil };
  save();
  console.log('plan du bloc 2 du module 4 ecrit (' + TRONC + ', ' + PILES4B.join(', ') + ')');
}
// pose sur un troncon de la pile du tronc (insertion) : le jeu coupe le convoyeur ; ses deux moities remplacent le
// troncon dans l'etat de la pile
async function insertion(i) {
  if (st.actors[i.key]) return st.actors[i.key];
  const SF = path.join(DIR, 'pile-couloir-tronc-state.json'), ps = JSON.parse(fs.readFileSync(SF, 'utf8'));
  const segs = ps.lignes[i.ligne];
  let k = -1;
  for (const [n, b] of segs.entries()) {
    const cs = await rpc('connections', b), ys = cs.filter((c) => /ConveyorAny/.test(c.name)).map((c) => c.location.y);
    if (ys.length === 2 && Math.max(...ys) > i.at.y + 300 && Math.min(...ys) < i.at.y - 300) { k = n; break; }
  }
  if (k < 0) throw new Error(i.key + ' : troncon de ' + i.ligne + ' au droit de y ' + i.at.y + ' introuvable');
  const P = await surConvoyeur(i.key, i.recette, segs[k], i.at);
  if (!P) return null;
  const a = await voisin(P + '.Input1'), b = await voisin(P + '.Output1');
  if (!a || !b) throw new Error(i.key + ' : moities du troncon introuvables');
  segs.splice(k, 1, a, b);
  fs.writeFileSync(SF, JSON.stringify(ps, null, 1));
  return P;
}
async function pieces4b() {
  const P = plan4bPret();
  await ETAPES.pieces();
  for (const i of P.insertions) {
    etiquettes('circuit:' + (i.ligne === 'beton-3' ? 'beton-4' : 'silice-4'), 'role:' + (i.key === 'rep silice-4 m4' ? 'repartiteur' : 'partage'), 'module:4');
    const a = await insertion(i);
    if (a && i.recette === SPL) await refsRepartiteur(i.key, a, -90);
  }
  if (DRY) return;
  // boucle du beton : S ouest -> relais -> relais -> M ouest
  etiquettes('circuit:beton-4', 'role:partage', 'module:4');
  const last = await chemin('beton4 boucle', st.actors['beton4 S'], 'O', P.boucle, 'E');
  await lien('beton4 boucle > M', last, 'E', st.actors['beton4 M'], 'O');
  // descente de la silice : sortie ouest du repartiteur -> entree sud de l'epine
  etiquettes('circuit:silice-4', 'role:descente', 'module:4');
  const fin = await chemin('descente silice m4', st.actors['rep silice-4 m4'], 'O', P.descente.points, 'N');
  await lien('descente silice m4 > epine', fin, 'N', P.descente.a, 'S');
}

// --- Partage 2/3 - 1/3 des lignes communes aux modules 3 et 4 ---------------------------------------------------------
// Montage de l'utilisateur sur les oscillateurs (12/11/2026 : « je viens de poser un repartiteur 2/3 1/3 regarde comment
// j'ai fait », « il faut faire pareil avec toutes les lignes que m3 et m4 se partagent ») : les deux sorties laterales
// du repartiteur du module 3 montent par un ascenseur droit chacune dans un fusionneur (4 m de part et d'autre de l'axe,
// 1 m au nord du repartiteur, tournes vers l'est) ; l'ouest se verse dans l'entree arriere de l'est, qui repart vers la
// destination du module 3 (tete U1b, ou premiere colonne de la bande). La sortie avant reste au module 4 : 2/3 au module
// 3, 1/3 au module 4. Hauteur des fusionneurs : +4 m comme sur les oscillateurs, sinon l'etage libre le plus proche (le
// convoyeur ouest -> est traverse l'axe du tronc) ; poutres -4 m (72 m : silice-4), barres EM du plutonium -8 m (94 :
// soufre-4, 86 : beton-4, 96 : filactif-a-4 ; 82 m = etage de la bande), dissipateurs -4 m (96 : filactif-a-4). Le
// convoyeur de l'ancienne sortie est (vers la tete, ou premier troncon de la bande) est demonte puis remplace.
const PARTAGE23 = {
  'em-u': { dz: 400 }, rotors: { dz: 400 }, oscillateurs: { fait: 'utilisateur' },
  poutres: { dz: -400, bande: 'poutres' }, 'em-pu': { dz: -800, bande: 'em-pu' }, dissipateurs: { dz: -400, bande: 'dissipateurs' },
};
async function partage23(id) {
  const P = PARTAGE23[id], key = 'rep ' + id + ' m3', rep = st.actors[key], k = (n) => 'partage ' + id + ' m3 ' + n;
  if (!P || P.fait) { console.log(id.padEnd(14), P ? 'deja fait (' + P.fait + ')' : 'pas de partage'); return; }
  etiquettes('circuit:' + id, 'role:partage', 'module:3');
  const l = (await rpc('pose', rep)).location, at = (dx) => ({ x: Math.round(l.x + dx), y: Math.round(l.y - 100), z: Math.round(l.z + P.dz) });
  const MW = await build(k('O'), MRG, at(-400), CAP.E, AIR), ME = await build(k('E'), MRG, at(400), CAP.E, AIR);
  if (DRY) return;
  await lien(k('O ascenseur'), rep, 'O', MW, 'S', true);
  await lien(k('O > E'), MW, 'E', ME, 'O');
  // ancienne sortie est : convoyeur vers la tete (etat du couloir) ou premier troncon de la bande (etat de la pile)
  const SF = path.join(DIR, 'pile-couloir-bande-m3-state.json'), ps = P.bande ? JSON.parse(fs.readFileSync(SF, 'utf8')) : null;
  const ancien = P.bande ? ps.lignes[P.bande][0] : st.links[key + ' > tete'];
  if (ancien && !st[k('ancien')]) {
    const cs = await rpc('connections', ancien), a0 = cs.find((c) => /ConveyorAny0/.test(c.name));
    const de = String((await rpc('dump', ancien + '.' + a0.name, 1, 1, ['mConnectedComponent'])).mConnectedComponent || '');
    if (!de.startsWith(rep)) throw new Error(id + ' : le convoyeur ' + short(ancien) + ' ne part pas du repartiteur du module 3');
    st[k('ancien')] = ancien; save();
    await rpc('dismantle', ancien, true);
    await sleep(2000);
  }
  await lien(k('E ascenseur'), rep, 'E', ME, 'S', true);
  if (!P.bande) {
    const tete = st.plan.pieces.find((p) => p.key === key).tete, i = tete.lastIndexOf('.');
    const b = await link(k('> tete'), BELT, ME, 'Output1', tete.slice(0, i), tete.slice(i + 1));
    if (b) { delete st.links[key + ' > tete']; save(); }
    return;
  }
  // premier troncon de la ligne de la bande : du fusionneur est au poteau de son etage dans la premiere colonne (point
  // touche fabrique 30 cm avant l'accroche, comme pile-convoyeurs.js) ; remplace l'ancien dans l'etat de la pile, et le
  // depart de la ligne dans le plan de la bande
  if (ps.lignes[P.bande][0] !== st[k('ancien')]) return; // deja remplace
  const plan = JSON.parse(fs.readFileSync(path.join(LAY, 'pile-couloir-bande-m3.json'), 'utf8')), L = plan.lignes.find((x) => x.id === P.bande);
  const pole = ps.colonnes[L.entree][(plan.colonnes[L.entree].socle || 0) + L.etage - 1];
  const sn = (await rpc('connections', pole)).find((c) => c.name === 'SnapOnly0');
  const vise = { x: sn.location.x - sn.normal.x * 30, y: sn.location.y - sn.normal.y * 30, z: sn.location.z };
  etiquettes('pile:couloir-bande-m3', 'circuit:' + P.bande, 'role:pile', 'module:3');
  const r = await rpc('belt', BELT, ME, 'Output1', vise, { endOnActor: pole, ignore: [SOFT] });
  report(k('> bande'), r);
  if (!r.snapped || r.snapped.some((s) => s === null)) throw new Error(id + ' : premier troncon de la bande non accroche ' + JSON.stringify(r.snapped));
  ps.lignes[P.bande][0] = r.actor; fs.writeFileSync(SF, JSON.stringify(ps, null, 1));
  st.refs[k('sortie')] = ME + '.Output1'; L.de = 'couloir:' + k('sortie');
  fs.writeFileSync(path.join(LAY, 'pile-couloir-bande-m3.json'), JSON.stringify(plan, null, 1) + '\n');
  save();
}

// --- Priorite au retraitement pour la silice (utilisateur, 12/11/2026 : « pour chaque module il faut prioriser le
// retraitement plus que la fabrication de combustible ») : la silice est la seule matiere commune aux melangeurs
// (retraitement) et aux fabricants de cellules (combustible). Dans chaque module, un repartiteur intelligent pose sur le
// troncon de la ligne 7,5 m avant le repartiteur de silice (le jeu coupe le convoyeur ; moities reportees dans l'etat
// de la pile) : sortie ouest « tout » -> entree sud du premier relais de la descente des melangeurs ; sortie avant
// « debordement » -> repartiteur existant (tete des cellules, melangeurs, et module 4 au module 3). Les melangeurs se
// servent d'abord, les cellules ont le reste.
const SMART = 'Recipe_ConveyorAttachmentSplitterSmart_C';
async function prioriteSilice(n) {
  const key = 'priorite silice m' + n, rep = st.actors[n === 4 ? 'rep silice-4 m4' : 'rep silice-' + n + ' m' + n];
  const D0 = st.actors['descente silice m' + n + ' 0'];
  if (!rep || !D0) throw new Error(key + ' : repartiteur ou descente de silice absent');
  etiquettes('circuit:silice-' + n, 'role:priorite', 'module:' + n);
  const l = (await rpc('pose', rep)).location;
  const P = await insertion({ key, recette: SMART, ligne: n === 4 ? 'silice-4' : 'silice-' + n + '>' + n, at: { x: XT, y: Math.round(l.y + 750), z: Math.round(l.z) } });
  if (!P) return;
  await lien(key + ' > descente', P, 'O', D0, 'S');
  st.rules = st.rules || {};
  if (st.rules[key]) return;
  // regle 0 = centre (Output1), 1 = Output2, 2 = Output3 (commandes.md)
  const ouest = (await rpc('connections', P)).find((c) => c.direction === 'output' && c.normal.x < -0.7).name;
  const r = await rpc('smartRules', P, [{ item: 'any', output: ouest === 'Output2' ? 1 : 2 }, { item: 'overflow', output: 0 }]);
  st.rules[key] = ouest; save();
  console.log(('regles ' + key).padEnd(34), 'ouest', ouest, '= tout, avant = debordement', JSON.stringify(r.rules || '').replace(/\/Game\/FactoryGame\/[^"]*\./g, '').slice(0, 120));
}

// descentes du soufre et du filactif (etape m4descentes, zone chargee)
async function descentes4() {
  const P = plan4Pret().descentes;
  etiquettes('circuit:soufre-4', 'role:descente', 'module:4');
  const s = await chemin('descente soufre-4', st.actors['tete soufre-4'], 'N', P['soufre-4'], 'N');
  if (s && !st.refs['descente soufre-4.sortie']) { st.refs['descente soufre-4.sortie'] = s + '.' + await port(s, 'output', 'N'); save(); }
  // filactif : le relais du haut recoit le dernier troncon du tronc (pile-convoyeurs.js), puis la descente
  etiquettes('circuit:filactif-a-4', 'role:descente', 'module:4');
  const [haut, ...reste] = P['filactif-a-4'];
  const H = await build('descente filactif-a-4 haut', MRG, haut, CAP.N, AIR);
  if (H && !st.refs['descente filactif-a-4.entree']) { st.refs['descente filactif-a-4.entree'] = H + '.' + await port(H, 'input', 'S'); save(); }
  const f = H ? await chemin('descente filactif-a-4', H, 'N', reste, 'N') : null;
  if (f && !st.refs['descente filactif-a-4.sortie']) { st.refs['descente filactif-a-4.sortie'] = f + '.' + await port(f, 'output', 'N'); save(); }
}

// equi-repartition du soufre (etape soufreEqui, zone chargee)
async function soufreEqui() {
  const m3 = etat('module3'), RB = m3.actors['soufre3 6.1'], E = (id, k) => st.actors['entree ' + id + ' ' + k];
  const pos = async (a) => { const l = (await rpc('pose', a)).location; return { x: Math.round(l.x), y: Math.round(l.y), z: Math.round(l.z) }; };
  // sortie du relais de B : convoyeur vers l'entree soufre-3 0, a reposer depuis le repartiteur
  if (!st.actors['soufre equi SB'] && st.links['entree soufre-3 > 0'] && !DRY) {
    await rpc('dismantle', st.links['entree soufre-3 > 0'], true);
    st['soufre equi coupe'] = st.links['entree soufre-3 > 0']; delete st.links['entree soufre-3 > 0']; save();
    console.log('coupe 6.1 > entree soufre-3 0'.padEnd(34), 'demonte');
    await sleep(1500);
  }
  const SB = st.actors['soufre equi SB'] || await coupeEnRepartiteur('soufre equi SB', RB);
  if (!SB) return;
  await lien('soufre equi SB > soufre-3', SB, 'N', E('soufre-3', 0), 'S');
  const b = await pos(SB), s1 = await pos(E('soufre-1', 0)), s2 = await pos(E('soufre-2', 0)), s3 = await pos(E('soufre-3', 1)), a = await pos(st.actors['soufre rep']);
  // B ouest -> soufre-1 : relais au x de l'entree soufre-1 0, ascenseur jusqu'a sa hauteur, vers le sud
  const f1 = await chemin('soufre equi B1', SB, 'O', [{ x: s1.x, y: b.y, z: b.z }, { x: s1.x, y: b.y, z: s1.z }], 'S');
  await lien('soufre equi B1 > soufre-1', f1, 'S', E('soufre-1', 0), 'N');
  // B est -> soufre-2 : relais 6 m a l'est, ascenseur, vers le sud jusqu'au y de l'entree soufre-2 0, puis vers l'ouest
  const xe = b.x + 600;
  const f2 = await chemin('soufre equi B2', SB, 'E', [{ x: xe, y: b.y, z: b.z }, { x: xe, y: b.y, z: s2.z }, { x: xe, y: s2.y, z: s2.z }], 'O');
  await lien('soufre equi B2 > soufre-2', f2, 'O', E('soufre-2', 0), 'E');
  // A est -> soufre-3 : relais au x de l'entree soufre-3 1, ascenseur jusqu'a sa hauteur, vers le nord
  const f3 = await chemin('soufre equi A3', st.actors['soufre rep'], 'E', [{ x: s3.x, y: a.y, z: a.z }, { x: s3.x, y: a.y, z: s3.z }], 'N');
  await lien('soufre equi A3 > soufre-3', f3, 'N', E('soufre-3', 1), 'S');
}

// relais de coupe -> repartiteur au meme endroit, tourne dans le sens de la ligne ; le convoyeur (ou l'ascenseur) qui
// l'alimente est demonte et repose, jamais raccorde apres coup (relaisEnRepartiteur() de module-nuke1.js)
async function coupeEnRepartiteur(key, relais) {
  if (st.actors[key]) return st.actors[key];
  const pos = key + ' position';
  if (!st[pos]) {
    const at = (await rpc('pose', relais)).location, inp = (await rpc('connections', relais)).find((c) => c.direction === 'input' && c.connected);
    const d = await rpc('dump', relais + '.' + inp.name, 1, 1, ['mConnectedComponent']);
    const cc = String(d.mConnectedComponent), belt = cc.slice(0, cc.lastIndexOf('.'));
    const b0 = (await rpc('connections', belt)).find((c) => /ConveyorAny0/.test(c.name));
    const d0 = await rpc('dump', belt + '.' + b0.name, 1, 1, ['mConnectedComponent']);
    const up = String(d0.mConnectedComponent);
    st[pos] = { x: Math.round(at.x), y: Math.round(at.y), z: Math.round(at.z), cap: Math.round((Math.atan2(-inp.normal.y, -inp.normal.x) * 180) / Math.PI),
      amont: up, ascenseur: /ConveyorLift/.test(belt) };
    if (DRY) { console.log(key, ': essai, rien demonte', JSON.stringify(st[pos])); delete st[pos]; return null; }
    save();
    await rpc('dismantle', belt, true); await rpc('dismantle', relais, true);
    await sleep(3000);
  }
  const P = st[pos], S = await build(key, SPL, { x: P.x, y: P.y, z: P.z }, P.cap, AIR);
  if (!S) return null;
  const i = P.amont.lastIndexOf('.'), entree = (await rpc('connections', S)).find((c) => c.direction === 'input').name;
  await link(key + ' amont', P.ascenseur ? LIFT : BELT, P.amont.slice(0, i), P.amont.slice(i + 1), S, entree, P.ascenseur ? { snapTolerance: 400 } : undefined);
  return S;
}

async function pose() {
  const e = argv[1];
  if (!ETAPES[e]) throw new Error('pose <etape> : ' + Object.keys(ETAPES).join(' | '));
  await ETAPES[e]();
}

(async () => {
  const ph = { plans, entrees, descentes, plan4, plan4b, pose }[phase];
  if (!ph) throw new Error('phase : plans [--ecrire] | entrees [--inventaire <fichier>] [--ignores] | descentes | plan4 [--ecrire] [--entree] | plan4b [--ecrire] [--descente] | pose <etape> [--dry]');
  await ph();
})().catch((e) => { console.error('ECHEC :', e.message); process.exitCode = 1; });
