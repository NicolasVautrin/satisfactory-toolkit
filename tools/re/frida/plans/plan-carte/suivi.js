// Page de suivi de la chaine du plan (utilisateur, 19/11/2026 : « y'a moyen d'avoir une fenetre de suivi plus dynamique
// plutot que de te le demander a chaque fois ») : toutes les 5 s, relit le journal de la chaine (rapide.log par defaut) et
// le journal du solveur de l'etape en cours, et ecrit plans/cache/carte/suivi.html (rechargement automatique toutes les 5 s).
//   node suivi.js [journal_de_chaine=rapide.log]      (s'arrete seul a FIN ou ARRET, apres une derniere ecriture)
'use strict';
const fs = require('fs');
const { execFileSync } = require('child_process');
const S = __dirname.replace(/\\/g, '/') + '/';
const OUT = 'C:/Users/nicolasv/satisfactory-toolkit/tools/re/frida/plans/cache/carte/suivi.html';
const JOURNAL = S + (process.argv[2] || 'rapide.log');
// --sans-arret : resolution lancee sans arret sur ralentissement (tournees : palier de 10,7 min le 19/11)
const STAG = process.argv.includes('--sans-arret') ? Infinity : Number(process.env.STAGNATION || 480), STAG_MIN = Number(process.env.STAGNATION_MIN || 180), ECART = Number(process.env.STAGNATION_ECART || Infinity) * 100;
// tournees seules (utilisateur, 19/11/2026 : « le suivi n'est pas active ») : node suivi.js <journal des tournees> --tournees
// une etape (regle d) ; debut = creation du journal (le supprimer avant de lancer), fin = ligne « (d) ... » du journal ;
// puis reseau et carte si le journal de chaine les signale (lignes « double voie » et « FIN »)
const ESSAI = process.argv.includes('--tournees');
// haut du plan (passe 5, 20/11/2026) : node suivi.js haut.log --haut (chaine essai-haut.ps1)
const HAUT = process.argv.includes('--haut');
const NOMS5 = ['batteries, cadres lourds, turbocarburant emballé, coke, SAM réanimée…', 'cristaux temporels, aluminium, supercalculateurs, unités de contrôle adaptatives…', 'systèmes directeurs, unités radio, cadres fusionnés, ficsite, azote emballé', 'cubes de conversion, moteurs turbo électriques', 'moteurs turbo à pression', 'fusées thermiques', 'bloc quantique : propulseurs balistiques et serveurs IA'];
const ETAPES = HAUT ? [
  { id: 'appro-haut', nom: 'Ressources libres pour le haut' },
  { id: 'bilan-haut', nom: 'Bilan des points (programme linéaire global)' },
  { id: 'poles-passe4', nom: 'Pôles de la passe 4' },
  { id: 'inventaire-haut', nom: 'Inventaire de départ et besoins des modules' },
  ...NOMS5.map((n, k) => ({ id: 'passe5-' + (k + 1), nom: 'Passe 5, niveau ' + (k + 1) + ' (' + n + ')', log: 'passe5-' + (k + 1) + '-sol.json.log', plafond: 600 })),
  { id: 'tournees', nom: 'Tournées de trains', log: 'tournees-sol.json.log', plafond: 900, fin: /^\(d\)/ },
  { id: 'reseau', nom: 'Réseau de double voie', fin: /double voie/ },
  { id: 'carte', nom: 'Carte du plan', fin: /^FIN/ },
] : ESSAI ? [
  { id: 'd', nom: 'Tournées de trains (4 arrêts, wagons partagés, 1 600 /min par quai)', log: 'tournees-sol.json.log', plafond: 900, fin: /^\(d\)/ },
  { id: 'reseau', nom: 'Réseau de double voie', fin: /double voie/ },
  { id: 'carte', nom: 'Carte du plan', fin: /^FIN/ },
] : [
  { id: 'liberes-modules', nom: 'Gisements rendus' },
  { id: 'passe-modules', nom: 'Passe commune, 1er tour', log: 'passe-modules-sol.json.log', plafond: 300, chaine: 'chaine-passe-modules-2.log' },
  { id: 'passe1', nom: 'Passe 1, 1er tour', log: 'passe1-sol.json.log', chaine: 'chaine-passe1-3.log' },
  { id: 'poles-gare', nom: 'Pôles de gare (pondérés par les flux)', log: 'poles-gare-sol.json.log' },
  { id: 'passe-modules', nom: 'Passe commune, 2e tour', log: 'passe-modules-sol.json.log', plafond: 1200, chaine: 'chaine-passe-modules-5.log' },
  { id: 'passe1', nom: 'Passe 1, 2e tour', log: 'passe1-sol.json.log', chaine: 'chaine-passe1-6.log' },
  { id: 'passe2', nom: 'Passe 2', log: 'passe2-sol.json.log' },
  { id: 'inventaire-poutres-nuke', nom: 'Poutres du nucléaire' },
  { id: 'passe3', nom: 'Passe 3', log: 'passe3-sol.json.log', plafond: 1200 },
  { id: 'passe-petrole', nom: 'Passe pétrole', log: 'passe-petrole-sol.json.log' },
  { id: 'passe4', nom: 'Passe 4', log: 'passe4-sol.json.log', plafond: 1200 },
  { id: 'passe-alu', nom: 'Passe aluminium', log: 'passe-alu-sol.json.log' },
  { id: 'metre', nom: 'Métré des convoyeurs', fin: /^minerai :/ },
  { id: 'tournees', nom: 'Tournées de trains', log: 'tournees-sol.json.log', plafond: 900, fin: /^\(d\)/ },
  { id: 'reseau', nom: 'Réseau de double voie', fin: /double voie/ },
  { id: 'carte', nom: 'Carte du plan', fin: /^FIN/ },
];
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;');
const hms = (s) => (s >= 3600 ? Math.floor(s / 3600) + ' h ' : '') + (s >= 60 ? Math.floor((s % 3600) / 60) + ' min ' : '') + Math.round(s % 60) + ' s';
function points(log) {
  try { const r = JSON.parse(execFileSync('node', [S + 'ecart-temps.js', S + log, '1'], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] })); return r[0] || []; } catch (e) { return []; }
}
function courbe(pts, plafond) {
  if (pts.length < 2) return '<p class="doux">Pas encore de point de convergence.</p>';
  const W = 640, H = 200, P = 34, tmax = Math.max(plafond || 0, pts[pts.length - 1].t, 60);
  const x = (t) => P + (W - 2 * P) * t / tmax, y = (g) => H - P + (-(H - 2 * P)) * Math.min(100, g) / 100;
  const ligne = pts.map((p, i) => (i ? 'L' : 'M') + x(p.t).toFixed(1) + ' ' + y(p.g).toFixed(1)).join(' ');
  const grad = [0, 25, 50, 75, 100].map((g) => `<line x1="${P}" x2="${W - P}" y1="${y(g)}" y2="${y(g)}" class="grille"/><text x="${P - 6}" y="${y(g) + 4}" class="axe" text-anchor="end">${g} %</text>`).join('');
  const tg = [0, 0.25, 0.5, 0.75, 1].map((f) => `<text x="${x(f * tmax)}" y="${H - P + 16}" class="axe" text-anchor="middle">${Math.round(f * tmax / 60)} min</text>`).join('');
  return `<svg viewBox="0 0 ${W} ${H}" class="courbe" role="img" aria-label="Écart du solveur au fil du temps">${grad}${tg}<path d="${ligne}" class="ligne"/><circle cx="${x(pts[pts.length - 1].t)}" cy="${y(pts[pts.length - 1].g)}" r="4" class="point"/></svg>`;
}
function rendu() {
  const maintenant = Date.now();
  const lignes = fs.existsSync(JOURNAL) ? fs.readFileSync(JOURNAL, 'utf8').split(/\r?\n/) : [];
  // debut de la chaine : <journal>.debut (ecrit au lancement, reprise -Depuis comprise), sinon le premier journal d'etape
  const debutF = fs.existsSync(JOURNAL + '.debut') ? JOURNAL + '.debut' : S + 'chaine-liberes-modules.log';
  let debut = fs.existsSync(debutF) ? fs.statSync(debutF).mtimeMs - 2000 : maintenant;
  const NCODE = ETAPES.findIndex((e) => e.fin); // etapes reperees par leur ligne « id : code X en N s » (les suivantes : marqueur)
  const majJournal = fs.existsSync(JOURNAL) ? fs.statSync(JOURNAL).mtimeMs : maintenant;
  // etapes faites : les 12 premieres par leurs lignes « id : code X en N s », dans l'ordre ; les suivantes par leur marqueur
  const faites = []; let k = 0;
  for (const l of lignes) { const m = /^(\S+) : code (\S+) en (\d+) s/.exec(l); if (m && k < NCODE && m[1] === ETAPES[k].id) { faites.push({ code: m[2], duree: Number(m[3]) }); k++; } }
  for (let i = NCODE; i < ETAPES.length; i++) if (lignes.some((l) => ETAPES[i].fin.test(l))) faites[i] = { code: '0' };
  let arret = lignes.some((l) => /^ARRET/.test(l));
  let fini = lignes.some((l) => /^FIN/.test(l));
  let debutEtape = majJournal;
  if (ESSAI) {
    // debut : <journal>.debut (ecrit au lancement ; la date de creation du journal ne suffit pas, NTFS la conserve pour un
    // fichier supprime puis recree dans les 15 s)
    const T0 = fs.existsSync(JOURNAL + '.debut') ? fs.statSync(JOURNAL + '.debut').mtimeMs : fs.existsSync(JOURNAL) ? fs.statSync(JOURNAL).birthtimeMs : maintenant;
    faites.length = 0;
    ETAPES.forEach((e, i) => { if (lignes.some((l) => e.fin.test(l))) faites[i] = { code: '0', duree: i === 0 ? (fs.statSync(S + 'tournees-sol.json').mtimeMs - T0) / 1000 : null }; });
    arret = lignes.some((l) => /Error|ERREUR|^ARRET/.test(l)); fini = !!faites[ETAPES.length - 1]; debut = T0 - 2000; debutEtape = T0;
  }
  const courante = fini || arret ? -1 : ETAPES.findIndex((e, i) => !faites[i]);
  let panneau = '';
  if (courante >= 0) {
    const e = ETAPES[courante], dt = (maintenant - debutEtape) / 1000;
    let info = '';
    // journal du solveur : le plus recent de <log> et <log sans .log>.rejeu.log (resolution lancee sous REUTILISER_SOL)
    const lg = e.log && [e.log, e.log.replace(/\.log$/, '.rejeu.log')].filter((f) => fs.existsSync(S + f)).sort((a, b) => fs.statSync(S + b).mtimeMs - fs.statSync(S + a).mtimeMs)[0];
    if (lg && fs.statSync(S + lg).mtimeMs >= debutEtape - 5000) {
      const pts = points(lg); const der = pts[pts.length - 1];
      let ref = null, tref = 0; for (const p of pts) if (ref === null || p.s < ref * 0.99) { ref = p.s; tref = p.t; }
      const reste = der ? Math.max(0, STAG - (der.t - tref)) : null;
      info = der ? `<div class="chiffres"><div><span class="lab">Écart</span><b>${der.g.toFixed(1)} %</b></div><div><span class="lab">Meilleure solution</span><b>${der.s}</b></div><div><span class="lab">Borne</span><b>${der.b}</b></div><div><span class="lab">Dernier gain de 1 %</span><b>à ${hms(tref)}</b></div><div><span class="lab">Arrêt sur ralentissement</span><b>${!isFinite(STAG) ? 'aucun (plafond de temps)' : der.g >= ECART ? 'pas au-dessus de ' + ECART + ' % d\'écart' : der.t < STAG_MIN ? 'pas avant ' + hms(STAG_MIN) : reste > 0 ? 'dans ' + hms(reste) + ' sans gain' : 'imminent'}</b></div></div>${courbe(pts, e.plafond)}<table class="journal"><tr><th>Temps</th><th>Meilleure solution</th><th>Borne</th><th>Écart</th></tr>${pts.slice(-10).reverse().map((p) => `<tr><td class="n">${hms(p.t)}</td><td class="n">${p.s}</td><td class="n">${p.b}</td><td class="n">${p.g.toFixed(2)} %</td></tr>`).join('')}</table><p class="doux">Valeurs en millions (unités du modèle, objectif mis à l'échelle). Plafond de temps : ${e.plafond ? hms(e.plafond) : '—'}.</p>` : '<p class="doux">Le solveur démarre…</p>';
    } else info = '<p class="doux">Étape sans solveur, ou solveur pas encore lancé.</p>';
    panneau = `<section class="carte"><h2>En cours : ${esc(e.nom)}</h2><p class="doux">Depuis ${hms(dt)}</p>${info}</section>`;
  }
  const rangs = ETAPES.map((e, i) => {
    const f = faites[i]; let etat = 'à venir', cl = 'avenir', detail = '';
    if (f) { etat = f.code === '0' ? 'fini' : 'erreur'; cl = f.code === '0' ? 'fini' : 'erreur'; }
    if (i === courante) { etat = 'en cours'; cl = 'encours'; }
    const cj = e.chaine || ('chaine-' + e.id + '.log');
    if (ESSAI && f) { const l = lignes.find((x) => e.fin.test(x)); if (l) detail = esc(l.replace(/\s+/g, ' ').replace(/^\(\w\) [^|]*\| /, '')).slice(0, 140); }
    else if (f && e.log && fs.existsSync(S + cj)) { const st = fs.readFileSync(S + cj, 'utf8').split(/\r?\n/).filter((l) => /^statut/.test(l)).pop(); if (st) detail = esc(st.replace(/^statut /, '').replace('Interrupted by user', 'arrêt sur ralentissement').replace('Time limit reached', 'plafond de temps atteint')).slice(0, 110); }
    return `<tr class="${cl}"><td>${esc(e.nom)}</td><td>${etat}</td><td class="n">${f && f.duree != null ? hms(f.duree) : ''}</td><td class="doux">${detail}</td></tr>`;
  }).join('');
  const etat = fini ? 'Chaîne terminée' : arret ? 'Chaîne arrêtée sur une erreur' : 'Chaîne en cours';
  const html = `<!doctype html><html lang="fr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">${fini || arret ? '' : '<meta http-equiv="refresh" content="5">'}<title>Suivi du plan</title>
<style>:root{--fond:#f6f6f3;--carte:#fff;--texte:#1c1c1a;--doux:#6a6a63;--trait:#ddddd6;--accent:#0b6e4f;--encours:#b26b00;--err:#b3261e}
@media (prefers-color-scheme:dark){:root:not([data-theme="light"]){--fond:#141513;--carte:#1c1e1b;--texte:#e9e9e4;--doux:#a2a29a;--trait:#33362f;--accent:#5fd1a4;--encours:#f0b04a;--err:#ff8a80}}
:root[data-theme="dark"]{--fond:#141513;--carte:#1c1e1b;--texte:#e9e9e4;--doux:#a2a29a;--trait:#33362f;--accent:#5fd1a4;--encours:#f0b04a;--err:#ff8a80}
body{margin:0;background:var(--fond);color:var(--texte);font:14px/1.5 system-ui,-apple-system,"Segoe UI",sans-serif}main{max-width:820px;margin:0 auto;padding:20px 16px 40px}
h1{font-size:22px;margin:0 0 2px}h2{font-size:16px;margin:0 0 4px}.doux{color:var(--doux)}.carte{background:var(--carte);border:1px solid var(--trait);border-radius:10px;padding:14px 16px;margin:14px 0}
table{width:100%;border-collapse:collapse;background:var(--carte);border:1px solid var(--trait);border-radius:10px;overflow:hidden}td{padding:6px 10px;border-top:1px solid var(--trait);vertical-align:top}td.n{text-align:right;white-space:nowrap;font-variant-numeric:tabular-nums}
tr.fini td:nth-child(2){color:var(--accent)}tr.encours td{font-weight:600}tr.encours td:nth-child(2){color:var(--encours)}tr.erreur td:nth-child(2){color:var(--err)}tr.avenir td{color:var(--doux)}
.chiffres{display:grid;grid-template-columns:repeat(auto-fit,minmax(140px,1fr));gap:8px;margin:10px 0}.chiffres div{border:1px solid var(--trait);border-radius:8px;padding:6px 10px}.lab{display:block;font-size:12px;color:var(--doux)}.chiffres b{font-size:17px;font-variant-numeric:tabular-nums}
.liens a{color:var(--accent);font-weight:600;text-decoration:none}.liens a:hover{text-decoration:underline}.journal{margin:8px 0;font-size:13px}.journal th{text-align:right;font-weight:600;color:var(--doux);padding:4px 10px}.courbe{width:100%;height:auto}.grille{stroke:var(--trait);stroke-width:1}.axe{fill:var(--doux);font-size:11px}.ligne{fill:none;stroke:var(--encours);stroke-width:2.2}.point{fill:var(--encours)}</style></head>
<body><main><h1>Suivi du plan</h1><p class="doux">${etat} · démarrée il y a ${hms((maintenant - debut) / 1000)} · mise à jour ${new Date().toLocaleTimeString('fr-FR')}</p>
<p class="liens"><a href="carte-plan-autonome.html" target="_blank">Carte du plan${fini ? '' : ' (chaîne précédente tant que celle-ci tourne)'}</a> · <a href="modules-plan.html" target="_blank">Document des modules</a></p>${panneau}
<table>${rangs}</table><p class="doux">${!isFinite(STAG) ? 'Pas d\'arrêt sur ralentissement : chaque étape va à son plafond de temps.' : 'Arrêt sur ralentissement : moins de 1 % de gain en ' + hms(STAG) + ', jamais avant ' + hms(STAG_MIN) + (isFinite(ECART) ? ', et seulement sous ' + ECART + ' % d\'écart' : '') + '.'} Page rechargée toutes les 5 s.</p></main></body></html>`;
  fs.writeFileSync(OUT, html);
  return fini || arret;
}
const boucle = () => { let fin = false; try { fin = rendu(); } catch (e) { console.error(e.message); } if (fin) process.exit(0); setTimeout(boucle, 5000); };
boucle();
