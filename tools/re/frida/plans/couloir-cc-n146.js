// Pose du couloir est (hologramme « couloir-est », couloir-cc-n146-plan.js ; utilisateur, 02/12/2026 : « go pour tout ») : seule
// la ligne de charbon compacte de N146 (cc:S207E187>N146E267, 43,2 /min) est posee, a l'etage 1 d'une pile dont les
// colonnes suivent l'hologramme (rampe de 12 % au plus) ; les autres lignes du plan s'empileront au-dessus.
//  - piquage : repartiteur intelligent sur la ligne de compacte du couloir sud (pile 2, troncon c11 > c12, 8 m apres c11,
//    126 m) ; tout droit (S222, S181, puis le broyeur de S222) en « tout », sortie laterale est-nord-est (N146) en « tout »
//    aussi : la ligne du couloir sud finit au broyeur et ne refoule jamais, une sortie en trop-plein ne recevrait rien ; la
//    branche de N146 prend sa part en se remplissant puis refoule (export de la tour de 8 ~480 /min, S181 + S222 86,4) ;
//  - piles cc-n146-1..n (layouts/pile-cc-n146-<k>.json, enchainees) : colonnes aux noeuds du trace de l'hologramme,
//    virages de plus de 40 deg arrondis (arc de 30 m, 40 deg au plus par colonne), une colonne tous les 50 m au plus ; pied
//    de chaque colonne = palier le plus haut de l'hologramme a moins de 30 m ;
//  - arrivee : derniere colonne dans l'epine de N146 (u -130, v 0, 130 m), relais « cc fin » (u -109, v 3, 130 m, sortie
//    au nord) -> tete du compacte de l'acier (arrivee 1, entree sud, 19 m au nord).
// Phases : plan | piquage | relais | piles [k...] | verifie [--dry]. Etat : couloir-cc-n146-state.json (non versionne).
// Etiquettes : module:couloir-cc-n146, circuit:cc-n146, ligne:cc:S207E187>N146E267.
'use strict';
const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');
const client = require('./client');
const { call, short, etiquettes } = client;
const { poseur, REC } = require('./pose-lib');
const PL = require('./couloir-cc-n146-plan');

const DRY = process.argv.includes('--dry');
const P = poseur({ fichier: path.join(__dirname, 'couloir-cc-n146-state.json'), dry: DRY, nom: 'couloir est', appel: call });
const TAG = 'module:couloir-cc-n146', CIRC = 'circuit:cc-n146', LIGNE = 'cc:S207E187>N146E267', ID = 'cc-n146';
const AIR = { ignore: ['FGCDInvalidFloor'] };
const SMART = 'Recipe_ConveyorAttachmentSplitterSmart_C';
const lay = (k) => path.join(__dirname, 'layouts', 'pile-cc-n146-' + k + '.json');
const lire = (f) => JSON.parse(fs.readFileSync(path.join(__dirname, f), 'utf8'));
const PAS = 5000, RAYON = 3000, VIRAGE = 40, PAR_PILE = 30;
// depart : coin c11 de la pile 2 du couloir sud ; arrivee : tete du compacte de l'acier de N146
const SUD2 = 'pile-couloir-sud-2', C11 = 11;
const TETE = () => lire('n146-poutres-acier-pile-state.json').parts['arrivee 1 pile 1'];
const FIN = { ...PL.N146(-109, 3), z: 13000 }, DERNIERE = { ...PL.N146(-130, 0), base: 12700 };

// --- geometrie : colonnes le long du trace de l'hologramme ----------------------------------------------------------
async function geometrie() {
  process.env.TRACER_AGENT = process.env.TRACER_AGENT || 'geo';
  const geo = require('./geo-agent');
  const { paliers } = require('./couloir-lib');
  const { T, P: PA } = await paliers(geo, PL.W, PL.LIGNES, PL.ZMIN, { pente: PL.PENTE });
  const base = []; for (const p of PA) for (const j of p.t) base[j] = p.base;
  const TR = T.map((t, j) => ({ a: t.a, b: t.b, base: base[j] })).filter((t) => Math.hypot(t.b.x - t.a.x, t.b.y - t.a.y) > 100);
  const dSeg = (p, a, b) => { const vx = b.x - a.x, vy = b.y - a.y, l2 = vx * vx + vy * vy || 1, f = Math.max(0, Math.min(1, ((p.x - a.x) * vx + (p.y - a.y) * vy) / l2)); return Math.hypot(p.x - a.x - f * vx, p.y - a.y - f * vy); };
  const baseAt = (p) => { let b = -Infinity, best = Infinity, bb = null; for (const t of TR) { const d = dSeg(p, t.a, t.b); if (d < 3000) b = Math.max(b, t.base); if (d < best) { best = d; bb = t.base; } } return (b > -Infinity ? b : bb) * 100; };
  // trace : noeuds de l'hologramme sans le repartiteur (depart) ni la tete (arrivee), derniere colonne dans l'epine
  const Q = [PL.W[0], ...PL.W.slice(1, -2), DERNIERE].map((p) => ({ x: p.x, y: p.y }));
  // virages arrondis : arc de RAYON tangent aux deux troncons, VIRAGE deg au plus entre deux colonnes
  const pts = [Q[0]];
  for (let i = 1; i < Q.length - 1; i++) {
    const a = Q[i - 1], c = Q[i], b = Q[i + 1];
    const d0 = { x: c.x - a.x, y: c.y - a.y }, l0 = Math.hypot(d0.x, d0.y), d1 = { x: b.x - c.x, y: b.y - c.y }, l1 = Math.hypot(d1.x, d1.y);
    const u0 = { x: d0.x / l0, y: d0.y / l0 }, u1 = { x: d1.x / l1, y: d1.y / l1 };
    const cr = u0.x * u1.y - u0.y * u1.x, th = Math.acos(Math.max(-1, Math.min(1, u0.x * u1.x + u0.y * u1.y)));
    if ((th * 180) / Math.PI <= VIRAGE) { pts.push(c); continue; }
    let R = RAYON, t = R * Math.tan(th / 2);
    const tmax = 0.45 * Math.min(l0, l1); if (t > tmax) { t = tmax; R = t / Math.tan(th / 2); }
    const p0 = { x: c.x - u0.x * t, y: c.y - u0.y * t }, s = Math.sign(cr) || 1;
    const ctr = { x: p0.x - s * u0.y * R, y: p0.y + s * u0.x * R }, a0 = Math.atan2(p0.y - ctr.y, p0.x - ctr.x);
    const k = Math.ceil((th * 180) / Math.PI / VIRAGE);
    for (let m = 0; m <= k; m++) { const ang = a0 + (s * th * m) / k; pts.push({ x: ctr.x + R * Math.cos(ang), y: ctr.y + R * Math.sin(ang) }); }
  }
  pts.push(Q[Q.length - 1]);
  // colonnes : premiere 15 m apres le repartiteur, puis tous les PAS au plus
  const cols = [];
  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1], b = pts[i], L = Math.hypot(b.x - a.x, b.y - a.y);
    if (L < 1) continue;
    if (i === 1) { const u = { x: (b.x - a.x) / L, y: (b.y - a.y) / L }, s0 = { x: a.x + u.x * 1500, y: a.y + u.y * 1500 }, L2 = L - 1500, n = Math.max(1, Math.ceil(L2 / PAS)); for (let m = 0; m <= n; m++) cols.push({ x: s0.x + ((b.x - s0.x) * m) / n, y: s0.y + ((b.y - s0.y) * m) / n }); continue; }
    const n = Math.max(1, Math.ceil(L / PAS));
    for (let m = 1; m <= n; m++) cols.push({ x: a.x + ((b.x - a.x) * m) / n, y: a.y + ((b.y - a.y) * m) / n });
  }
  const C = cols.map((c, i) => ({ x: Math.round(c.x), y: Math.round(c.y), base: i === cols.length - 1 ? DERNIERE.base : Math.round(baseAt(c)) }));
  C[0].base = 12300; // etage 1 a 126 m, hauteur du compacte du couloir sud
  // lissage : dans les virages arrondis les colonnes sont a 15-20 m, une marche de 6 m de la rampe y faisait 0,30 a 0,45 ;
  // pente limitee a 15 % par portee en remontant la colonne la plus basse (jamais sous le pied de l'hologramme), bouts fixes
  for (let it = 0; it < 500; it++) {
    let ch = false;
    for (let i = 1; i < C.length; i++) {
      const d = Math.hypot(C[i].x - C[i - 1].x, C[i].y - C[i - 1].y), m = Math.round(0.15 * d);
      if (C[i].base < C[i - 1].base - m && i !== C.length - 1) { C[i].base = C[i - 1].base - m; ch = true; }
      if (C[i - 1].base < C[i].base - m && i - 1 !== 0) { C[i - 1].base = C[i].base - m; ch = true; }
    }
    if (!ch) break;
  }
  return C;
}

// --- piquage sur le couloir sud ---------------------------------------------------------------------------------------
async function convoyeurDe(fichierEtat, ligne, c) {
  for (const b of lire(fichierEtat).lignes[ligne] || []) {
    const i0 = (await call('connections', b)).find((x) => x.name === 'ConveyorAny0');
    if (i0 && Math.hypot(i0.location.x - c.x, i0.location.y - c.y) < 300) return b;
  }
  return null;
}
async function majCoupe(fichierEtat, ligne, vieux, piece) {
  const f = path.join(__dirname, fichierEtat), s = JSON.parse(fs.readFileSync(f, 'utf8')), L = s.lignes[ligne], i = L.indexOf(vieux);
  if (i < 0) return;
  const cs = await call('connections', piece), PRE = vieux.slice(0, vieux.lastIndexOf('.') + 1);
  const id = (t) => PRE + /Build_\w+?_C_\d+/.exec(String(t))[0];
  const a = cs.find((c) => c.direction === 'input' && c.connected), b = cs.find((c) => c.name === 'Output1' && c.connected);
  if (!a || !b) { console.log('   etat de ' + fichierEtat + ' non mis a jour (moities introuvables)'); return; }
  L.splice(i, 1, id(a.to), id(b.to));
  fs.writeFileSync(f, JSON.stringify(s, null, 1));
  console.log('   etat de ' + fichierEtat + ' : troncon coupe remplace par ses deux moities');
}

// zone chargee le temps d'une pose loin du joueur (sources de streaming retirees ensuite)
const Tr = require('./tracer');
const enZone = async (box, f) => { const src = DRY ? [] : await Tr.loadArea(box); if (src.length) await new Promise((r) => setTimeout(r, 15000)); try { return await f(); } finally { if (src.length) await call('streamingSourceRemove', src); } };
const boite = (pts, m = 6000) => ({ x0: Math.min(...pts.map((p) => p.x)) - m, y0: Math.min(...pts.map((p) => p.y)) - m, x1: Math.max(...pts.map((p) => p.x)) + m, y1: Math.max(...pts.map((p) => p.y)) + m });
const pile = (k, phase) => {
  const env = Object.assign({}, process.env, { FG_ETIQUETTES: [TAG, CIRC, 'role:pile'].join(','), TRACER_AGENT: process.env.TRACER_AGENT || 'geo' });
  const args = [path.join(__dirname, 'pile-convoyeurs.js'), lay(k), phase].concat(phase === 'convoyeurs' ? ['--ligne', ID] : [], DRY && !['axe', 'verifie'].includes(phase) ? ['--dry'] : []);
  let out;
  try { out = execFileSync(process.execPath, args, { cwd: __dirname, encoding: 'utf8', maxBuffer: 64 << 20, env }); }
  catch (e) { out = String(e.stdout || '') + String(e.stderr || ''); if (!(e.status === 9 && !/ECHEC|ERREUR|Error/.test(out))) { console.log(out.split('\n').filter((l) => l.trim()).slice(-8).join('\n')); throw new Error('pile cc-n146-' + k + ' ' + phase); } }
  return out;
};
const nPiles = () => { let k = 1; while (fs.existsSync(lay(k))) k++; return k - 1; };
const sortieVers = async (a, vers) => {
  const p = (await call('pose', a)).location, d = { x: vers.x - p.x, y: vers.y - p.y };
  const cs = (await call('connections', a)).filter((c) => c.direction === 'output' && c.name !== 'Output1').sort((u, w) => (w.normal.x * d.x + w.normal.y * d.y) - (u.normal.x * d.x + u.normal.y * d.y));
  return cs[0];
};
const entreeVers = async (a, vers) => {
  const p = (await call('pose', a)).location, d = { x: vers.x - p.x, y: vers.y - p.y };
  const cs = (await call('connections', a)).filter((c) => c.direction === 'input' && !c.connected).sort((u, w) => (w.normal.x * d.x + w.normal.y * d.y) - (u.normal.x * d.x + u.normal.y * d.y));
  return cs[0];
};

const PH = {
  // plans de pile : colonnes de la geometrie, decoupees en piles de PAR_PILE colonnes au plus, enchainees
  async plan() {
    const C = await geometrie();
    let pente = 0; for (let i = 1; i < C.length; i++) pente = Math.max(pente, Math.abs(C[i].base - C[i - 1].base) / Math.hypot(C[i].x - C[i - 1].x, C[i].y - C[i - 1].y));
    let portee = 0; for (let i = 1; i < C.length; i++) portee = Math.max(portee, Math.hypot(C[i].x - C[i - 1].x, C[i].y - C[i - 1].y) / 100);
    const n = Math.ceil(C.length / PAR_PILE);
    const SI = P.st.actors['cc SI'], fin = P.st.actors['cc fin'];
    const de = SI ? await (async () => { const o = await sortieVers(SI, C[0]); return short(SI) + '.' + o.name; })() : null;
    const a = fin ? await (async () => { const e = await entreeVers(fin, C[C.length - 1]); return e ? short(fin) + '.' + e.name : null; })() : null;
    for (let k = 1; k <= n; k++) {
      const cols = C.slice((k - 1) * PAR_PILE, k * PAR_PILE);
      // reprise : bouts deja raccordes gardes du plan ecrit
      const old = fs.existsSync(lay(k)) ? (JSON.parse(fs.readFileSync(lay(k), 'utf8')).lignes || [])[0] : null;
      const ligne = { id: ID, etage: 1, entree: 0, sortie: cols.length - 1, de: k === 1 ? (de || (old && old.de) || null) : 'pile:pile-cc-n146-' + (k - 1) + '.json',
        a: k === n ? (a || (old && old.a) || null) : 'pile:pile-cc-n146-' + (k + 1) + '.json', plan: [LIGNE] };
      fs.writeFileSync(lay(k), JSON.stringify({ nom: 'cc-n146-' + k, colonnes: cols, lignes: [ligne] }, null, 1) + '\n');
    }
    console.log('couloir est :', C.length, 'colonnes,', n, 'piles | portee max', portee.toFixed(1), 'm | pente max', pente.toFixed(2), '| pieds', Math.min(...C.map((c) => c.base)) / 100, 'a', Math.max(...C.map((c) => c.base)) / 100, 'm');
    for (let k = 1; k <= n; k++) { const L = JSON.parse(fs.readFileSync(lay(k), 'utf8')); console.log('  pile-cc-n146-' + k + '.json', L.colonnes.length, 'colonnes |', L.lignes[0].de, '->', L.lignes[0].a); }
  },
  // repartiteur intelligent sur la ligne de compacte du couloir sud, 8 m apres c11 ; regles « tout » / « tout »
  async piquage() {
    etiquettes(TAG, CIRC, 'role:piquage', 'ligne:' + LIGNE);
    const L2 = JSON.parse(fs.readFileSync(path.join(__dirname, 'layouts', SUD2 + '.json'), 'utf8')).colonnes, c11 = L2[C11], c12 = L2[C11 + 1];
    const d = { x: c12.x - c11.x, y: c12.y - c11.y }, Ld = Math.hypot(d.x, d.y);
    const at = { x: Math.round(c11.x + (d.x / Ld) * 800), y: Math.round(c11.y + (d.y / Ld) * 800), z: c11.base + 300 };
    await enZone(boite([c11, c12]), async () => {
      let SI = P.st.actors['cc SI'];
      if (!SI) {
        const belt = await convoyeurDe(SUD2 + '-state.json', 'cc', c11);
        if (!belt) throw new Error('couloir sud pile 2 : troncon cc c11 > c12 introuvable');
        const vise = { x: at.x, y: at.y, z: at.z + 300 };
        const pre = await call('buildAim', SMART, vise, at, { onActor: belt, dryRun: true });
        console.log('cc SI'.padEnd(44), 'essai', JSON.stringify(pre.blocking || []), short(belt));
        if (DRY) return;
        const r = await call('buildAim', SMART, vise, at, { onActor: belt });
        if (!r.built) throw new Error('cc SI non construit ' + JSON.stringify(r).slice(0, 200));
        SI = P.st.actors['cc SI'] = r.actor; P.save();
        console.log('cc SI'.padEnd(44), 'construit', short(SI));
        await majCoupe(SUD2 + '-state.json', 'cc', belt, SI);
      }
      if (!P.st.links['cc SI regles']) {
        const C0 = JSON.parse(fs.readFileSync(lay(1), 'utf8')).colonnes[0];
        const o = await sortieVers(SI, C0), idx = { Output1: 0, Output2: 1, Output3: 2 };
        const r = await call('smartRules', SI, [{ item: 'any', output: 0 }, { item: 'any', output: idx[o.name] }]);
        P.st.links['cc SI regles'] = true; P.save();
        console.log('cc SI regles'.padEnd(44), o.name, 'vers (' + o.normal.x.toFixed(2) + ' ; ' + o.normal.y.toFixed(2) + ')', JSON.stringify(r.rules || r).slice(0, 120));
      }
    });
  },
  // relais d'arrivee dans l'epine de N146 et convoyeur droit jusqu'a l'entree sud de la tete
  async relais() {
    etiquettes(TAG, CIRC, 'role:arrivee', 'ligne:' + LIGNE);
    await enZone(boite([FIN]), async () => {
      const R = await P.build('cc fin', REC.merger, FIN, -90, AIR);
      if (!DRY) await P.link('cc fin > tete', REC.belt, R, 'Output1', TETE(), 'Input1');
    });
  },
  // piles : axe (controle), poteaux, convoyeurs de la ligne, zone chargee pile par pile
  // node couloir-cc-n146.js piles [k...] [colonnes|convoyeurs] : piles enchainees, donc tous les poteaux d'abord (le dernier
  // troncon d'une pile s'accroche a la colonne d'entree de la suivante), puis les convoyeurs dans l'ordre
  async piles() {
    const n = nPiles(), args = process.argv.slice(3), ks = args.filter((x) => /^\d+$/.test(x)).map(Number);
    const passes = args.includes('colonnes') ? ['colonnes'] : args.includes('convoyeurs') ? ['convoyeurs'] : ['colonnes', 'convoyeurs'];
    for (const passe of passes) for (let k = 1; k <= n; k++) {
      if (ks.length && !ks.includes(k)) continue;
      const L = JSON.parse(fs.readFileSync(lay(k), 'utf8'));
      await enZone(boite(L.colonnes), async () => {
        if (passe === 'colonnes') {
          const ax = pile(k, 'axe');
          console.log(('cc-n146-' + k + ' axe').padEnd(28), ax.split('\n').filter((l) => /COLONNE|VERS|TROP|CROISEMENT|probleme|libre/.test(l)).slice(0, 8).join('\n' + ' '.repeat(29)));
          if (DRY) return;
          const co = pile(k, 'colonnes');
          console.log(('cc-n146-' + k + ' colonnes').padEnd(28), co.split('\n').filter((l) => /NON|posees/.test(l)).slice(-3).join(' / '));
        } else if (!DRY) {
          const cv = pile(k, 'convoyeurs');
          console.log(('cc-n146-' + k + ' convoyeurs').padEnd(28), cv.split('\n').filter((l) => /NON|refuse/.test(l)).slice(0, 3).join(' / ') || 'ok');
        }
      });
    }
  },
  async verifie() {
    for (let k = 1; k <= nPiles(); k++) console.log(('cc-n146-' + k).padEnd(20), pile(k, 'verifie').split('\n').filter((l) => l.includes(ID)).slice(-1)[0] || '?');
  },
};

const ph = process.argv[2];
if (!PH[ph]) { console.error('usage : node couloir-cc-n146.js <' + Object.keys(PH).join('|') + '> [k...] [--dry]'); process.exit(2); }
PH[ph]().then(async () => { if (DRY) await P.controle(); process.exit(0); }).catch((e) => { console.error('ECHEC', e.message); process.exit(1); });
