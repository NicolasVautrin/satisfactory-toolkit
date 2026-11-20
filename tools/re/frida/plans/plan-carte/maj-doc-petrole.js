// Document des modules : module de residu lourd divise par 3 (utilisateur, 20/11/2026 : « y'a pas moyen de reduire le
// module petrole /3 ? ») : 6 raffineries, 180 petrole (avant 18 raffineries, 540). Sorties de la passe petrole
// identiques site par site ; 222 raffineries de residu au lieu de 270.
const fs = require('fs');
const f = 'C:/Users/nicolasv/satisfactory-toolkit/tools/re/frida/plans/cache/carte/modules-plan.html';
let s = fs.readFileSync(f, 'utf8');
const avant = '<tr><td>18 raffineries</td><td class="rec">Heavy Oil Residue : 30 pétrole → 40 résidu + 20 résine</td><td class="n">540 pétrole</td></tr>';
const apres = '<tr><td>6 raffineries</td><td class="rec">Heavy Oil Residue : 30 pétrole → 40 résidu + 20 résine</td><td class="n">180 pétrole</td></tr>';
if (!s.includes(apres)) { if (!s.includes(avant)) throw new Error('ligne du residu lourd introuvable'); s = s.replace(avant, apres); }
const phrase = 'Tous les modules de la pétrochimie font 6 machines : le pétrole d\'un site se traite au plus près de son débit (222 raffineries de résidu pour 6 351 m³/min de pétrole, 212 utiles).';
if (!s.includes(phrase)) s = s.replace('<p>Besoins : caoutchouc 13 086, plastique 4 703, coke 3 358 /min (0,4 par tôle alclad).</p>', '<p>Besoins : caoutchouc 13 086, plastique 4 703, coke 3 358 /min (0,4 par tôle alclad). ' + phrase + '</p>');
fs.writeFileSync(f, s);
console.log('document : module de residu lourd a 6 raffineries');
