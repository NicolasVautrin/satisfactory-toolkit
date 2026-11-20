// Point d'entree unique du projet vers @etothepii/satisfactory-file-parser (4.x) : memes exports que le paquet, avec
// deux accroches (utilisateur, 11/11/2026 : « tu es capable de la hook ? ») :
//  - TEMP (bogue du parseur 4.1.2) : dans une sauvegarde 1.2, BoolProperty.Parse lit `(flags & 0x10) === 1`, toujours
//    faux : tout booleen est relu a faux (constate sur la sauvegarde automatique du 11/11/2026 : flags 16, value false).
//    Corrige ici par `!== 0` (signale : github.com/etothepii4/satisfactory-file-parser/issues/36). L'accroche se retire
//    d'elle-meme quand le paquet est corrige (essai de l'original au
//    chargement) ; a retirer du code une fois le paquet corrige depuis assez longtemps.
//  - WriteSave / WriteBlueprintFiles convertissent d'abord au format 4.x les proprietes fabriquees par la lib
//    (lib/shared/saveFormat.js).
// Tout le projet charge le parseur par ce module, jamais le paquet directement.
'use strict';
const pkg = require('@etothepii/satisfactory-file-parser');
const { toV4Save, toV4Objects } = require('./saveFormat');

const PATCHES = [];

// --- booleens des sauvegardes 1.2 -------------------------------------------------------------------------------------
(function patchBool() {
  const B = pkg.BoolProperty, T = pkg.FPropertyTag;
  if (!B || typeof B.Parse !== 'function' || !T || typeof T.IsCompletePropertyTagType !== 'function') {
    throw new Error('parser.js : BoolProperty.Parse / FPropertyTag.IsCompletePropertyTagType introuvables dans le paquet ; accroche a revoir');
  }
  // essai de l'original sur un booleen vrai d'une sauvegarde 1.2 (lecteur factice : seul son contexte de version compte)
  const reader = { context: { saveVersion: { object: Number.MAX_SAFE_INTEGER }, packageFileVersionUE5: { object: Number.MAX_SAFE_INTEGER } } };
  let complete = false;
  try { complete = T.IsCompletePropertyTagType(reader); } catch (e) { complete = false; }
  const probe = {};
  try { B.Parse(reader, probe, { flags: 0x10 }); } catch (e) { probe.value = undefined; }
  if (!complete || probe.value === true) return; // paquet corrige, ou contexte de version different : pas d'accroche
  const original = B.Parse;
  B.Parse = function (r, property, tag) {
    if (T.IsCompletePropertyTagType(r)) property.value = ((tag.flags || 0) & 0x10) !== 0;
    else original(r, property, tag);
  };
  PATCHES.push('BoolProperty.Parse (booleens des sauvegardes 1.2)');
})();

// --- proprietes gardees en octets bruts ---------------------------------------------------------------------------------
// TEMP (bogue du parseur 4.1.2) : une propriete que le parseur ne sait pas lire (ex. Tags, tableau de NameProperty) est
// gardee en octets bruts (sa valeur seule, binarySize octets apres l'en-tete) ; SerializeSingleProperty la reecrit SANS
// son en-tete (nom, arbre de type, taille). Constate le 11/11/2026 : apres un aller-retour, les 5 125 objets etiquetes
// de la partie ne se relisaient plus. Corrige ici : en-tete, octets, taille (signale :
// github.com/etothepii4/satisfactory-file-parser/issues/37). L'accroche se retire d'elle-meme quand
// l'original ecrit l'en-tete (essai sur un ecrivain factice) ; a retirer du code une fois le paquet corrige.
(function patchRawProperties() {
  const PL = pkg.PropertiesList, T = pkg.FPropertyTag;
  if (!PL || typeof PL.SerializeSingleProperty !== 'function' || typeof T.writeFromProperty !== 'function') {
    throw new Error('parser.js : PropertiesList.SerializeSingleProperty / FPropertyTag.writeFromProperty introuvables ; accroche a revoir');
  }
  const calls = [];
  const context = { saveVersion: { object: Number.MAX_SAFE_INTEGER, level: Number.MAX_SAFE_INTEGER }, packageFileVersionUE5: { object: Number.MAX_SAFE_INTEGER } };
  const fake = new Proxy({}, { get: (o, k) => (k === 'context' ? context : (...a) => { calls.push([k, ...a]); return 0; }) });
  try { PL.SerializeSingleProperty(fake, { name: 'EssaiEnTete', rawBytes: [0], propertyTagType: { name: 'IntProperty', children: [] } }); } catch (e) { /* essai seulement */ }
  if (calls.some(([k, a]) => k === 'writeString' && a === 'EssaiEnTete')) return; // l'original ecrit l'en-tete
  const original = PL.SerializeSingleProperty;
  PL.SerializeSingleProperty = function (writer, property) {
    if (property.rawBytes === undefined) return original(writer, property);
    const { binarySizeLocation } = T.writeFromProperty(writer, property);
    const start = writer.getBufferPosition();
    writer.writeBytesArray(property.rawBytes);
    writer.writeBinarySizeFromPosition(binarySizeLocation, start);
  };
  PATCHES.push('PropertiesList.SerializeSingleProperty (en-tete des proprietes en octets bruts)');
})();

// --- ecriture : proprietes de la lib au format 4.x ---------------------------------------------------------------------
class Parser extends pkg.Parser {
  static WriteSave(save, ...rest) { toV4Save(save); return super.WriteSave(save, ...rest); }
  static WriteBlueprintFiles(blueprint, ...rest) {
    if (blueprint && Array.isArray(blueprint.objects)) toV4Objects(blueprint.objects);
    return super.WriteBlueprintFiles(blueprint, ...rest);
  }
}

module.exports = Object.assign({}, pkg, { Parser, PATCHES });
