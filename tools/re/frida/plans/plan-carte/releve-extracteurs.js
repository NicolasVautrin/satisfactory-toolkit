// Releve en jeu des emplacements d'extracteurs d'eau (utilisateur, 21/11/2026 : « go pour la 2 » : faire juger par le jeu,
// terrain charge, tous les emplacements des plans d'eau proches du plan). Essai du meme jour : la profondeur de la base
// geographique predit mal le verdict du jeu (fond median 3,7 m acceptes / 1,9 m refuses « trop peu profond », aucun seuil
// ne les separe) ; seul le jeu tranche.
//   - emplacements : reseau de 20 m (le meme qu'eau-capacite.js) sur toutes les cases d'eau des lacs et des rivieres du
//     masque (eau-masque.json), et sur la mer a moins de --cote m du rivage et a moins de --rmax m d'un module du plan ;
//   - essai : pose a blanc (buildAim dryRun, visee sur le volume d'eau le plus proche) avec le terrain charge : par des
//     sources de streaming de l'agent, une par groupe d'emplacements a moins de 200 m, par lots de --lot ; pres du joueur
//     (moins de ~1,9 km), sans source. Refus « trop peu profond » ou « pose invalide » : nouvel essai tourne de 90, 180 et
//     270 degres (le jeu sonde le fond 3 m devant l'extracteur) ;
//   - reprise : resultats gardes dans releve-extracteurs.json apres chaque lot ; une relance saute les emplacements faits.
//   node releve-extracteurs.js <nom> [--compter] [--lot 20] [--cote 200] [--rmax 3000]
'use strict';
const fs = require('fs');
const S = __dirname.replace(/\\/g, '/') + '/';
const arg = (n, d) => { const i = process.argv.indexOf('--' + n); return i < 0 ? d : (typeof d === 'number' ? Number(process.argv[i + 1]) : process.argv[i + 1]); };
const NOM = process.argv[2];
if (!NOM || NOM.startsWith('--')) { console.error('usage : node releve-extracteurs.js <nom> [--compter] [--lot 20]'); process.exit(1); }
const lit = (f) => JSON.parse(fs.readFileSync(S + f, 'utf8'));
const LOT = arg('lot', 20), COTE = arg('cote', 200) * 100, RMAX = arg('rmax', 3000) * 100, PAS = 2000, CHARGE = 190000;
const SORTES = [null, 'lac', 'mer', 'riviere'], REC = 'Recipe_WaterPump_C', FIC = S + 'releve-extracteurs.json';
const card = (x, y) => (y <= 0 ? 'N' : 'S') + Math.round(Math.abs(y) / 1000) + ' ' + (x >= 0 ? 'E' : 'O') + Math.round(Math.abs(x) / 1000);

// --- emplacements candidats
const M = lit('eau-masque.json'), C = lit('juge-' + NOM + '-carte.json');
const { W, H, SC, X0, Y0 } = M;
const idx = new Int32Array(W * H).fill(-1); M.cases.forEach((c, k) => { idx[c] = k; });
// distance au rivage (en cases) pour la mer : parcours en largeur depuis les cases de terre, borne a COTE
const LIM = Math.ceil(COTE / SC), dist = new Int16Array(W * H).fill(-1), file = [];
for (let g = 0; g < W * H; g++) if (idx[g] < 0) { dist[g] = 0; file.push(g); }
for (let h = 0; h < file.length; h++) {
  const g = file[h], d = dist[g]; if (d >= LIM) continue;
  const i = g % W, j = (g - i) / W;
  for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const ii = i + a, jj = j + b; if (ii < 0 || jj < 0 || ii >= W || jj >= H) continue; const gg = jj * W + ii; if (dist[gg] < 0) { dist[gg] = d + 1; file.push(gg); } }
}
// modules du plan, en grille de 1 km pour la distance
const gm = new Map(); for (const m of C.modules) { const k = Math.floor(m.x / 100000) + ',' + Math.floor(m.y / 100000); if (!gm.has(k)) gm.set(k, []); gm.get(k).push(m); }
const presModule = (x, y) => { const i0 = Math.floor(x / 100000), j0 = Math.floor(y / 100000), r = Math.ceil(RMAX / 100000); for (let i = i0 - r; i <= i0 + r; i++) for (let j = j0 - r; j <= j0 + r; j++) for (const m of gm.get(i + ',' + j) || []) if (Math.hypot(m.x - x, m.y - y) <= RMAX) return true; return false; };
const cands = [];
const xa = Math.floor(X0 / PAS) * PAS + PAS / 2, ya = Math.floor(Y0 / PAS) * PAS + PAS / 2;
for (let y = ya; y < Y0 + H * SC; y += PAS) for (let x = xa; x < X0 + W * SC; x += PAS) {
  const i = Math.floor((x - X0) / SC), j = Math.floor((y - Y0) / SC); if (i < 0 || j < 0 || i >= W || j >= H) continue;
  const g = j * W + i, k = idx[g]; if (k < 0) continue;
  const sorte = SORTES[M.sortes[k]];
  if (sorte === 'mer' && (dist[g] < 0 || !presModule(x, y))) continue; // mer : bande cotiere pres du plan seulement
  cands.push({ x, y, sorte, niveau: M.niveaux[k] });
}
const parSorte = {}; for (const c of cands) parSorte[c.sorte] = (parSorte[c.sorte] || 0) + 1;
console.log('emplacements a juger :', cands.length, JSON.stringify(parSorte));
if (process.argv.includes('--compter')) {
  const pris = new Set(); let zones = 0;
  for (const t of cands) { if (pris.has(t)) continue; zones++; for (const u of cands) if (!pris.has(u) && Math.hypot(u.x - t.x, u.y - t.y) <= 20000) pris.add(u); }
  console.log('zones de streaming (groupes de 200 m) : ~' + zones + ' ; a ~27 s la zone : ~' + Math.round(zones * 27 / 60) + ' min');
  process.exit(0);
}

const { call } = require('../client.js');
const VOL = lit('volumes-eau.json');
const volumeDe = (x, y) => { let best = null; for (const v of VOL) { const b = v.bounds, L = b.location, a = -(b.rotation ? b.rotation.yaw : 0) * Math.PI / 180, dx = x - L.x, dy = y - L.y, lx = dx * Math.cos(a) - dy * Math.sin(a), ly = dx * Math.sin(a) + dy * Math.cos(a); const hors = Math.hypot(Math.max(b.min.x - lx, 0, lx - b.max.x), Math.max(b.min.y - ly, 0, ly - b.max.y)), aire = (b.max.x - b.min.x) * (b.max.y - b.min.y); if (!best || hors < best.hors || (hors === best.hors && aire < best.aire)) best = { path: v.path, surf: L.z + b.max.z, hors, aire }; } return best; };
const fait = fs.existsSync(FIC) ? lit(FIC) : { points: [] };
const vu = new Set(fait.points.map((p) => p.x + ',' + p.y));
const ecrire = () => fs.writeFileSync(FIC, JSON.stringify({ date: new Date().toISOString(), cote: COTE, rmax: RMAX, points: fait.points }));
(async () => {
  const t0 = Date.now(), pl = (await call('player')).eyes.location;
  const reste = cands.filter((c) => !vu.has(c.x + ',' + c.y));
  console.log('deja juges :', vu.size, '| restent :', reste.length);
  let n = 0;
  const juge = async (t, charge) => {
    const v = volumeDe(t.x, t.y), essais = [];
    let ok = false, rot = null, blocking = [];
    for (const r of [0, 90, 180, 270]) {
      try {
        const res = await call('buildAim', REC, { x: t.x, y: t.y, z: v.surf + 1000 }, { x: t.x, y: t.y, z: v.surf - 85 }, { dryRun: true, onActor: v.path, scrollRotation: r });
        blocking = res.blocking; if (!res.blocking.length) { ok = true; rot = r; break; }
        essais.push(r + ':' + res.blocking.join('+'));
        if (!res.blocking.some((b) => /TooShallow|InvalidPlacement/.test(b))) break; // pas une question d'orientation
      } catch (e) { blocking = ['erreur : ' + String(e.message || e).slice(0, 100)]; break; }
    }
    fait.points.push({ x: t.x, y: t.y, sorte: t.sorte, niveau: t.niveau, ok, rot, blocking: ok ? [] : blocking, essais: ok ? undefined : essais, charge });
    if (++n % 200 === 0) console.log('  ' + n + ' emplacements juges en ' + Math.round((Date.now() - t0) / 1000) + ' s');
  };
  // pres du joueur : terrain deja charge
  for (const t of reste) if (Math.hypot(t.x - pl.x, t.y - pl.y) <= CHARGE) await juge(t, true);
  ecrire();
  // loin : par groupes de 200 m, sources de streaming par lots
  const loin = reste.filter((t) => Math.hypot(t.x - pl.x, t.y - pl.y) > CHARGE), pris = new Set(), groupes = [];
  for (const t of loin) { if (pris.has(t)) continue; const G = loin.filter((u) => !pris.has(u) && Math.hypot(u.x - t.x, u.y - t.y) <= 20000); for (const u of G) pris.add(u); groupes.push({ x: G.reduce((s, u) => s + u.x, 0) / G.length, y: G.reduce((s, u) => s + u.y, 0) / G.length, taches: G }); }
  console.log('loin du joueur :', loin.length, 'emplacements en', groupes.length, 'zones, lots de', LOT);
  for (let k = 0; k < groupes.length; k += LOT) {
    const lot = groupes.slice(k, k + LOT), t1 = Date.now();
    const paths = await call('streamingSourceAdd', lot.map((g) => ({ x: g.x, y: g.y, z: 15000 })));
    try {
      for (;;) {
        const st = (await call('streamingSources')).filter((x) => paths.includes(x.path));
        if (st.length && st.every((x) => x.completed)) break;
        if (Date.now() - t1 > 900000) throw new Error('chargement pas fini apres 15 min');
        await new Promise((r) => setTimeout(r, 1000));
      }
      await new Promise((r) => setTimeout(r, 3000));
      for (const g of lot) for (const t of g.taches) await juge(t, true);
      console.log('  lot ' + (k / LOT + 1) + '/' + Math.ceil(groupes.length / LOT) + ' : ' + paths.length + ' zones en ' + Math.round((Date.now() - t1) / 1000) + ' s | ' + fait.points.length + ' emplacements juges en tout, ' + fait.points.filter((p) => p.ok).length + ' acceptes');
    } catch (e) {
      console.log('  lot ' + (k / LOT + 1) + ' : ' + e.message + ' (emplacements laisses pour une relance)');
    } finally {
      await call('streamingSourceRemove', paths);
      ecrire();
    }
  }
  console.log('sources de streaming restantes :', (await call('streamingSources')).length);
  const P = fait.points, so = {};
  for (const p of P) { const s = so[p.sorte] = so[p.sorte] || { n: 0, ok: 0, rot: 0 }; s.n++; if (p.ok) { s.ok++; if (p.rot) s.rot++; } }
  console.log('\n== RELEVE : ' + P.length + ' emplacements juges, ' + P.filter((p) => p.ok).length + ' acceptes en ' + Math.round((Date.now() - t0) / 60000) + ' min');
  for (const [s, v] of Object.entries(so)) console.log('   ' + s + ' : ' + v.ok + ' / ' + v.n + ' (' + Math.round(100 * v.ok / v.n) + ' %), dont ' + v.rot + ' acceptes seulement tournes');
  const mot = {}; for (const p of P) if (!p.ok) for (const b of p.blocking) mot[b] = (mot[b] || 0) + 1;
  console.log('   refus :', Object.entries(mot).sort((a, b) => b[1] - a[1]).map(([a, b]) => a + ' ' + b).join(' | '));
  console.log('ecrit releve-extracteurs.json');
})().catch((e) => { console.error(e.message || e); ecrire(); process.exit(1); });
