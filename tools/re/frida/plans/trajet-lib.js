// Trajets de convoyeurs en l'air entre relais (fusionneurs), repris de module-nuke1.js trajet et de nuke-s165-plaine.js
// (28/11/2026 : partage entre les scripts du site S165). Chaque point est un relais tourne vers le suivant ; meme z ou
// pente douce : convoyeur, relais intermediaires tous les 46 m au plus ; point a la verticale du precedent : colonne
// d'ascenseurs bras contre bras de toute hauteur (colonne(), 28/11/2026 ; la ligne repart du bras du dernier ascenseur,
// sans relais ; un ancien montage relais - ascenseur - relais deja pose est garde) ;
// finLift : la tete est atteinte par un ascenseur vertical depuis un relais pose sous elle (entre par le nord, le sud ou
// l'arriere). En essai a blanc, les connecteurs des relais planifies sont deduits de leur cap (facePlan).
//   const T = require('./trajet-lib')({ P, call, REC });  await T.trajet(cle, de, sensDe, points, vers, sensVers, { finLift })
'use strict';
const KN = require('./knowledge');
const { short } = require('./client');

const CAP = { E: 0, S: 90, O: 180, N: -90 }, OPP = { E: 'O', O: 'E', N: 'S', S: 'N' };
const DIR = { N: { x: 0, y: -1 }, S: { x: 0, y: 1 }, E: { x: 1, y: 0 }, O: { x: -1, y: 0 } };
const PERP = { N: ['E', 'O'], S: ['E', 'O'], E: ['N', 'S'], O: ['N', 'S'] };
const AIR = { ignore: ['FGCDInvalidFloor'] };
const sens = (a, b) => (Math.abs(b.x - a.x) > Math.abs(b.y - a.y) ? (b.x > a.x ? 'E' : 'O') : (b.y > a.y ? 'S' : 'N'));
// Diagonales (utilisateur, 02/12/2026 : « pourquoi tu crees ce decrochage, tu pourrais etre plus direct » ; voir aussi la
// regle « diagonale directe plutot qu'un relais d'angle ») : un sens peut etre un vecteur unitaire {x, y} ; relais tournes
// vers le point suivant (option diag de trajet()), connecteurs choisis par produit scalaire
const vec = (d) => (d && typeof d === 'object' ? d : DIR[d]);
const capOf = (d) => (d && typeof d === 'object' ? Math.round((Math.atan2(d.y, d.x) * 1800) / Math.PI) / 10 : CAP[d]);
const opp = (d) => (d && typeof d === 'object' ? { x: -d.x, y: -d.y } : OPP[d]);
// sens d'un troncon : axe dominant, ou vecteur unitaire (diag) quand le troncon s'ecarte de plus de 1 m des deux axes
const sensD = (a, b, diag) => {
  const dx = b.x - a.x, dy = b.y - a.y;
  if (diag && Math.abs(dx) > 100 && Math.abs(dy) > 100) { const n = Math.hypot(dx, dy); return { x: dx / n, y: dy / n }; }
  return sens(a, b);
};

module.exports = function trajetLib({ P, call, REC }) {
  const MRG = REC.merger, st = P.st;
  let BEST = null;
  async function port(actor, direction, d) {
    const v = vec(d);
    if (!v) return d;
    const list = (await call('connections', actor)).filter((c) => c.direction === direction && !c.connected);
    const score = (c) => c.normal.x * v.x + c.normal.y * v.y;
    list.sort((a, b) => score(b) - score(a));
    if (!list.length || score(list[0]) < 0.7) throw new Error('aucun connecteur ' + direction + ' libre vers ' + d + ' sur ' + short(actor));
    return list[0].name;
  }
  function facePlan(ref, d, io) {
    const p = P.PLAN[ref.slice(5)], rel = Math.round((((((capOf(d) - p.yaw) % 360) + 540) % 360) - 180) / 90) * 90, spl = p.recipe !== MRG;
    if (rel === 0) return 'Output1';
    if (Math.abs(rel) === 180) return 'Input1';
    return (spl && io === 'output' ? 'Output' : 'Input') + (rel === 90 ? 2 : 3);
  }
  async function lien(key, from, fromDir, to, toDir, lift) {
    if (st.links[key]) return st.links[key];
    if (!from || !to) { console.log(key.padEnd(44), 'saute (bout absent)'); return null; }
    if (!BEST) BEST = (await KN.belts()).slice(-1)[0];
    const a = P.isPlan(from) ? facePlan(from, fromDir, 'output') : await port(from, 'output', fromDir);
    const b = P.isPlan(to) ? facePlan(to, toDir, 'input') : await port(to, 'input', toDir);
    return P.link(key, lift ? BEST.lift : BEST.belt, from, a, to, b, lift ? { snapTolerance: 400 } : undefined);
  }
  // Colonne d'ascenseurs bras contre bras (utilisateur, 28/11/2026, capture d'une descente en escalier : « tu peux
  // connecter 2 lift sans relai, encore moins avec belt »). Regle du jeu (AFGConveyorLiftHologram::
  // SetHologramLocationAndRotation, Ghidra) : un ascenseur accroche a un connecteur se pose a la longueur des degagements,
  // 3 m devant la sortie d'un relais, 4 m devant le bras d'un autre ascenseur ; deux ascenseurs ne s'empilent pas dans la
  // meme colonne. endScroll 0 : bras du bas du meme cote que celui du haut, l'ascenseur suivant revient vers la colonne
  // d'avant (zigzag dans une bande de 4 m). n ascenseurs de 48 m au plus ; le dernier, bras tourne vers `sortie` (verifie
  // apres la pose, comme beltline.js). Renvoie le dernier ascenseur (son bras libre regarde `sortie`).
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  // sortie : N, S, E, O ou vecteur {x, y} (couloir hors des axes : calcaire de S153, 30/11/2026)
  async function colonne(key, from, fromDir, z0, z1, sortie) {
    const n = Math.max(1, Math.ceil(Math.abs(z1 - z0) / 4800)), h = (z1 - z0) / n;
    const sv = sortie && typeof sortie === 'object' ? sortie : DIR[sortie];
    if (!BEST) BEST = (await KN.belts()).slice(-1)[0];
    let prev = from, pn = null;
    for (let k = 0; k < n; k++) {
      const kk = key + ' ascenseur ' + (k + 1) + '/' + n, last = k === n - 1, zEnd = Math.round(z0 + h * (k + 1));
      // reprise : un ascenseur deja pose garde sa sortie (raccordee a l'ascenseur suivant si la colonne continue)
      if (st.links[kk]) { prev = st.links[kk]; const outs = (await call('connections', prev)).filter((c) => c.direction === 'output'); pn = (outs.find((c) => !c.connected) || outs[0]).name; continue; }
      if (k === 0) pn = await port(from, 'output', fromDir);
      const at = (await call('connections', prev)).find((c) => c.name === pn).location;
      const scrolls = last && sortie ? [0, 180, 90, 270] : [0];
      let ok = null;
      const why = [];
      for (const es of scrolls) {
        let r;
        try { r = await call('belt', BEST.lift, prev, pn, { x: at.x, y: at.y, z: zEnd }, { endZ: zEnd, snapTolerance: k ? 1000 : 400, endScroll: es }); } catch (e) { why.push(es + ' : ' + e.message.slice(0, 160)); continue; }
        if (!r.built) { why.push(es + ' : ' + JSON.stringify(r.blocking || r).slice(0, 160)); continue; }
        const f = (await call('connections', r.actor)).find((c) => !c.connected && c.direction === 'output');
        const d = f && sv ? f.normal.x * sv.x + f.normal.y * sv.y : 1;
        if (!last || !sortie || d > 0.9) { ok = r.actor; break; }
        why.push(es + ' : bras vers (' + f.normal.x.toFixed(2) + ', ' + f.normal.y.toFixed(2) + ')');
        await call('dismantle', r.actor, true);
        await sleep(1500); // sans attendre, l'ascenseur suivant voit encore le precedent
      }
      if (!ok) throw new Error(kk + ' non pose (' + why.join(' ; ') + ')');
      st.links[kk] = ok; P.save();
      console.log(kk.padEnd(44), 'construit', short(ok), 'jusqu\'a', (zEnd / 100).toFixed(2), 'm');
      // le bras du dernier ascenseur peut s'accrocher tout seul a la cible quand il tombe sur son connecteur (minerai de
      // s181-arrivees, 30/11/2026 : bras accroche a l'Input3 de la tete) : on garde ce connecteur, trajet() n'y tire rien
      const o = (await call('connections', ok)).filter((c) => c.direction === 'output');
      prev = ok; pn = (o.find((c) => !c.connected) || o[0]).name;
    }
    return prev;
  }
  const ident = (p) => (/Build_\w+?_C_\d+/.exec(String(p)) || [String(p)])[0];
  // la piece `from` est-elle deja accrochee a `to` par sa sortie ?
  async function dejaAccroche(from, to) {
    const outs = (await call('connections', from)).filter((c) => c.direction === 'output');
    return outs.some((c) => c.connected && ident(c.to) === ident(to));
  }
  // dir0 : sens d'arrivee au premier relais quand il differe du connecteur de depart (quart de tour en sortie)
  // Point a la verticale du precedent : colonne d'ascenseurs bras contre bras de toute hauteur (colonne() ; pas de relais
  // en bas ni en haut de la colonne, la ligne repart du bras du dernier ascenseur) ; a blanc, un relais planifie au point
  // tient lieu de colonne pour le controle.
  // diag : relais tournes vers le point suivant sur les troncons en biais (sens vecteur) ; point { sortie } : sens impose a
  // la sortie de ce point (bras du dernier ascenseur d'une colonne : sur les axes seulement)
  async function trajet(key, from, fromDir, pts, to, toDir, { finLift, dir0, diag } = {}) {
    const vert = (i) => i > 0 && !pts[i].col && !pts[i - 1].col && pts[i - 1].x === pts[i].x && pts[i - 1].y === pts[i].y && pts[i - 1].z !== pts[i].z;
    const Aa = [], O = [], L = [];
    for (let i = 0; i < pts.length; i++) {
      Aa[i] = i === 0 ? dir0 || fromDir : vert(i) ? null : sensD(pts[i - 1], pts[i], diag);
      O[i] = pts[i].sortie || (i < pts.length - 1 ? sensD(pts[i], pts[i + 1], diag) : finLift ? toDir : opp(toDir));
    }
    for (let i = 1; i < pts.length; i++) {
      if (!vert(i)) continue;
      if (vert(i - 1) || !DIR[Aa[i - 1]]) throw new Error(key + ' : ascenseur vertical ' + i + ' sans sens d\'arrivee au relais du bas');
      L[i] = pts[i].cote || [Aa[i - 1], ...PERP[Aa[i - 1]]].find((d) => d !== OPP[Aa[i - 1]] && d !== O[i]);
      if (L[i] === OPP[Aa[i - 1]] || L[i] === O[i]) throw new Error(key + ' : cote ' + L[i] + ' impossible a l\'ascenseur ' + i);
      O[i - 1] = L[i];
    }
    const last = pts.length - 1;
    if (finLift && (O[last] === OPP[Aa[last] || 'x'] || vert(last))) throw new Error(key + ' : ascenseur final impossible');
    let prev = from, pd = fromDir;
    for (let i = 0; i < pts.length; i++) {
      const p = pts[i], out = O[i], dIn = vert(i) ? OPP[L[i]] : Aa[i], lift = vert(i);
      // point { col: true, z } : colonne d'ascenseurs accrochee directement a la sortie de la piece precedente, sans relais
      // au pied (utilisateur, 30/11/2026, deux relais cote a cote en sortie de pile : « arrete de poser des relais pour
      // rien ») ; x / y ne servent pas, l'ascenseur se pose devant le connecteur
      if (p.col) {
        if (P.DRY) continue;
        // reprise : colonne deja posee en entier (dernier ascenseur k/k present) : la ligne repart de son bras (le depart
        // est deja raccorde, port() n'y trouverait plus de sortie libre ; N196, 02/12/2026)
        const deja = Object.keys(st.links).map((k) => new RegExp('^' + (key + ' ' + i).replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + ' ascenseur (\\d+)/(\\d+)$').exec(k)).filter(Boolean);
        const faite = deja.find((m) => m[1] === m[2]);
        if (faite) { prev = st.links[faite[0]]; pd = out; continue; }
        // colonne posee en partie : hauteur de depart relue au pied du premier ascenseur (colonne() reprend ensuite)
        const premier = deja.find((m) => m[1] === '1');
        let z0;
        if (premier) z0 = (await call('connections', st.links[premier[0]])).filter((c) => c.direction === 'input').map((c) => c.location.z).sort((a, b) => a - b)[0];
        else { const pn = await port(prev, 'output', pd); z0 = (await call('connections', prev)).find((c) => c.name === pn).location.z; }
        prev = await colonne(key + ' ' + i, prev, pd, z0, p.z, out);
        pd = out;
        continue;
      }
      // (ancien montage relais - ascenseur - relais deja pose : garde tel quel)
      if (lift && !P.DRY && !st.links[key + ' > ' + i]) {
        prev = await colonne(key + ' ' + i, prev, pd, pts[i - 1].z, p.z, out);
        pd = out;
        continue;
      }
      if (i > 0 && !lift) {
        const a = pts[i - 1], n = Math.ceil(Math.hypot(p.x - a.x, p.y - a.y) / 4600) - 1, d = sensD(a, p, diag);
        for (let j = 1; j <= n; j++) {
          const r = await P.build(key + ' ' + i + '.' + j, MRG, { x: Math.round(a.x + (p.x - a.x) * j / (n + 1)), y: Math.round(a.y + (p.y - a.y) * j / (n + 1)), z: Math.round(a.z + (p.z - a.z) * j / (n + 1)) }, capOf(d), AIR);
          await lien(key + ' > ' + i + '.' + j, prev, pd, r, opp(d));
          prev = r; pd = d;
        }
      }
      const r = await P.build(key + ' ' + i, p.spl ? REC.splitter : MRG, { x: p.x, y: p.y, z: p.z }, capOf(p.spl ? dIn : out), AIR);
      await lien(key + ' > ' + i, prev, pd, r, opp(dIn), lift);
      prev = r; pd = out;
    }
    if (!P.DRY && !st.links[key + ' > fin'] && (await dejaAccroche(prev, to))) { console.log((key + ' > fin').padEnd(44), 'deja accroche a', ident(to)); return; }
    await lien(key + ' > fin', prev, pd, to, toDir, finLift);
  }
  return { port, lien, trajet, colonne, CAP, OPP, AIR };
};
