// Convoyeurs des mines g1-g9 aux tampons du terminus g (gare S150 O169 en l'air a 172,7 m ; utilisateur, 05/11/2026 :
// « go, on fait les convoyeurs des mines »). Quais : q1 fer (g3 + g4, purs), q2 cuivre (g1 pur ; g7 + g8 impurs reunis
// par un fusionneur), q3 soufre (g5 pur, foreuse deja posee ; g9 normal) ; 2 lignes Mk6 par tampon (Input0 a 173,7 m,
// Input1 a 177,7 m). Sous les tampons, le sol est a 122-126 m (fer), 102 m (cuivre), 33 m (soufre).
//  - fer et cuivre, ligne au sol puis montee (montage de convoyeurs-ici.js, sans bande de fondations) : relais en l'air
//    6 m devant l'entree, decale de 3 m de cote (les deux entrees d'un tampon sont superposees : leurs ascenseurs ne
//    tiennent pas dans la meme colonne), convoyeur court jusqu'a l'entree, colonnes d'ascenseurs de 47 m au plus vers
//    l'exterieur (4 m entre colonnes, pieds tournes vers l'exterieur), pied 1 m au-dessus du sol ; foreuse posee et
//    orientee par le chemin jusqu'au pied (foreuses.js --ligne-vers), ligne posee par beltline.js ;
//  - soufre, ligne en l'air a la hauteur de l'entree (tracer.js --aerien : montee a la foreuse, relais en l'air) : g5 est a
//    127 m, g9 a 87 m, au lieu de remonter 140 m depuis le ravin ;
//  - cuivre : sous le tampon q2, une corniche etroite a 102 m entre une falaise (est, nord) et le replat a 124 m des
//    lignes de fer (sud, ouest) : pieds d'ascenseur sans approche (05/11/2026, ascenseurs demontes, relais et convoyeurs
//    courts gardes). g7 + g8 : fusionneur au sol entre les deux gisements (plateau nord a 161 m), une ligne par foreuse
//    jusqu'a lui, puis ligne en l'air jusqu'au relais de q2 Input1 ; g1 : ligne au sol jusqu'a un relais pose sur le replat
//    (banc, a l'ecart des lignes de fer), puis ligne en l'air jusqu'au relais de q2 Input0 (48 m a monter).
// node convoyeurs-g.js <ligne|tout> haut|foreuse|trace|pose|tout [--dry]
'use strict';
const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');
const { call, short } = require('./client');

const P = '/Game/FactoryGame/Map/GameLevel01/Persistent_Level.Persistent_Level:PersistentLevel.';
const DRY = process.argv.includes('--dry');
const tampons = JSON.parse(fs.readFileSync(path.join(__dirname, 'terminus-g-tampons-state.json'), 'utf8')).conteneurs;
const BELT = 'Recipe_ConveyorBeltMk6_C', LIFT = 'Recipe_ConveyorLiftMk6_C', MERGER = 'Recipe_ConveyorAttachmentMerger_C';
const LMAX = 4700; // ascenseur le plus haut (jeu : 48 m, 47 dans les scripts de chantier)
// mode : sol (haut + foreuse + pose) | air (foreuse posee ou existante, trace en l'air) | fusion (foreuse -> fusionneur)
// cote : decalage du relais (-1 / +1 = 3 m d'un cote ou de l'autre de l'entree) ; gisement : BP_ResourceNode<...>
const LIGNES = {
  fe4: { mode: 'sol', gisement: '81', tampon: 'q1-fer', entree: 'Input0', cote: -1 },
  fe3: { mode: 'sol', gisement: '80', tampon: 'q1-fer', entree: 'Input1', cote: 1 },
  // banc : relais au sol du replat, repere de la gare (u, v en m), sortie vers le relais de l'entree
  // (30, 66) : coin est du replat (sol 124 m), a ~20 m des lignes de fer g3 (6, 63) et g4 (24, 53) ; 33 m du relais ;
  // cap -50 (sortie vers +u de la gare, au-dessus de la corniche) : entree vers -u, sur le replat (tournee vers le relais
  // de l'entree, elle regardait la falaise de l'est : 52 m plus bas a 12 m)
  cu1: { mode: 'banc', gisement: '83', banc: [30, 66, -50], tampon: 'q2-cuivre', entree: 'Input0', cote: -1 },
  cu78: { mode: 'air', depuis: 'fusion cuivre', tampon: 'q2-cuivre', entree: 'Input1', cote: 1 },
  cu7: { mode: 'fusion', gisement: '83_UAID_40B076DF2F79FFE101_1122581639', vers: 'Input3' },
  cu8: { mode: 'fusion', gisement: '83_UAID_40B076DF2F79FBE101_1618730935', vers: 'Input2' },
  so5: { mode: 'air', foreuse: 'Build_MinerMk3_C_2145177586', tampon: 'q3-soufre', entree: 'Input0' },
  // g9 sous un toit de roche (colonne de montee sur surplomb a toute altitude) : ligne au sol jusqu'a un relais dans la
  // plaine a decouvert du sud-ouest (-112 000 ; 100 000, sol ~45 m), sortie vers la gare (cap 142), puis ligne en l'air
  // relais au pied d'une falaise de 45 m a l'est (carte du 05/11/2026) : entree tournee vers le nord (plaine en pente
  // douce ; tournee vers le nord-est, elle regardait la falaise : 1,8 puis 7,4 m de montee sur 6 m), sortie vers le sud
  so9: { mode: 'banc', gisement: '71_736', foreuse: 'Build_MinerMk3_C_2147326854', banc: [753, 114, 90, 400], tampon: 'q3-soufre', entree: 'Input1' },
};
// fusionneur du cuivre g7 + g8 : entre les deux gisements (161 et 162,5 m), sortie vers la gare (sud)
const FUSION = { x: -158170, y: 111700, cap: 90 };
// repere de la gare (railplan terminus-g : origine = sortie de la gare, axe 310)
const GO = { x: -169138, y: 150405 }, GU = { x: 0.642788, y: -0.766044 }, GV = { x: 0.766044, y: 0.642788 };
const gare = (u, v) => ({ x: Math.round(GO.x + 100 * (u * GU.x + v * GV.x)), y: Math.round(GO.y + 100 * (u * GU.y + v * GV.y)) });
const SF = path.join(__dirname, 'convoyeurs-g-state.json');
const st = fs.existsSync(SF) ? JSON.parse(fs.readFileSync(SF, 'utf8')) : {};
const save = () => { if (!DRY) fs.writeFileSync(SF, JSON.stringify(st, null, 1)); };
const node = (args) => execFileSync(process.execPath, args, { cwd: __dirname, encoding: 'utf8', maxBuffer: 1 << 26, env: Object.assign({}, process.env, { FG_ETIQUETTES: 'circuit:terminus-g' }) });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const freeEnd = async (a) => (await call('connections', a)).filter((c) => !c.connected && /ConveyorAny/.test(c.name)).reduce((x, y) => (x && x.location.z < y.location.z ? x : y), null);
const ground = async (pts) => (await call('reliefPoints', pts, 40000, -5000)).z;

const PH = {
  // relais en l'air, convoyeur court, colonnes d'ascenseurs jusqu'au sol (montee : la ligne arrive au pied)
  // banc : pied en l'air a la hauteur de la sortie du relais du banc (au-dessus de la corniche), relie a lui par un
  // convoyeur sans poteau (la ligne en l'air ne passait pas : demi-tour de 25 m apres ses 8 m droits de depart)
  async haut(k, L) {
    if (L.mode !== 'sol' && L.mode !== 'banc') return;
    const s = (st[k] = st[k] || {});
    const box = tampons[L.tampon];
    const inp = (await call('connections', box)).find((c) => c.name === L.entree);
    const n = { x: inp.normal.x, y: inp.normal.y }, sd = { x: -n.y, y: n.x };
    const at = (d, z) => ({ x: Math.round(inp.location.x + n.x * d + sd.x * L.cote * 300), y: Math.round(inp.location.y + n.y * d + sd.y * L.cote * 300), z });
    const zTop = Math.round(inp.location.z);
    if (!s.relais) {
      const yaw = Math.round((Math.atan2(-n.y, -n.x) * 180) / Math.PI); // sortie du relais vers l'entree
      const r = await call('build', MERGER, at(600, zTop), yaw, { ignore: ['FGCDInvalidFloor'], dryRun: DRY });
      console.log(k, 'relais', JSON.stringify(at(600, zTop)), r.built ? short(r.actor) : DRY ? 'essai' : 'NON', JSON.stringify(r.blocking || []));
      if (!r.built) { if (!DRY) throw new Error(k + ' : relais non construit'); return; }
      s.relais = r.actor; save();
    }
    if (!s.court) {
      const r = await call('belt', BELT, s.relais, 'Output1', { path: box, name: L.entree }, {});
      if (!r.built) throw new Error(k + ' : convoyeur court non construit ' + JSON.stringify(r.blocking || r));
      s.court = r.actor; save();
      console.log(k, 'convoyeur court', short(r.actor));
    }
    // colonnes : nombre et hauteurs d'apres le sol sous la derniere et 5 m au-dela (point d'approche du pied)
    let cols = null;
    const bancOut = L.mode === 'banc' && s.banc ? (await call('connections', s.banc)).find((c) => c.name === 'Output1') : null;
    if (L.mode === 'banc' && !bancOut) throw new Error(k + ' : relais du banc pas encore pose (phase foreuse)');
    for (let m = 1; m <= 4 && !cols; m++) {
      const last = at(600 + 400 * m, 0), beyond = at(600 + 400 * m + 500, 0);
      const g = bancOut ? bancOut.location.z - 100 : Math.max(...(await ground([last, beyond, { x: last.x + 150, y: last.y }, { x: last.x - 150, y: last.y }, { x: last.x, y: last.y + 150 }, { x: last.x, y: last.y - 150 }])).filter((h) => h != null));
      const foot = Math.round(g + 100), h = zTop - foot;
      if (h > m * LMAX) continue;
      cols = [];
      for (let j = 0; j < m; j++) cols.push(Object.assign(at(600 + 400 * (j + 1), 0), { zt: Math.round(zTop - (j * h) / m), zb: Math.round(zTop - ((j + 1) * h) / m) }));
    }
    if (!cols) throw new Error(k + ' : plus de 4 colonnes');
    console.log(k, cols.length + ' colonne(s) : ' + cols.map((c) => (c.zt / 100).toFixed(1) + ' -> ' + (c.zb / 100).toFixed(1)).join(', '));
    if (DRY) return;
    s.lifts = s.lifts || [];
    for (let j = s.lifts.length; j < cols.length; j++) {
      const c = cols[j];
      const start = j ? { path: s.lifts[j - 1], name: (await freeEnd(s.lifts[j - 1])).name } : { path: s.relais, name: 'Input1' };
      let ok = null;
      const why = [];
      for (const scroll of [180, 0, 90, 270]) {
        let r;
        try { r = await call('belt', LIFT, start.path, start.name, { x: c.x, y: c.y, z: c.zb }, { endZ: c.zb, snapTolerance: j ? 1000 : 400, endScroll: scroll }); } catch (e) { why.push(scroll + ' : ' + e.message.slice(0, 120)); continue; }
        if (!r.built) { why.push(scroll + ' : ' + JSON.stringify(r.blocking || r).slice(0, 120)); continue; }
        const f = await freeEnd(r.actor), p = (await call('pose', r.actor)).location;
        const dot = f.normal.x * n.x + f.normal.y * n.y, off = Math.hypot(p.x - c.x, p.y - c.y);
        if (dot >= 0.9 && off < 200) { ok = r.actor; break; }
        why.push(scroll + ' : pied a ' + dot.toFixed(2) + ', colonne a ' + Math.round(off) + ' uu');
        await call('dismantle', r.actor, true);
        await sleep(1500);
      }
      if (!ok) throw new Error(k + ' : ascenseur ' + (j + 1) + ' non pose (' + why.join(' ; ') + ')');
      s.lifts.push(ok); save();
      console.log(k, 'ascenseur ' + (j + 1) + '/' + cols.length, short(ok));
    }
    const f = await freeEnd(s.lifts[s.lifts.length - 1]);
    s.pied = { path: s.lifts[s.lifts.length - 1], name: f.name, z: Math.round(f.location.z) }; save();
    console.log(k, 'pied', short(s.pied.path) + '.' + s.pied.name, (s.pied.z / 100).toFixed(1) + ' m');
    if (L.mode === 'banc' && !s.liaison) {
      const r = await call('belt', BELT, s.banc, 'Output1', { path: s.pied.path, name: s.pied.name }, {});
      if (!r.built) throw new Error(k + ' : convoyeur banc -> pied non construit ' + JSON.stringify(r.blocking || r).slice(0, 200));
      s.liaison = r.actor; save();
      console.log(k, 'convoyeur banc -> pied', short(r.actor));
    }
  },
  // foreuse orientee par le chemin (sol, fusion, banc) ou posee a un cap donne (air) ; fusionneurs du cuivre (g7 + g8,
  // banc de g1)
  async foreuse(k, L) {
    const s = (st[k] = st[k] || {});
    if (L.depuis === 'fusion cuivre') {
      if (!st.fusion) {
        const g = (await ground([FUSION]))[0];
        const r = await call('build', MERGER, { x: FUSION.x, y: FUSION.y, z: Math.round(g + 150) }, FUSION.cap, { ignore: ['FGCDInvalidFloor'], dryRun: DRY });
        console.log('fusionneur cuivre', r.built ? short(r.actor) : DRY ? 'essai' : 'NON', JSON.stringify(r.blocking || []));
        if (r.built) { st.fusion = r.actor; save(); }
      }
      return;
    }
    if (L.mode === 'banc' && !s.banc) {
      // sortie vers le relais de l'entree (ligne en l'air), entree (arriere) vers la foreuse
      const b = gare(L.banc[0], L.banc[1]), rl = L.banc[2] == null ? (await call('pose', s.relais)).location : null;
      const g = (await ground([b]))[0], yaw = L.banc[2] != null ? L.banc[2] : Math.round((Math.atan2(rl.y - b.y, rl.x - b.x) * 180) / Math.PI);
      const r = await call('build', MERGER, { x: b.x, y: b.y, z: Math.round(g + (L.banc[3] || 150)) }, yaw, { ignore: ['FGCDInvalidFloor'], dryRun: DRY });
      console.log(k, 'relais du banc', JSON.stringify(b), 'sol', (g / 100).toFixed(1), 'cap', yaw, r.built ? short(r.actor) : DRY ? 'essai' : 'NON', JSON.stringify(r.blocking || []));
      if (!r.built) { if (!DRY) throw new Error(k + ' : relais du banc non construit'); return; }
      s.banc = r.actor; save();
    }
    if (L.foreuse || !L.gisement) return;
    if (s.foreuse) return;
    const target = L.mode === 'fusion' ? (st.fusion ? short(st.fusion) + '.' + L.vers : null)
      : L.mode === 'sol' ? (s.pied ? short(s.pied.path) + '.' + s.pied.name : null)
        : L.mode === 'banc' ? (s.banc ? short(s.banc) + '.Input1' : null) : null;
    // --frais : obstacles relus (cache d'une heure du traceur), la ligne posee juste avant en est un
    const args = ['foreuses.js', L.gisement + (L.cap != null ? '@' + L.cap : ''), '--nom', 'terminus-g', '--frais'];
    if (target) args.push('--ligne-vers', target, '--ligne-nom', 'g-' + k);
    else if (L.mode !== 'air') throw new Error(k + ' : arrivee pas encore posee (phase haut, ou fusionneur)');
    if (DRY) args.push('--dry');
    const out = node(args);
    console.log(out.split('\n').filter((l) => /cap|ligne|foreuse|pose|ERREUR|refus/i.test(l)).slice(-8).join('\n'));
    if (!DRY) {
      // etat de foreuses.js : { <gisement>: { foreuse, cap, sortie, ligne } }
      const fst = JSON.parse(fs.readFileSync(path.join(__dirname, 'foreuses-terminus-g-state.json'), 'utf8'));
      const m = fst[L.gisement];
      if (!m || !m.foreuse) throw new Error(k + ' : foreuse absente de foreuses-terminus-g-state.json');
      s.foreuse = m.foreuse;
      if (target) s.ligne = m.ligne || 'traces/g-' + k + '-ligne.json';
      save();
    }
  },
  // lignes en l'air (tracer.js --aerien) : soufre (foreuse -> tampon), cuivre g7 + g8 (fusionneur -> relais de l'entree),
  // cuivre g1 (relais du banc -> relais de l'entree) ; arrivee sur le relais de l'entree quand il existe
  async trace(k, L) {
    const s = (st[k] = st[k] || {});
    if (L.mode !== 'air' && L.mode !== 'banc') return;
    // banc avec foreuse deja posee (g9) : ligne au sol de la foreuse au relais du banc, d'abord
    if (L.mode === 'banc' && L.foreuse && !s.ligne) {
      if (!s.banc) throw new Error(k + ' : pas de relais du banc (phase foreuse)');
      const o = node(['tracer.js', 'convoyeur', '--de', L.foreuse + '.Output0', '--a', short(s.banc) + '.Input1', '--nom', 'g-' + k, '--frais']);
      console.log(o.split('\n').filter((l) => /ligne|ECHEC|grille|abandon/i.test(l)).join('\n'));
      s.ligne = 'traces/g-' + k + '-ligne.json'; save();
    }
    let de;
    if (L.mode === 'banc') { if (!s.banc) throw new Error(k + ' : pas de relais du banc'); de = short(s.banc) + '.Output1'; }
    else if (L.depuis === 'fusion cuivre') { if (!st.fusion) throw new Error(k + ' : pas de fusionneur'); de = short(st.fusion) + '.Output1'; }
    else { const f = L.foreuse ? P + L.foreuse : s.foreuse; if (!f) throw new Error(k + ' : pas de foreuse (phase foreuse)'); de = short(f) + '.Output0'; }
    const a = s.relais ? short(s.relais) + '.Input1' : short(tampons[L.tampon]) + '.' + L.entree;
    const nom = 'g-' + k + (L.mode === 'banc' ? '-air' : '');
    const out = node(['tracer.js', 'convoyeur', '--de', de, '--a', a, '--nom', nom, '--frais', '--aerien']);
    console.log(out.split('\n').filter((l) => /ligne|ECHEC|grille|abandon|aerien|en l'air/i.test(l)).join('\n'));
    s.air = 'traces/' + nom + '-ligne.json'; save();
  },
  // pose : ligne au sol (foreuse -> pied, fusionneur ou banc), puis ligne en l'air
  async pose(k) {
    const s = st[k];
    if (!s || (!s.ligne && !s.air)) { console.log(k, 'pas de ligne'); return; }
    for (const [f, n] of [[s.ligne, 'g-' + k + '-sol'], [s.air, 'g-' + k + '-air']]) {
      if (!f) continue;
      const out = node(['beltline.js', f, DRY ? 'check' : 'build', '--nom', n]);
      console.log(out.trim().split('\n').slice(-5).join('\n'));
    }
    if (!DRY) { s.pose = true; save(); }
  },
};

(async () => {
  const [which, phase] = process.argv.slice(2);
  const keys = which === 'tout' ? Object.keys(LIGNES) : which.split(',');
  for (const k of keys) {
    if (!LIGNES[k]) throw new Error('ligne inconnue : ' + k + ' (' + Object.keys(LIGNES).join(', ') + ')');
    for (const ph of phase === 'tout' ? ['haut', 'foreuse', 'trace', 'pose'] : [phase]) {
      if (!PH[ph]) throw new Error('phase inconnue : ' + ph);
      if (ph === 'pose' && st[k] && st[k].pose) continue;
      console.log('== ' + k + ' ' + ph + (DRY ? ' (essai)' : ''));
      await PH[ph](k, LIGNES[k]);
    }
  }
})().catch((e) => { console.error('ECHEC :', e.message); process.exitCode = 1; });
