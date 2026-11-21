// Essai de pose des extracteurs d'eau planifies (utilisateur, 21/11/2026 : « t'as vraiment ete voir en jeu si c'est
// faisable ? », « essaye de poser des extracteurs la ou tu les planifies ») : pour chaque source retenue par la passe de
// l'eau (passe-eau-<nom>.json), ses emplacements les plus profonds (eau-capacite.json), autant que d'extracteurs prevus,
// sont essayes en jeu par une pose A BLANC (buildAim dryRun : le jeu place l'hologramme et rend ses disqualificateurs,
// rien n'est construit). Loin du joueur, la visee porte sur le volume d'eau du jeu qui contient le point (opts.onActor,
// references/pieges.md « Extracteur d'eau loin du joueur ») ; le terrain n'y est pas charge (au-dela de ~1,9 km du joueur) :
// le sondage du fond du jeu n'y voit pas le terrain, la pose a blanc ne verifie alors que le volume d'eau et l'emprise.
// --charger (utilisateur, 21/11/2026 : « pose des sources de streaming s'il faut ») : les emplacements loin du joueur sont
// essayes une fois le terrain charge autour d'eux par des sources de streaming de l'agent (une par groupe d'emplacements a
// moins de 200 m, par lots de --lot sources ; attente de la fin du chargement, 3 s pour les collisions, puis retrait) : le
// sondage du fond du jeu voit alors le terrain, comme pres du joueur.
//   node essai-extracteurs.js <nom> [--max n] [--charger] [--lot 20]      (volumes-eau.json : node volumes-eau.js)
'use strict';
const fs = require('fs');
const S = __dirname.replace(/\\/g, '/') + '/';
const { call } = require('../client.js');
const arg = (n, d) => { const i = process.argv.indexOf('--' + n); return i < 0 ? d : (typeof d === 'number' ? Number(process.argv[i + 1]) : process.argv[i + 1]); };
const NOM = process.argv[2];
if (!NOM || NOM.startsWith('--')) { console.error('usage : node essai-extracteurs.js <nom> [--max n]'); process.exit(1); }
const lit = (f) => JSON.parse(fs.readFileSync(S + f, 'utf8'));
const PE = lit('passe-eau-' + NOM + '.json'), CAP = lit('eau-capacite.json'), VOL = lit('volumes-eau.json');
const MAX = arg('max', Infinity), CHARGE = 190000, CHARGER = process.argv.includes('--charger'), LOT = arg('lot', 20); // uu : terrain charge autour du joueur (~1,9 km, references/commandes.md)
const card = (x, y) => (y <= 0 ? 'N' : 'S') + Math.round(Math.abs(y) / 1000) + ' ' + (x >= 0 ? 'E' : 'O') + Math.round(Math.abs(x) / 1000);
const REC = 'Recipe_WaterPump_C';
// volume d'eau a viser : celui dont la boite lue contient (x, y), sinon le plus proche. Les boites lues (bounds) sont plus
// petites que les vrais volumes (controle du 21/11/2026 : 8 points sur 9 « hors volume » d'apres elles acceptes par le jeu,
// jusqu'a 282 m du bord) : c'est le jeu qui tranche (FGCDNeedsWaterVolume s'il n'y a pas d'eau jouable au point vise) ;
// la visee sert seulement a fabriquer un point touche a la surface. Surface = haut de la boite du volume vise.
const volumeDe = (x, y) => {
  let best = null;
  for (const v of VOL) {
    const b = v.bounds, L = b.location, a = -(b.rotation ? b.rotation.yaw : 0) * Math.PI / 180;
    const dx = x - L.x, dy = y - L.y, lx = dx * Math.cos(a) - dy * Math.sin(a), ly = dx * Math.sin(a) + dy * Math.cos(a);
    const hors = Math.hypot(Math.max(b.min.x - lx, 0, lx - b.max.x), Math.max(b.min.y - ly, 0, ly - b.max.y));
    const surf = L.z + b.max.z, aire = (b.max.x - b.min.x) * (b.max.y - b.min.y);
    if (!best || hors < best.hors || (hors === best.hors && aire < best.aire)) best = { path: v.path, surf, aire, hors };
  }
  return best;
};
const srcCap = new Map(CAP.sources.map((s) => [s.cle, s]));
(async () => {
  const pl = (await call('player')).eyes.location;
  const out = [], t0 = Date.now();
  // emplacements a essayer : pour chaque source, les plus profonds, autant que d'extracteurs prevus
  const taches = [];
  for (const so of PE.sources) {
    const c = srcCap.get(so.cle); if (!c) { out.push({ cle: so.cle, erreur: 'source absente de eau-capacite.json' }); continue; }
    for (const [x, y, prof] of c.pts.slice().sort((p, q) => q[2] - p[2]).slice(0, so.extracteurs)) if (taches.length < MAX) taches.push({ so, x, y, prof, loin: Math.hypot(x - pl.x, y - pl.y) > CHARGE });
  }
  let n = 0;
  const essaie = async (t, charge) => {
    const v = volumeDe(t.x, t.y), base = { cle: t.so.cle, sorte: t.so.sorte, x: t.x, y: t.y, prof: t.prof, loin: t.loin, charge: !!charge, volume: v.path.split('.').pop(), horsBoite: Math.round(v.hors / 100) };
    try {
      const r = await call('buildAim', REC, { x: t.x, y: t.y, z: v.surf + 1000 }, { x: t.x, y: t.y, z: v.surf - 85 }, { dryRun: true, onActor: v.path, scrollRotation: 0 });
      out.push({ ...base, surface: v.surf, ok: !r.blocking.length, blocking: r.blocking, disqualifiers: r.disqualifiers, holo: r.hologram && r.hologram.location });
    } catch (e) { out.push({ ...base, ok: false, blocking: ['erreur : ' + String(e.message || e).slice(0, 120)] }); }
    if (++n % 50 === 0) console.log('  ' + n + ' poses a blanc en ' + Math.round((Date.now() - t0) / 1000) + ' s');
  };
  // pres du joueur (et tout, sans --charger) : directement
  for (const t of taches) if (!CHARGER || !t.loin) await essaie(t, !t.loin);
  if (CHARGER) {
    // groupes d'emplacements a moins de 200 m d'un premier emplacement ; une source de streaming au centre de chaque groupe
    const loin = taches.filter((t) => t.loin), pris = new Set(), groupes = [];
    for (const t of loin) {
      if (pris.has(t)) continue;
      const G = loin.filter((u) => !pris.has(u) && Math.hypot(u.x - t.x, u.y - t.y) <= 20000);
      for (const u of G) pris.add(u);
      groupes.push({ x: G.reduce((s_, u) => s_ + u.x, 0) / G.length, y: G.reduce((s_, u) => s_ + u.y, 0) / G.length, taches: G });
    }
    console.log('emplacements loin du joueur :', loin.length, '| groupes (une source de streaming chacun) :', groupes.length, '| lots de', LOT);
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
        console.log('  lot ' + (k / LOT + 1) + ' : ' + paths.length + ' zones chargees en ' + Math.round((Date.now() - t1) / 1000) + ' s');
        for (const g of lot) for (const t of g.taches) await essaie(t, true);
      } catch (e) {
        console.log('  lot ' + (k / LOT + 1) + ' : ' + e.message + ' ; emplacements essayes sans terrain charge');
        for (const g of lot) for (const t of g.taches) await essaie(t, false);
      } finally {
        await call('streamingSourceRemove', paths);
      }
    }
    const restent = (await call('streamingSources')).length;
    console.log('sources de streaming restantes apres retrait :', restent);
  }
  fs.writeFileSync(S + 'essai-extracteurs-' + NOM + '.json', JSON.stringify({ plan: NOM, joueur: pl, date: new Date().toISOString(), essais: out }));
  // rapport
  const E = out.filter((e) => !e.erreur), ok = E.filter((e) => e.ok);
  console.log('\n== POSE A BLANC des extracteurs planifies (plan ' + NOM + ') : ' + E.length + ' essais en ' + Math.round((Date.now() - t0) / 1000) + ' s | acceptes ' + ok.length + ' (' + Math.round(100 * ok.length / Math.max(1, E.length)) + ' %)');
  const ch = E.filter((e) => e.charge || !e.loin), chOk = ch.filter((e) => e.ok);
  console.log('   terrain charge (pres du joueur ou source de streaming : fond verifie par le jeu) : ' + ch.length + ' essais, ' + chOk.length + ' acceptes | sans terrain (fond non verifiable) : ' + (E.length - ch.length) + ' essais, ' + (ok.length - chOk.length) + ' acceptes');
  const motifs = {}; for (const e of E) if (!e.ok) for (const b of e.blocking) motifs[b] = (motifs[b] || 0) + 1;
  console.log('   refus par motif :', Object.entries(motifs).sort((a, b) => b[1] - a[1]).map(([k, v]) => k + ' ' + v).join(' | ') || 'aucun');
  const parSrc = new Map(); for (const e of E) { const k = e.cle; if (!parSrc.has(k)) parSrc.set(k, []); parSrc.get(k).push(e); }
  const mal = [...parSrc.entries()].filter(([, L]) => L.some((e) => !e.ok)).sort((a, b) => b[1].filter((e) => !e.ok).length - a[1].filter((e) => !e.ok).length);
  console.log('   sources avec des refus : ' + mal.length + ' sur ' + parSrc.size);
  for (const [k, L] of mal.slice(0, 30)) { const r = L.filter((e) => !e.ok), m = {}; for (const e of r) for (const b of e.blocking) m[b] = (m[b] || 0) + 1; console.log('   - ' + L[0].sorte + ' ' + card(L[0].x, L[0].y) + ' : ' + r.length + ' refus sur ' + L.length + ' (' + Object.entries(m).map(([a, b]) => a + ' ' + b).join(', ') + ')' + (L[0].loin ? ' [loin]' : '')); }
  console.log('ecrit essai-extracteurs-' + NOM + '.json');
})().catch((e) => { console.error(e.message || e); process.exit(1); });
