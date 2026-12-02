// Outils de pose communs aux scripts de montage (repris de fusee-tour.js, 21/11/2026 : fusee-intrants.js en avait besoin,
// pour ne pas les recopier une troisieme fois) : etat (acteurs, liaisons, cables), pose avec plan releve a blanc,
// liaisons, jonctions debout, pompes en relais sur une colonne droite, lignes de jonctions, et controle du plan releve.
//   const P = require('./pose-lib').poseur({ fichier: <etat.json>, dry: DRY, nom: 'intrants' });
//   P.build(cle, recette, at, cap, opts) ; P.link(cle, recette, de, nomDe, a, nomA, opts) ; P.debout(cle, at, 'NS'|'EO') ...
// A blanc, chaque piece planifiee est designee par 'PLAN:<cle>' et le controle porte sur elles.
'use strict';

const fs = require('fs');
const path = require('path');
const client = require('./client');
const { short } = client;
const SOFT = 'FGCDEncroachingSoftClearance';

const REC = {
  pipe: 'Recipe_PipelineMK2_C', junction: 'Recipe_PipelineJunction_Cross_C', pump1: 'Recipe_PipelinePump_C',
  pump2: 'Recipe_PipelinePumpMk2_C', belt: 'Recipe_ConveyorBeltMk6_C', lift: 'Recipe_ConveyorLiftMk6_C',
  splitter: 'Recipe_ConveyorAttachmentSplitter_C', smart: 'Recipe_ConveyorAttachmentSplitterSmart_C',
  merger: 'Recipe_ConveyorAttachmentMerger_C', pole: 'Recipe_PowerPoleMk3_C',
};
// Jonctions debout (roulis -90) : axe nord-sud (cap -90) 0 sud, 1 nord, 2 haut, 3 bas ; est-ouest (cap 0) 0 ouest,
// 1 est, 2 haut, 3 bas. Jonction a plat (cap 0) : 0 ouest, 1 est, 2 sud, 3 nord.
const DEBOUT = { NS: { S: 'Connection0', N: 'Connection1', H: 'Connection2', B: 'Connection3' }, EO: { O: 'Connection0', E: 'Connection1', H: 'Connection2', B: 'Connection3' } };
// Repartiteurs / fusionneurs : cap 0 -> 2 sud, 3 nord ; cap 180 -> 2 nord, 3 sud ; cap 90 -> 2 ouest, 3 est ; cap -90 -> 2 est, 3 ouest
const SIDE = { 0: { S: 2, N: 3 }, 180: { N: 2, S: 3 }, 90: { W: 2, E: 3 }, '-90': { E: 2, W: 3 } };
const side = (yaw, s) => SIDE[yaw][s];

// appel : fonction d'appel de l'agent (defaut : client.call) ; repere.js en fournit une qui convertit les coordonnees d'un
// repere local tourne (montage pose au cap d'une tour, 26/11/2026) : tout ce qui suit travaille alors dans ce repere
function poseur({ fichier, dry, nom, air = { ignore: ['FGCDInvalidFloor'] }, appel }) {
  const call = appel || client.call;
  const DRY = !!dry;
  const st = fs.existsSync(fichier) ? JSON.parse(fs.readFileSync(fichier, 'utf8')) : {};
  for (const k of ['actors', 'links', 'wires']) st[k] = st[k] || {};
  const save = () => { if (!DRY) fs.writeFileSync(fichier, JSON.stringify(st, null, 1) + '\n'); };
  const PLAN = {}, PLAN_LINKS = [], PLAN_WIRES = [];
  const planRef = (k) => 'PLAN:' + k;
  const isPlan = (p) => typeof p === 'string' && p.startsWith('PLAN:');
  const A = (k) => st.actors[k] || (DRY && PLAN[k] ? planRef(k) : undefined);

  function report(key, r) {
    const what = r.built ? 'construit ' + short(r.actor) : DRY ? (r.blocking && r.blocking.length ? 'REFUSE (essai)' : 'valide (essai)') : 'NON construit';
    console.log(key.padEnd(44), what + (r.blocking && r.blocking.length ? ' BLOQUANT=' + JSON.stringify(r.blocking) : ''));
    if (!DRY && !r.built) throw new Error(key + ' : non construit');
  }
  async function build(key, recipe, at, yaw, opts) {
    if (st.actors[key]) return st.actors[key];
    if (DRY && PLAN[key]) return planRef(key);
    const r = await call('build', recipe, at, yaw, Object.assign({ dryRun: DRY }, air, opts || {}));
    report(key, r);
    if (DRY) { PLAN[key] = { recipe, at, yaw, roll: opts && opts.roll, blocking: r.blocking || [] }; return planRef(key); }
    if (r.built) { st.actors[key] = r.actor; save(); }
    return st.actors[key];
  }
  async function link(key, recipe, from, fromName, to, toName, opts) {
    if (st.links[key]) return st.links[key];
    if (!from || !to) { console.log(key.padEnd(44), 'saute (bout absent)'); return null; }
    if (DRY && (isPlan(from) || isPlan(to))) { PLAN_LINKS.push({ key, recipe, from, fromName, to, toName }); return null; }
    let r = await call('belt', recipe, from, fromName, { path: to, name: toName }, Object.assign({ dryRun: DRY }, opts || {}));
    // degagement souple seul en cause : essai a blanc en l'ignorant, pose si aucun autre refus (module-nuke1.js link ;
    // 30/11/2026, collecte des dechets de S165 : convoyeur R3 5 > 6 refuse pour le seul degagement souple)
    if (!r.built && r.blocking && r.blocking.length === 1 && r.blocking[0] === SOFT) {
      const o = Object.assign({}, opts || {}, { ignore: [...((opts && opts.ignore) || []), SOFT] });
      const t = await call('belt', recipe, from, fromName, { path: to, name: toName }, Object.assign({}, o, { dryRun: true }));
      if (!(t.blocking && t.blocking.length)) { console.log(key.padEnd(44), 'degagement souple seul en cause, accepte'); r = DRY ? t : await call('belt', recipe, from, fromName, { path: to, name: toName }, o); }
    }
    report(key, r);
    if (r.built) {
      if (!r.snapped || r.snapped.some((s) => s === null)) throw new Error(key + ' : bout non accroche ' + JSON.stringify(r.snapped));
      st.links[key] = r.actor; save();
    }
    return st.links[key];
  }
  async function pipePoints(pipe) {
    const pose = await call('pose', pipe);
    const pts = (await call('dump', pipe, 3, 30, ['mSplineData'])).mSplineData;
    const yaw = pose.rotation.yaw * Math.PI / 180, c = Math.cos(yaw), s = Math.sin(yaw), o = pose.location;
    return pts.map((p) => ({ x: o.x + p.Location.X * c - p.Location.Y * s, y: o.y + p.Location.X * s + p.Location.Y * c, z: o.z + p.Location.Z }));
  }
  // jonction debout (axe 'NS' ou 'EO') ; une fois posee, ses connecteurs sont compares a DEBOUT
  async function debout(key, at, axe) {
    if (st.actors[key]) return st.actors[key];
    const a = await build(key, REC.junction, at, axe === 'NS' ? -90 : 0, { roll: -90 });
    if (DRY || !a) return a;
    const cs = await call('connections', a), dir = (n) => cs.find((c) => c.name === n).normal;
    const attendu = axe === 'NS' ? { S: { y: 1 }, N: { y: -1 }, H: { z: 1 }, B: { z: -1 } } : { O: { x: -1 }, E: { x: 1 }, H: { z: 1 }, B: { z: -1 } };
    for (const [k, v] of Object.entries(attendu)) {
      const n = dir(DEBOUT[axe][k]), [c, s] = Object.entries(v)[0];
      if (Math.abs(n[c] - s) > 0.1) throw new Error(key + ' : ' + DEBOUT[axe][k] + ' tourne vers ' + JSON.stringify(n) + ', attendu ' + k);
    }
    return a;
  }
  // pompe au point accepte le plus haut d'un tuyau entre zmin et zmax (partie verticale) ; null si aucun. basse : le
  // point accepte le plus bas (premiere pompe d'une colonne : elle doit rester a portee de la poussee qui arrive, 10 m
  // pour une pompe de gisement, un extracteur ou une machine ; 22/11/2026 : premieres pompes posees au plus haut de leur
  // plage, a -75 m pour un petrole pousse jusqu'a -80 m, colonnes vides)
  async function pompeHaut(key, recipe, pipe, zmin, zmax, basse) {
    // points tous les 25 cm au plus (au pas de 5 % d'un tuyau de 44 m, un seul point tombait dans la fenetre de 3 m de la
    // premiere pompe d'une colonne : tour du lac 367, 22/11/2026)
    const w = await pipePoints(pipe), cand = [];
    for (let i = 0; i < w.length - 1; i++) {
      const n = Math.max(20, Math.ceil(Math.hypot(w[i + 1].x - w[i].x, w[i + 1].y - w[i].y, w[i + 1].z - w[i].z) / 25));
      for (let j = 1; j < n; j++) { const t = j / n; cand.push({ x: w[i].x + (w[i + 1].x - w[i].x) * t, y: w[i].y + (w[i + 1].y - w[i].y) * t, z: w[i].z + (w[i + 1].z - w[i].z) * t }); }
    }
    cand.sort((a, b) => (basse ? a.z - b.z : b.z - a.z));
    for (const p of cand.filter((q) => q.z >= zmin && q.z <= zmax)) {
      const aim = [{ x: p.x, y: p.y + 300, z: p.z + 300 }, p];
      const t = await call('buildAim', recipe, aim[0], aim[1], { dryRun: true, onActor: pipe });
      if (t.blocking && t.blocking.length) continue;
      // etiquettes du tuyau coupe : la pompe le remplace par deux moities neuves, sans etiquette (regle : toute construction
      // etiquetee ; meme correction que fusee-tour7.js, 26/11/2026)
      const tags = ((await call('tags', pipe)) || {}).tags || [];
      const r = await call('buildAim', recipe, aim[0], aim[1], { onActor: pipe });
      console.log(key.padEnd(44), 'a', (p.z / 100).toFixed(1), 'm');
      report(key, r);
      if (r.built) {
        st.actors[key] = r.actor; st.pompesZ = st.pompesZ || {}; st.pompesZ[key] = p.z; save();
        if (tags.length) for (const k of await call('connections', r.actor)) if (k.connected && k.to && /Pipeline/.test(k.to)) await call('tags', k.to.slice(0, k.to.lastIndexOf('.')), tags);
      }
      return p.z;
    }
    return null;
  }
  // tuyaux d'une colonne droite en (x, y), relus en jeu (une pompe coupe son tuyau : la moitie haute est un nouvel acteur)
  async function tuyauxEn(x, y, z) {
    const out = [];
    for (const it of (await call('scan', 'Build_PipelineMK2_C', { x, y, z }, 6000, 60, {})).items) {
      let w;
      try { w = await pipePoints(it.path); } catch (e) { continue; }  // tuyau que la pompe precedente vient de couper (detruit)
      if (w.every((p) => Math.abs(p.x - x) < 150 && Math.abs(p.y - y) < 150)) out.push({ pipe: it.path, z0: Math.min(...w.map((p) => p.z)), z1: Math.max(...w.map((p) => p.z)) });
    }
    return out;
  }
  // pompes Mk2 en relais le long d'une colonne droite : chacune au point accepte le plus haut sous la portee de la
  // precedente (position + 50 m, marge 5 m), la premiere sous la poussee du depart (porteeDepart)
  async function pompesColonne(cle, xy, zDepart, porteeDepart, zHaut) {
    if (DRY) { console.log((cle + ' :').padEnd(44), 'pompes posees sur les tuyaux construits'); return; }
    let portee = porteeDepart, bas = zDepart, n = 0;
    while (portee < zHaut + 300) {
      n++;
      const key = cle + ' pompe ' + n;
      if (st.actors[key]) { bas = st.pompesZ[key]; portee = bas + 5000; continue; }
      const zmax = portee - 500;
      let z = null;
      // premiere pompe au plus bas seulement si la poussee du depart est celle d'une source (15 m au plus) ; si elle vient
      // d'une pompe en amont (montee au bout d'un couloir), au plus haut comme les suivantes (22/11/2026 : montees B et e2
      // de la pile NE, une pompe de trop chacune)
      const basse = n === 1 && porteeDepart - zDepart <= 1500;
      for (const t of (await tuyauxEn(xy.x, xy.y, (bas + zmax) / 2)).filter((u) => u.z0 <= zmax && u.z1 > bas + 200).sort((u, v) => (basse ? u.z0 - v.z0 : v.z0 - u.z0))) {
        z = await pompeHaut(key, REC.pump2, t.pipe, bas + 200, zmax, basse);
        if (z !== null) break;
      }
      if (z === null) throw new Error(key + ' : aucun point accepte sous ' + zmax / 100 + ' m');
      bas = z; portee = z + 5000;
    }
    console.log((cle + ' :').padEnd(44), n, 'pompes Mk2, portee', portee / 100, 'm pour', zHaut / 100, 'm');
  }
  // ligne de jonctions a (y, z), chainee d'est en ouest (Connection0 ouest -> Connection1 est de la voisine)
  async function junctionLine(prefix, xs, y, z) {
    const sorted = [...new Set(xs)].sort((a, b) => b - a);
    for (const x of sorted) await build(prefix + ' ' + x, REC.junction, { x, y, z }, 0);
    for (let i = 1; i < sorted.length; i++) await link(prefix + ' ' + sorted[i - 1] + ' > ' + sorted[i], REC.pipe, A(prefix + ' ' + sorted[i - 1]), 'Connection0', A(prefix + ' ' + sorted[i]), 'Connection1');
    return (x) => A(prefix + ' ' + x);
  }
  // cables : plan [[poteau (acteur ou PLAN), cible], ...] ; 10 connexions au plus par poteau
  async function cables(plan, cleDe) {
    for (const [a, b] of plan) {
      const key = cleDe(a) + ' > ' + (b ? short(b) : '?');
      if (st.wires[key]) continue;
      if (!a || !b) { console.log(('cable ' + key).padEnd(44), 'saute (bout absent)'); continue; }
      if (DRY && (isPlan(a) || isPlan(b))) { PLAN_WIRES.push({ key, from: a, to: b }); continue; }
      const r = await call('wire', a, b, { dryRun: DRY });
      report('cable ' + key, r);
      if (r.built) { st.wires[key] = r.actor || true; save(); }
    }
  }

  // Controle du plan releve a blanc : refus du jeu contre l'existant ; chevauchements entre pieces neuves (boites de
  // clearance, AABB monde) ; liaisons d'un connecteur a l'autre (56 m au plus ; ascenseurs de 4 a 48 m, bouts empiles ou
  // face a face a 6 m) ; croisements entre liaisons et traversees de batiments ; cables de 70 m au plus.
  async function controle() {
    const CLEAR = require(path.join(__dirname, '..', '..', '..', '..', 'data', 'clearanceData.json'));
    const cls = (recipe) => recipe.replace(/^Recipe_/, 'Build_');
    const rot = (v, yaw) => { const a = (yaw * Math.PI) / 180, c = Math.cos(a), s = Math.sin(a); return { x: v.x * c - v.y * s, y: v.x * s + v.y * c, z: v.z }; };
    const m = (n) => (n / 100).toFixed(1);
    const refus = Object.entries(PLAN).filter(([, p]) => p.blocking.length);
    console.log('\n=== CONTROLE ' + (nom || '') + ' : ' + Object.keys(PLAN).length + ' pieces, ' + PLAN_LINKS.length + ' liaisons, ' + PLAN_WIRES.length + ' cables');
    console.log('refus du jeu (contre l\'existant) :', refus.length ? refus.length : 'aucun');
    for (const [k, p] of refus.slice(0, 40)) console.log('   ', k, p.blocking.join(','));
    const boxes = [];
    for (const [key, p] of Object.entries(PLAN)) {
      const c = CLEAR[cls(p.recipe)];
      if (!c) continue;
      for (const b of c.boxes.filter((q) => !q.excludeForSnapping)) {
        const rt = b.relativeTransform || {}, t = rt.translation || { x: 0, y: 0, z: 0 };
        const ryaw = rt.rotation ? (2 * Math.atan2(rt.rotation.z, rt.rotation.w) * 180) / Math.PI : 0;
        const pts = [];
        for (const x of [b.min.x, b.max.x]) for (const y of [b.min.y, b.max.y]) for (const z of [b.min.z, b.max.z]) {
          const l = rot({ x, y, z }, ryaw), w = rot({ x: l.x + t.x, y: l.y + t.y, z: l.z + t.z }, p.yaw);
          pts.push({ x: p.at.x + w.x, y: p.at.y + w.y, z: p.at.z + w.z });
        }
        const mn = {}, mx = {};
        for (const a of ['x', 'y', 'z']) { mn[a] = Math.min(...pts.map((q) => q[a])); mx[a] = Math.max(...pts.map((q) => q[a])); }
        boxes.push({ key, soft: b.type === 'CT_Soft', mn, mx });
      }
    }
    const pairs = new Map(), sorted = [...boxes].sort((a, b) => a.mn.x - b.mn.x);
    for (let i = 0; i < sorted.length; i++) for (let j = i + 1; j < sorted.length && sorted[j].mn.x < sorted[i].mx.x; j++) {
      const a = sorted[i], b = sorted[j];
      if (a.key === b.key) continue;
      const d = ['x', 'y', 'z'].map((q) => Math.min(a.mx[q], b.mx[q]) - Math.max(a.mn[q], b.mn[q]));
      if (d.some((v) => v <= 1)) continue;
      const k = a.key < b.key ? a.key + ' | ' + b.key : b.key + ' | ' + a.key, depth = Math.min(...d), e = pairs.get(k);
      if (!e || depth > e.depth) pairs.set(k, { depth, soft: a.soft || b.soft });
    }
    const hard = [...pairs].filter(([, e]) => !e.soft), soft = [...pairs].filter(([, e]) => e.soft);
    console.log('chevauchements entre pieces neuves : ' + hard.length + ' entre boites dures, ' + soft.length + ' avec une boite souple');
    for (const [k, e] of hard.concat(soft).sort((a, b) => b[1].depth - a[1].depth).slice(0, 40)) console.log('   ', (e.soft ? 'souple ' : 'DURE   ') + m(e.depth) + ' m', k);
    const CACHE = path.join(__dirname, 'cache', 'connecteurs.json');
    const OFF = fs.existsSync(CACHE) ? JSON.parse(fs.readFileSync(CACHE, 'utf8')) : {};
    const offsets = async (c) => {
      if (OFF[c] !== undefined) return OFF[c];
      const it = ((await call('scan', c, null, 0, 1, {})).items || [])[0];
      if (!it) return (OFF[c] = null);
      const pose = await call('pose', it.path), cs = await call('connections', it.path);
      OFF[c] = {};
      for (const k of cs) OFF[c][k.name] = rot({ x: k.location.x - pose.location.x, y: k.location.y - pose.location.y, z: k.location.z - pose.location.z }, -(pose.rotation.yaw || 0));
      fs.mkdirSync(path.dirname(CACHE), { recursive: true });
      fs.writeFileSync(CACHE, JSON.stringify(OFF, null, 1) + '\n');
      return OFF[c];
    };
    const DEB = { NS: { Connection0: { x: 0, y: 100, z: 0 }, Connection1: { x: 0, y: -100, z: 0 }, Connection2: { x: 0, y: 0, z: 100 }, Connection3: { x: 0, y: 0, z: -100 } },
      EO: { Connection0: { x: -100, y: 0, z: 0 }, Connection1: { x: 100, y: 0, z: 0 }, Connection2: { x: 0, y: 0, z: 100 }, Connection3: { x: 0, y: 0, z: -100 } } };
    const at = async (ref, name) => {
      if (isPlan(ref)) {
        const p = PLAN[ref.slice(5)];
        if (p.roll === -90) { const o = DEB[p.yaw === -90 ? 'NS' : 'EO'][name]; if (o) return { pos: { x: p.at.x + o.x, y: p.at.y + o.y, z: p.at.z + o.z } }; }
        const o = await offsets(cls(p.recipe));
        if (!o || !o[name]) return { pos: p.at, approx: true };
        const w = rot(o[name], p.yaw);
        return { pos: { x: p.at.x + w.x, y: p.at.y + w.y, z: p.at.z + w.z } };
      }
      const c = (await call('connections', ref)).find((k) => k.name === name);
      return c ? { pos: c.location } : { pos: (await call('pose', ref)).location, approx: true };
    };
    const bad = [], segs = [];
    let approx = 0;
    for (const l of PLAN_LINKS) {
      const a = await at(l.from, l.fromName), b = await at(l.to, l.toName);
      if (a.approx || b.approx) approx++;
      segs.push({ key: l.key, kind: /Lift/.test(l.recipe) ? 'lift' : /Pipeline/.test(l.recipe) ? 'pipe' : 'belt', a: a.pos, b: b.pos, ends: [l.from, l.to] });
      const dh = Math.hypot(b.pos.x - a.pos.x, b.pos.y - a.pos.y), dz = Math.abs(b.pos.z - a.pos.z), L = Math.hypot(dh, dz);
      if (/Lift/.test(l.recipe)) { if (dz < 400 || dz > 4800 || (dh > 300 && Math.abs(dh - 600) > 50)) bad.push(l.key + ' : ascenseur de ' + m(dz) + ' m, decale de ' + m(dh) + ' m'); continue; }
      if (L > 5600) bad.push(l.key + ' : ' + m(L) + ' m (56 au plus)');
      if (L < 50) bad.push(l.key + ' : ' + m(L) + ' m (trop court)');
    }
    const pts = (s) => { const L = Math.hypot(s.b.x - s.a.x, s.b.y - s.a.y, s.b.z - s.a.z), n = Math.max(1, Math.ceil(L / 100)); return [...Array(n + 1).keys()].map((i) => ({ x: s.a.x + ((s.b.x - s.a.x) * i) / n, y: s.a.y + ((s.b.y - s.a.y) * i) / n, z: s.a.z + ((s.b.z - s.a.z) * i) / n })); };
    for (const s of segs) {
      s.p = pts(s);
      s.mn = { x: Math.min(s.a.x, s.b.x), y: Math.min(s.a.y, s.b.y), z: Math.min(s.a.z, s.b.z) };
      s.mx = { x: Math.max(s.a.x, s.b.x), y: Math.max(s.a.y, s.b.y), z: Math.max(s.a.z, s.b.z) };
    }
    const cross = [];
    for (let i = 0; i < segs.length; i++) for (let j = i + 1; j < segs.length; j++) {
      const s = segs[i], t = segs[j];
      if (s.ends.some((e) => t.ends.includes(e))) continue;
      if (s.mn.x > t.mx.x + 300 || t.mn.x > s.mx.x + 300 || s.mn.y > t.mx.y + 300 || t.mn.y > s.mx.y + 300 || s.mn.z > t.mx.z + 900 || t.mn.z > s.mx.z + 900) continue;
      const pipeBelt = (s.kind === 'pipe') !== (t.kind === 'pipe');
      let worst = null;
      for (const p of s.p) for (const q of t.p) {
        const dh = Math.hypot(p.x - q.x, p.y - q.y), d = Math.hypot(dh, p.z - q.z);
        if (pipeBelt) {
          const pipe = s.kind === 'pipe' ? p : q, belt = s.kind === 'pipe' ? q : p, up = pipe.z - belt.z;
          if (dh < 200 && up >= 0 && up < 200 && (!worst || up < worst.v)) worst = { v: up, what: 'tuyau ' + m(up) + ' m au-dessus d\'un convoyeur' };
        } else {
          const lim = s.kind === 'pipe' ? 100 : 120;
          if (d < lim && (!worst || d < worst.v)) worst = { v: d, what: (s.kind === 'pipe' ? 'tuyaux' : 'convoyeurs') + ' a ' + m(d) + ' m' };
        }
      }
      if (worst) cross.push(s.key + ' / ' + t.key + ' : ' + worst.what);
    }
    const hardBoxes = boxes.filter((b) => !b.soft);
    for (const s of segs) {
      const own = new Set(s.ends.filter(isPlan).map((e) => e.slice(5)));
      const inner = s.p.filter((p) => Math.hypot(p.x - s.a.x, p.y - s.a.y, p.z - s.a.z) > 200 && Math.hypot(p.x - s.b.x, p.y - s.b.y, p.z - s.b.z) > 200);
      const hit = hardBoxes.find((b) => !own.has(b.key) && inner.some((p) => p.x > b.mn.x && p.x < b.mx.x && p.y > b.mn.y && p.y < b.mx.y && p.z > b.mn.z && p.z < b.mx.z));
      if (hit) cross.push(s.key + ' : traverse ' + hit.key);
    }
    console.log('croisements entre liaisons et traversees de batiments :', cross.length ? cross.length : 'aucun');
    for (const s of cross.slice(0, 60)) console.log('   ', s);
    console.log('liaisons a controler :', bad.length ? bad.length : 'aucune', approx ? '(' + approx + ' bouts au centre du batiment, connecteur non lu)' : '');
    for (const s of bad.slice(0, 40)) console.log('   ', s);
    const longs = [];
    for (const w of PLAN_WIRES) {
      const a = isPlan(w.from) ? PLAN[w.from.slice(5)].at : (await call('pose', w.from)).location;
      const b = isPlan(w.to) ? PLAN[w.to.slice(5)].at : (await call('pose', w.to)).location;
      const L = Math.hypot(b.x - a.x, b.y - a.y, b.z - a.z);
      if (L > 7000) longs.push(w.key + ' : ' + m(L) + ' m');
    }
    console.log('cables de plus de 70 m :', longs.length ? longs.length : 'aucun');
    for (const s of longs) console.log('   ', s);
  }

  return { DRY, st, save, PLAN, PLAN_LINKS, PLAN_WIRES, planRef, isPlan, A, report, build, link, pipePoints, debout, pompeHaut, tuyauxEn, pompesColonne, junctionLine, cables, controle };
}

module.exports = { poseur, REC, DEBOUT, SIDE, side };
