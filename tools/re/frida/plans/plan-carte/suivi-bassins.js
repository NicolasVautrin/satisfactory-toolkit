// Page de suivi de la chaine « bassins » (utilisateur, 23/11/2026 : « y'a une page de suivi ? ») : toutes les 5 s, relit les
// journaux d'un plan de cette approche (bassins-lp.js -> haut-bas.js -> juge.js -> juge-tournees.js -> tournees.js ->
// ordre-wagons.js) et ecrit plans/cache/carte/suivi-bassins.html, servie par serve-suivi.js :
// http://127.0.0.1:8770/suivi-bassins.html (rechargement automatique). Etapes, chiffres de chaque etape, comparaison avec
// le plan de reference (--ref, defaut up-ns1c-cj), fin du journal de l'etape en cours.
// Note reelle = convoyeurs + train + wagons du juge, plus 3 M par gare des tournees (une gare par tournee et par site).
//   node suivi-bassins.js <nom> [--ref up-ns1c-cj]      (s'arrete seul 30 s apres la fin de la chaine, ou au bout de 3 h)
'use strict';
const fs = require('fs');
const S = __dirname.replace(/\\/g, '/') + '/';
const NOM = process.argv[2];
if (!NOM || NOM.startsWith('--')) { console.error('usage : node suivi-bassins.js <nom> [--ref up-ns1c-cj]'); process.exit(1); }
const REF = (() => { const i = process.argv.indexOf('--ref'); return i < 0 ? 'up-ns1c-cj' : process.argv[i + 1]; })();
const OUT = 'C:/Users/nicolasv/satisfactory-toolkit/tools/re/frida/plans/cache/carte/suivi-bassins.html';
const lire = (f) => (fs.existsSync(S + f) ? fs.readFileSync(S + f, 'utf8') : '');
const json = (f) => { try { return JSON.parse(fs.readFileSync(S + f, 'utf8')); } catch (e) { return null; } };
const mtime = (f) => { try { return fs.statSync(S + f).mtimeMs; } catch (e) { return 0; } };
const esc = (t) => String(t).replace(/&/g, '&amp;').replace(/</g, '&lt;');
const M = (v) => (v / 1e6).toLocaleString('fr', { maximumFractionDigits: 1 }) + ' M';
const heure = (ms) => (ms ? new Date(ms).toLocaleTimeString('fr') : '');
const GARE = 3e6; // HARDCODE : prix d'une gare dans juge.js (--gare)

// chiffres d'un plan : juge (transport hors gares), tournees (gares reelles), ordre des wagons (trieurs)
function plan(nom) {
  const j = json('juge-' + nom + '.json'), t = json('tournees-' + nom + '.json'), o = json('ordre-wagons-' + nom + '.json');
  const r = { nom };
  if (j && j.detail) {
    const d = j.detail; r.transport = j.transport; r.statut = j.statut;
    r.wagons = d.wagons != null ? d.wagons : null; r.garesJuge = d.gares != null ? d.gares : null;
    r.horsGares = j.transport - (r.garesJuge || 0) * GARE; r.manque = d.manque;
  }
  if (t) {
    const d = t.res.find((x) => x.nom.startsWith('(d)')) || t.res[0];
    r.gares = d.gares; r.tournees = d.lignes.reduce((s, l) => s + l.x, 0); r.poles = t.hubs.length;
    r.km = d.lignes.reduce((s, l) => s + l.x * l.km, 0); r.tpm = d.lignes.reduce((s, l) => s + l.x * l.tpm, 0);
    r.wagonsT = d.lignes.reduce((s, l) => s + l.x * l.w.reduce((a, w) => a + w.w, 0), 0);
    const parPole = {}; for (const l of d.lignes) for (const h of l.cyc) parPole[h] = (parPole[h] || 0) + l.x; r.garesMax = Math.max(...Object.values(parPole));
    r.objets = d.lignes.reduce((s, l) => s + l.x * l.w.filter((w) => w.objets).reduce((a, w) => a + w.objets.length * w.w, 0), 0);
  }
  if (r.horsGares != null && r.gares != null) r.note = r.horsGares + r.gares * GARE;
  if (o) r.ordre = true;
  return r;
}
const debut = Date.now();
function page() {
  const bl = lire('bassins-' + NOM + '.log'), hb = lire('haut-bas-' + NOM + '.log'), jl = lire('juge-' + NOM + '.log'), tl = lire('tournees-' + NOM + '.log'), ol = lire('ordre-wagons-' + NOM + '.log');
  const B = json('bassins-' + NOM + '.json'), p = plan(NOM), ref = plan(REF);
  const etapes = [
    ['1. Production par bassin (bassins-lp.js)', B ? 'fait' : bl ? 'en cours' : 'a faire', B ? B.bilan.wagons + ' wagons prevus, remplis a ' + Math.round(100 * B.bilan.remplissage) + ' % | ' + B.bilan.paires + ' paires de bassins | ' + B.bilan.modules + ' modules | ' + B.hubs.length + ' site(s) d\'assemblage' : (bl.trim().split('\n').pop() || ''), mtime('bassins-' + NOM + '.json')],
    ['2. Pose dans les mailles (haut-bas.js)', mtime('une-passe-sol-' + NOM + '.json') ? 'fait' : hb ? 'en cours' : 'a faire', (hb.match(/affectation .*/) || [''])[0], mtime('une-passe-sol-' + NOM + '.json')],
    ['3. Note du juge (juge.js)', p.transport != null ? 'fait' : jl ? 'en cours' : 'a faire', p.transport != null ? 'transport ' + M(p.transport) + ' | ' + p.wagons + ' wagons | manque ' + (p.manque || 0) + ' | ' + (p.statut || '') : (jl.trim().split('\n').pop() || ''), mtime('juge-' + NOM + '.json')],
    ['4. Tournees a 4 poles (tournees.js)', p.gares != null ? 'fait' : tl ? 'en cours' : 'a faire', p.gares != null ? p.gares + ' gares | ' + p.tournees + ' tournees | ' + p.poles + ' poles' : (tl.trim().split('\n').pop() || '').slice(0, 220), mtime('tournees-' + NOM + '.json')],
    ['5. Ordre des wagons (ordre-wagons.js)', p.ordre ? 'fait' : ol ? 'en cours' : 'a faire', (ol.trim().split('\n').pop() || '').slice(0, 220), mtime('ordre-wagons-' + NOM + '.json')],
  ];
  const fini = etapes.every((e) => e[1] === 'fait');
  const courant = etapes.find((e) => e[1] === 'en cours');
  const journal = courant ? { '1': bl, '2': hb, '3': jl, '4': tl, '5': ol }[courant[0][0]] : '';
  const v = (x, f) => (x == null ? '–' : f ? f(x) : x.toLocaleString('fr'));
  const ligne = (lib, a, b, f, mieux) => { const d = a != null && b != null && typeof a === 'number' ? a - b : null; const cl = d == null || !mieux || Math.abs(d) < 1e-9 ? '' : (d < 0 ? ' class="mieux"' : ' class="pire"'); return '<tr><td>' + lib + '</td><td>' + v(b, f) + '</td><td' + cl + '>' + v(a, f) + '</td></tr>'; };
  const html = '<!doctype html><html lang="fr"><head><meta charset="utf-8">' + (fini ? '' : '<meta http-equiv="refresh" content="5">') + '<title>Suivi ' + esc(NOM) + '</title><style>'
    + 'body{font-family:system-ui,Segoe UI,sans-serif;margin:24px;max-width:1100px;background:#14161a;color:#e6e6e6}h1{font-size:20px}h2{font-size:15px;margin-top:26px;color:#9fb3c8}'
    + 'table{border-collapse:collapse;width:100%}td,th{border-bottom:1px solid #2a2f37;padding:6px 10px;text-align:left;vertical-align:top}th{color:#9fb3c8;font-weight:600}'
    + '.fait{color:#7bd389}.cours{color:#f2c14e}.afaire{color:#777}.mieux{color:#7bd389;font-weight:600}.pire{color:#ef6f6c;font-weight:600}pre{background:#0d0f12;padding:12px;overflow:auto;font-size:12px;max-height:340px}small{color:#888}a{color:#8ab4f8}'
    + '</style></head><body><h1>Chaîne « bassins » : plan ' + esc(NOM) + (fini ? ' — terminée' : ' — en cours') + '</h1><small>page écrite à ' + heure(Date.now()) + (fini ? '' : ', rechargée toutes les 5 s') + '</small>'
    + '<h2>Étapes</h2><table><tr><th>Étape</th><th>État</th><th>Résultat</th><th>Fin</th></tr>'
    + etapes.map((e) => '<tr><td>' + esc(e[0]) + '</td><td class="' + (e[1] === 'fait' ? 'fait' : e[1] === 'en cours' ? 'cours' : 'afaire') + '">' + e[1] + '</td><td>' + esc(e[2]) + '</td><td>' + (e[1] === 'fait' ? heure(e[3]) : '') + '</td></tr>').join('') + '</table>'
    + '<h2>Comparaison avec la référence</h2><table><tr><th></th><th>' + esc(REF) + '</th><th>' + esc(NOM) + '</th></tr>'
    + ligne('Transport noté par le juge', p.transport, ref.transport, M, true) + ligne('Wagons (juge)', p.wagons, ref.wagons, null, true)
    + ligne('Gares réelles (tournées)', p.gares, ref.gares, null, true) + ligne('Tournées (4 pôles au plus)', p.tournees, ref.tournees, null, true) + ligne('Pôles de gare', p.poles, ref.poles, null, false)
    + ligne('Gares au pôle le plus chargé', p.garesMax, ref.garesMax, null, true) + ligne('Objets à trier (wagons mixtes)', p.objets, ref.objets, null, true)
    + ligne('Kilomètres de tournées', p.km, ref.km, (x) => x.toFixed(1) + ' km', true) + ligne('Trains par minute', p.tpm, ref.tpm, (x) => x.toFixed(1), true)
    + ligne('<b>Note réelle</b> (transport hors gares + 3 M par gare réelle)', p.note, ref.note, M, true) + '</table>'
    + (p.transport != null ? '<p>Carte du plan : <a href="juge-carte-' + esc(NOM) + '.html">juge-carte-' + esc(NOM) + '.html</a>' + (p.gares != null ? ' — tournées : <a href="tournees-' + esc(NOM) + '.html">tournees-' + esc(NOM) + '.html</a>' : '') + ' <small>(si les pages ont été générées)</small></p>' : '')
    + (courant ? '<h2>Journal de l\'étape en cours</h2><pre>' + esc(journal.split('\n').slice(-25).join('\n')) + '</pre>' : '')
    + '</body></html>';
  fs.writeFileSync(OUT, html);
  return fini;
}
let finDepuis = 0;
const tic = () => { const fini = page(); if (fini && !finDepuis) finDepuis = Date.now(); if ((finDepuis && Date.now() - finDepuis > 30000) || Date.now() - debut > 3 * 3600 * 1000) { page(); process.exit(0); } };
tic(); setInterval(tic, 5000);
console.log('suivi : http://127.0.0.1:8770/suivi-bassins.html');
