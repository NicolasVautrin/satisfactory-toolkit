// Capacite de chaque plan d'eau en extracteurs (utilisateur, 21/11/2026 : « pour pouvoir faire entrer l'eau dans le solver,
// il faut estimer la capacite de chaque plan d'eau », « on va aussi passer les extracteurs d'eau a 250 % ») :
//   - regle du jeu (Docs, Build_WaterPump_C) : l'eau doit etre profonde d'au moins mMinimumDepthForPlacement = 50 uu (0,5 m)
//     au point de sondage (mDepthTraceOriginOffset, 3 m devant l'extracteur) ; « rivers are generally not deep enough » ;
//     emprise (mClearanceData) 20 x 18 m ; 120 m3/min a 100 %, 300 m3/min a 250 % ;
//   - plans d'eau : cases d'eau du masque (eau-masque.json, carte-eau.js : niveau et sorte de l'eau, cases de ~4 m) reliees
//     entre elles (8 voisines) ;
//   - emplacements : reseau de --pas m (20 m : une emprise d'extracteur et un peu de jeu) pose sur toute la carte ; un
//     emplacement compte s'il tombe sur une case d'eau et que l'eau y est assez profonde : fond releve par la base
//     geographique (geo-agent.js, terrain lod0, sans l'eau), profondeur = niveau de l'eau - fond >= --profondeur ;
//   - puits d'eau (utilisateur, 21/11/2026 : « on voit pas les pressurizer d'eau ») : satellites Desc_Water_C des puits de
//     ressources (data/mapObjects.json, onglet resource_wells), un pressuriseur par puits (noyau), pressuriseur a 250 % :
//     extracteur de puits pur 300, normal 150, impur 75 m3/min (table SAT de passe-modules.js) ; une source par puits ;
//   - sorties, par plan d'eau et par case de --maille m (celle de l'optimiseur en une passe) : emplacements, debit possible.
// Ecrit eau-capacite.json (lu par l'optimiseur) et un rapport.
// --releve releve-extracteurs.json (utilisateur, 21/11/2026 : « go pour la 2 ») : verdict du jeu, terrain charge, au lieu de
// la profondeur de la base geographique (qui le predit mal) : un emplacement compte s'il a ete juge en jeu et accepte ; les
// emplacements non juges (mer loin des cotes ou du plan) ne comptent pas.
//   GEO_FILS=8 node eau-capacite.js [--pas 20] [--profondeur 1] [--maille 350] [--cadence 2.5] [--releve releve-extracteurs.json | --releve base]
'use strict';
const fs = require('fs');
const S = __dirname.replace(/\\/g, '/') + '/';
const geo = require('../geo-agent');
const arg = (n, d) => { const i = process.argv.indexOf('--' + n); return i < 0 ? d : Number(process.argv[i + 1]); };
const PAS = arg('pas', 20) * 100, MAILLE = arg('maille', 350) * 100, CADENCE = arg('cadence', 2.5);
// HARDCODE (estimation) : 1 m = minimum du jeu (0,5 m) + 0,5 m de marge pour l'ecart de la base geographique (sol a moins de
// 2 m du releve en jeu sur 91 a 100 % des points, 11/11/2026)
const PROF = arg('profondeur', 1) * 100;
// --releve base : emplacements juges lus dans la base de l'usine (table eau_emplacement, eau-base.js)
const RELEVE = (() => {
  const i = process.argv.indexOf('--releve'); if (i < 0) return null;
  if (process.argv[i + 1] === 'base') { const db = require('../usine-db').open(); return new Map(db.prepare('select x, y, ok from eau_emplacement').all().map((p) => [p.x + ',' + p.y, { ok: !!p.ok }])); }
  const R = JSON.parse(fs.readFileSync(S + process.argv[i + 1], 'utf8')); return new Map(R.points.map((p) => [p.x + ',' + p.y, p]));
})();
const DEBIT = 120 * CADENCE;
const card = (x, y) => (y <= 0 ? 'N' : 'S') + Math.round(Math.abs(y) / 1000) + ' ' + (x >= 0 ? 'E' : 'O') + Math.round(Math.abs(x) / 1000);
const fr = (v, d = 0) => Number(v).toLocaleString('fr-FR', { maximumFractionDigits: d, minimumFractionDigits: 0 });
const SORTES = [null, 'lac', 'mer', 'riviere'];

(async () => {
  const t0 = Date.now();
  const M = JSON.parse(fs.readFileSync(S + 'eau-masque.json', 'utf8'));
  const { W, H, SC, X0, Y0 } = M;
  const idx = new Int32Array(W * H).fill(-1); M.cases.forEach((c, k) => { idx[c] = k; });
  // --- plans d'eau : composantes (8 voisines)
  const comp = new Int32Array(M.cases.length).fill(-1), corps = [];
  for (let k0 = 0; k0 < M.cases.length; k0++) {
    if (comp[k0] >= 0) continue;
    const id = corps.length, pile = [k0]; comp[k0] = id;
    const c = { id, n: 0, sx: 0, sy: 0, sz: 0, sortes: [0, 0, 0, 0], x0: Infinity, y0: Infinity, x1: -Infinity, y1: -Infinity };
    while (pile.length) {
      const k = pile.pop(), g = M.cases[k], i = g % W, j = (g - i) / W;
      const x = X0 + (i + 0.5) * SC, y = Y0 + (j + 0.5) * SC;
      c.n++; c.sx += x; c.sy += y; c.sz += M.niveaux[k]; c.sortes[M.sortes[k]]++;
      if (x < c.x0) c.x0 = x; if (x > c.x1) c.x1 = x; if (y < c.y0) c.y0 = y; if (y > c.y1) c.y1 = y;
      for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) {
        if (!a && !b) continue; const ii = i + a, jj = j + b; if (ii < 0 || jj < 0 || ii >= W || jj >= H) continue;
        const kk = idx[jj * W + ii]; if (kk >= 0 && comp[kk] < 0) { comp[kk] = id; pile.push(kk); }
      }
    }
    corps.push(c);
  }
  for (const c of corps) { c.x = c.sx / c.n; c.y = c.sy / c.n; c.niveau = c.sz / c.n; c.sorte = SORTES[c.sortes.indexOf(Math.max(...c.sortes))]; c.surface = c.n * SC * SC / 1e4; }
  // --- emplacements : reseau de PAS sur les cases d'eau
  const pts = [], info = [];
  const xa = Math.floor(X0 / PAS) * PAS + PAS / 2, ya = Math.floor(Y0 / PAS) * PAS + PAS / 2;
  for (let y = ya; y < Y0 + H * SC; y += PAS) for (let x = xa; x < X0 + W * SC; x += PAS) {
    const i = Math.floor((x - X0) / SC), j = Math.floor((y - Y0) / SC); if (i < 0 || j < 0 || i >= W || j >= H) continue;
    const k = idx[j * W + i]; if (k < 0) continue;
    pts.push({ x, y }); info.push(k);
  }
  console.log('plans d\'eau', corps.length, '| emplacements sur l\'eau (reseau de ' + PAS / 100 + ' m) :', pts.length, '| releve du fond par la base geographique, fils', process.env.GEO_FILS || 8);
  const r = await geo.call('reliefPoints', pts, 300000, -150000);
  console.log('releve en', Math.round((Date.now() - t0) / 1000), 's ; regions construites', geo.stats.construites);
  // --- profondeur et comptes
  const parCorps = corps.map(() => ({ ok: 0, total: 0, prof: [] }));
  const tuiles = new Map();
  let sansFond = 0;
  pts.forEach((p, n) => {
    const k = info[n], c = comp[k], niveau = M.niveaux[k], fond = r.z[n];
    const prof = fond == null ? Infinity : niveau - fond; if (fond == null) sansFond++;
    const P = parCorps[c]; P.total++;
    const jeu = RELEVE ? RELEVE.get(p.x + ',' + p.y) : null;
    if (RELEVE ? jeu && jeu.ok : prof >= PROF) {
      P.ok++; if (isFinite(prof)) P.prof.push(prof);
      const tk = c + '|' + Math.floor(p.x / MAILLE) + ',' + Math.floor(p.y / MAILLE);
      let t = tuiles.get(tk); if (!t) { t = { cle: tk, corps: c, n: 0, sx: 0, sy: 0, sz: 0, pts: [] }; tuiles.set(tk, t); }
      t.n++; t.sx += p.x; t.sy += p.y; t.sz += niveau; t.pts.push([p.x, p.y, isFinite(prof) ? Math.round(prof) : 99999]);
    }
  });
  // pts : emplacements retenus [x, y, profondeur en uu] (essai de pose en jeu : essai-extracteurs.js)
  const sources = [...tuiles.values()].map((t) => ({ cle: t.cle, pts: t.pts, corps: t.corps, sorte: corps[t.corps].sorte, x: Math.round(t.sx / t.n), y: Math.round(t.sy / t.n), niveau: Math.round(t.sz / t.n), extracteurs: t.n, q: t.n * DEBIT }));
  // puits d'eau : une source par noyau (pressuriseur), position et altitude moyennes de ses satellites d'eau
  const SAT = { RP_Pure: 300, RP_Normal: 150, RP_Inpure: 75, RP_Impure: 75 };
  {
    const MO = JSON.parse(fs.readFileSync(S + '../../../../../data/mapObjects.json', 'utf8'));
    const tab = MO.options.find((t) => t.tabId === 'resource_wells');
    const marques = (o, d = 0) => (d > 6 ? [] : o.markers ? o.markers : (o.options || []).flatMap((x) => marques(x, d + 1)));
    const puits = new Map();
    for (const m of marques(tab)) {
      if (m.type !== 'Desc_Water_C' || !m.core) continue;
      let p = puits.get(m.core); if (!p) { p = { noyau: m.core, sats: [] }; puits.set(m.core, p); }
      p.sats.push({ x: m.x, y: m.y, z: m.z, q: SAT[m.purity] || 0, purete: m.purity });
    }
    for (const p of puits.values()) {
      const n = p.sats.length, q = p.sats.reduce((a, s_) => a + s_.q, 0);
      sources.push({ cle: 'puits|' + p.noyau.split('.').pop(), sorte: 'puits', corps: -1, x: Math.round(p.sats.reduce((a, s_) => a + s_.x, 0) / n), y: Math.round(p.sats.reduce((a, s_) => a + s_.y, 0) / n), niveau: Math.round(p.sats.reduce((a, s_) => a + s_.z, 0) / n), extracteurs: n, q, unites: p.sats.map((s_) => s_.q).sort((a, b) => b - a), noyau: p.noyau.split('.').pop() });
    }
    const P = sources.filter((s_) => s_.sorte === 'puits');
    console.log('puits d\'eau :', P.length, 'pressuriseurs,', P.reduce((a, s_) => a + s_.extracteurs, 0), 'extracteurs de puits,', fr(P.reduce((a, s_) => a + s_.q, 0)), 'm3/min');
  }
  const CO = corps.map((c, i) => ({ id: i, sorte: c.sorte, x: Math.round(c.x), y: Math.round(c.y), niveau: Math.round(c.niveau), surface: Math.round(c.surface), emplacements: parCorps[i].total, extracteurs: parCorps[i].ok, q: parCorps[i].ok * DEBIT, profMediane: parCorps[i].prof.length ? Math.round(parCorps[i].prof.sort((a, b) => a - b)[parCorps[i].prof.length >> 1]) : null }));
  fs.writeFileSync(S + 'eau-capacite.json', JSON.stringify({ date: new Date().toISOString(), regle: { pas: PAS, profondeurMin: PROF, debitExtracteur: DEBIT, cadence: CADENCE, maille: MAILLE }, corps: CO.filter((c) => c.extracteurs > 0), sources }));
  // --- rapport
  const tot = (f) => CO.filter(f).reduce((s, c) => s + c.extracteurs, 0);
  console.log('\n== CAPACITE (extracteur a ' + fr(CADENCE * 100) + ' % = ' + fr(DEBIT) + ' m3/min ; ' + (RELEVE ? 'emplacements juges et acceptes par le jeu, terrain charge' : 'eau profonde d\'au moins ' + fr(PROF / 100, 1) + ' m au point de sondage') + ')');
  for (const so of ['lac', 'riviere', 'mer']) {
    const L = CO.filter((c) => c.sorte === so), e = L.reduce((s, c) => s + c.extracteurs, 0), t = L.reduce((s, c) => s + c.emplacements, 0);
    console.log('   ' + so.padEnd(8) + ': ' + L.length + ' plans d\'eau, ' + fr(t) + ' emplacements sur l\'eau, ' + fr(e) + (RELEVE ? ' acceptes par le jeu (' : ' assez profonds (') +(t ? Math.round(100 * e / t) : 0) + ' %) -> ' + fr(e * DEBIT) + ' m3/min');
  }
  console.log('   total : ' + fr(tot(() => true)) + ' extracteurs, ' + fr(tot(() => true) * DEBIT) + ' m3/min' + (sansFond ? ' (' + sansFond + ' emplacements sans fond releve, comptes profonds)' : ''));
  console.log('\n   plus grands lacs et rivieres (hors mer) :');
  for (const c of CO.filter((c) => c.sorte !== 'mer' && c.extracteurs > 0).sort((a, b) => b.extracteurs - a.extracteurs).slice(0, 25)) console.log('   - ' + c.sorte + ' ' + card(c.x, c.y) + ' : ' + fr(c.surface / 1e4, 1) + ' ha, niveau ' + fr(c.niveau / 100) + ' m, ' + c.extracteurs + ' extracteurs sur ' + c.emplacements + ' emplacements (fond median a ' + (c.profMediane != null ? fr(c.profMediane / 100, 1) + ' m' : '?') + ') -> ' + fr(c.q) + ' m3/min');
  const petits = CO.filter((c) => c.sorte !== 'mer' && c.emplacements > 0 && c.extracteurs === 0);
  console.log('   plans d\'eau trop peu profonds partout :', petits.length, '(' + fr(petits.reduce((s, c) => s + c.surface, 0) / 1e4, 1) + ' ha, dont ' + petits.filter((c) => c.sorte === 'riviere').length + ' rivieres)');
  console.log('\n   sources pour l\'optimiseur (plan d\'eau x case de ' + MAILLE / 100 + ' m) :', sources.length, '| ecrit eau-capacite.json en', Math.round((Date.now() - t0) / 1000), 's');
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
