// Document des modules apres le redimensionnement (utilisateur, 20/11/2026 : « go avec le redimensionnement », mines en
// modules de 300) : principe (besoins du bilan global), module d'expedition de 300 /min, colonne Besoin des passes 1 a 4
// relue dans leurs journaux (chaine-passeN.log), besoins de la petrochimie et de l'aluminium (plan-totaux.js). Rejouable.
'use strict';
const fs = require('fs');
const S = __dirname + '/';
const f = 'C:/Users/nicolasv/satisfactory-toolkit/tools/re/frida/plans/cache/carte/modules-plan.html';
let s = fs.readFileSync(f, 'utf8');
const TOT = require(S + 'plan-totaux.js');
const n = (x) => Math.round(x).toLocaleString('fr-FR').replace(/\u202f/g, ' ');
const norm = (t) => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
// besoins lus dans les journaux des passes : « == <nom> (... ) : besoin <x> | »
const besoin = {};
// journaux ecrits par la redirection de PowerShell 5 (*>) : UTF-16 LE avec BOM
const lit = (p) => { const b = fs.readFileSync(p); return b[0] === 0xff && b[1] === 0xfe ? b.toString('utf16le').slice(1) : b.toString('utf8'); };
for (const j of ['chaine-passe1.log', 'chaine-passe2.log', 'chaine-passe3.log', 'chaine-passe4.log']) for (const l of lit(S + j).split(/\r?\n/)) { const m = /^== (.+?) \(.*?besoin ([\d.]+) \|/.exec(l); if (m) besoin[norm(m[1])] = Number(m[2]); }
const remplace = (a, b) => { if (s.includes(a)) s = s.replace(a, b); else if (!s.includes(b)) throw new Error('texte introuvable : ' + a.slice(0, 80)); };
remplace('Le plan produit les quantités demandées par le plan de l\'optimiseur, avec ses recettes uniquement.', 'Le plan reprend uniquement les recettes du plan de l\'optimiseur. Ses quantités viennent du <b>bilan global</b> : le maximum de points au broyeur que la carte permet sous les modules carburant et nucléaire, soit 94 % du plan de l\'optimiseur.');
remplace('Un module d\'expédition a la taille d\'une ligne de minerai (1 200 /min) ;', 'Un module d\'expédition fait 300 /min, la production d\'un gisement impur à 250 % (un normal en vaut 2, un pur 4) ;');
// tableaux des passes 1 a 4 : debit des modules d'expedition, colonne Besoin
const secs = ['p1', 'p2', 'p3', 'p4'];
let faits = 0;
for (const id of secs) {
  const i = s.indexOf('<h2 id="' + id + '">'), j = s.indexOf('</table>', i);
  let t = s.slice(i, j);
  t = t.replace(/(\d)dont /g, '$1, dont '); // virgule perdue au premier passage (20/11)
  t = t.replace(/<tr><td>([^<]+)<\/td>((?:<td[^>]*>.*?<\/td>){4})<td class="n">([\d  ]+)([^<]*)<\/td>/g, (all, nomP, milieu, num, suite) => {
    const b = besoin[norm(nomP)];
    if (b == null) return all;
    faits++;
    if (id === 'p1' && /expédition/.test(milieu)) milieu = milieu.replace('<td class="n">1 200</td>', '<td class="n">300</td>');
    if (/reste du besoin du plan/.test(suite)) suite = ' (cellules de singularité et acide nitrique du haut)';
    if (/dont 243,6 au nucléaire|dont 50,4 au nucléaire|dont 227 au nucléaire/.test(suite)) suite = suite; // livraisons au nucleaire inchangees
    return `<tr><td>${nomP}</td>${milieu}<td class="n">${n(b)}${suite}</td>`;
  });
  s = s.slice(0, i) + t + s.slice(j);
}
// petrochimie et aluminium
s = s.replace(/<p>Besoins : caoutchouc [\d  ]+, plastique [\d  ]+, coke [\d  ]+ \/min \(0,4 par tôle alclad\)\./, `<p>Besoins : caoutchouc ${n(TOT('net:Rubber'))}, plastique ${n(TOT('net:Plastic'))}, coke ${n(0.4 * TOT('Alclad Aluminum Sheet'))} /min (0,4 par tôle alclad).`);
s = s.replace(/<p>Besoins : tôles alclad [\d  ]+, dissipateurs [\d  ]+, dont 126 au nucléaire\./, `<p>Besoins : tôles alclad ${n(TOT('Alclad Aluminum Sheet'))}, dissipateurs ${n(TOT('Heat Sink'))}, dont 126 au nucléaire.`);
// raffineries de residu de la petrochimie (modules de 6, passe-petrole.json)
{ const P = JSON.parse(fs.readFileSync(S + 'passe-petrole.json', 'utf8')); const raf = P.reduce((a, e) => a + 6 * (e.modules.kh || 0), 0), pet = P.reduce((a, e) => a + (e.petrole || 0), 0);
  s = s.replace(/\([\d  ]+ raffineries de résidu pour [\d  ]+ m³\/min de pétrole, [\d  ]+ utiles\)/, `(${n(raf)} raffineries de résidu pour ${n(pet)} m³/min de pétrole, ${n(Math.ceil(pet / 30))} utiles)`); }
fs.writeFileSync(f, s);
console.log('document : redimensionnement,', faits, 'besoins mis a jour (source :', TOT.source + ')');
