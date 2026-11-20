// Format des proprietes du parseur 4.x (@etothepii/satisfactory-file-parser, sauvegardes 1.2).
//
// La lib fabrique ses proprietes au format du parseur 3.x : { type, ueType, name, value, subtype } ; tableaux
// 'ObjectArrayProperty' / 'StructArrayProperty' (valeurs enveloppees dans des StructProperty, structValueFields),
// 'Int32Property'. Le parseur 4.x attend sur chaque propriete l'arbre de type complet de la 1.2 (propertyTagType), plus
// de ueType ni de subtype, des tableaux 'ArrayProperty' et des valeurs de structures sans enveloppe ; un booleen vrai est
// le drapeau 0x10 de sa propriete. toV4Objects() fait cette conversion juste avant l'ecriture (lib/shared/parser.js),
// sur les seules proprietes qui n'ont pas encore d'arbre : celles lues dans une sauvegarde restent telles quelles.
//
// Arbres de type : data/propertyTagTypes.json, releves dans une vraie sauvegarde (tools/genPropertyTagTypes.js), par
// nom de propriete et par « <structure>.<membre> ». Une propriete absente de la table recoit un arbre deduit de son
// type et de son sous-type, avec un avertissement (une fois par propriete) : relever une sauvegarde qui la contient.
'use strict';
const fs = require('fs');
const path = require('path');

const TABLE_FILE = path.join(__dirname, '..', '..', 'data', 'propertyTagTypes.json');
let table = null;
function tags() {
  if (!table) table = JSON.parse(fs.readFileSync(TABLE_FILE, 'utf8'));
  return table;
}

// FPropertyTag (UE 5) : 0x01 index present, 0x08 serialisation native, 0x10 booleen vrai
const FLAG_INDEX = 0x01, FLAG_NATIVE = 0x08, FLAG_BOOL_TRUE = 0x10;
const warned = new Set();
const warn = (key, msg) => { if (!warned.has(key)) { warned.add(key); console.warn('saveFormat : ' + msg); } };

const node = (name, children = []) => ({ name, children });
const clone = (t) => JSON.parse(JSON.stringify(t));
const isV3Array = (p) => /ArrayProperty$/.test(p.type) || p.ueType === 'ArrayProperty';
const scalarName = (t) => (t === 'Int32Property' ? 'IntProperty' : t);

function structNode(struct) {
  const pkg = tags().packages[struct];
  if (!pkg) warn('pkg:' + struct, `structure ${struct} absente de la table : paquet /Script/FactoryGame suppose`);
  return node('StructProperty', [node(struct, [node(pkg || '/Script/FactoryGame')])]);
}

// Arbre deduit des champs du format 3.x, quand la propriete n'est pas dans la table
function deduce(p) {
  if (isV3Array(p)) {
    let elem = p.subtype || p.type.replace(/ArrayProperty$/, 'Property');
    elem = scalarName(elem === 'StructArrayProperty' ? 'StructProperty' : elem);
    if (elem === 'StructProperty') {
      const v0 = (p.values || [])[0];
      const struct = (p.structValueFields && p.structValueFields.allStructType) || (v0 && ((v0.value && v0.value.type) || v0.subtype || v0.type));
      return { tag: node('ArrayProperty', [structNode(struct)]), flags: 0 };
    }
    return { tag: node('ArrayProperty', [node(elem)]), flags: 0 };
  }
  const t = scalarName(p.ueType || p.type);
  if (t === 'StructProperty') {
    const struct = p.subtype || (p.value && p.value.type);
    return { tag: structNode(struct), flags: tags().nativeStructs.includes(struct) ? FLAG_NATIVE : 0 };
  }
  return { tag: node(t), flags: 0 };
}

function convertProperty(name, p, owner) {
  if (!p || typeof p !== 'object') return;
  if (!p.propertyTagType) {
    const key = owner ? owner + '.' + name : name;
    const known = owner ? tags().members[key] : tags().properties[key];
    const e = known || deduce(p);
    if (!known) warn(key, `propriete ${key} absente de ${path.basename(TABLE_FILE)} : arbre deduit ${JSON.stringify(e.tag)}`);
    p.propertyTagType = clone(e.tag);
    let flags = (p.flags || 0) | e.flags;
    if (p.index) flags |= FLAG_INDEX;
    if (p.propertyTagType.name === 'BoolProperty' && p.value) flags |= FLAG_BOOL_TRUE;
    p.flags = flags;
    p.type = p.propertyTagType.name;
    delete p.ueType; delete p.subtype; delete p.structValueFields;
  }
  const t = p.propertyTagType;
  if (t.name === 'TextProperty') fixText(p.value);
  if (t.name === 'ArrayProperty' && t.children[0] && t.children[0].name === 'TextProperty') (p.values || []).forEach(fixText);
  if (t.name === 'StructProperty' && p.value && p.value.properties) {
    convertList(p.value.properties, p.value.type || (t.children[0] && t.children[0].name));
  }
  if (t.name === 'ArrayProperty' && Array.isArray(p.values) && t.children[0] && t.children[0].name === 'StructProperty') {
    const struct = t.children[0].children[0] && t.children[0].children[0].name;
    // format 3.x : chaque valeur enveloppee dans une StructProperty
    p.values = p.values.map((v) => (v && v.type === 'StructProperty' && v.value !== undefined ? v.value : v));
    for (const v of p.values) if (v && v.properties) convertList(v.properties, v.type || struct);
  }
}

// Texte « sans historique » : la lib l'ecrit historyType 255 avec sa valeur ; le parseur 4.x lit un octet signe (-1,
// ETextHistoryType.None) et n'ecrit la valeur que si hasCultureInvariantString
function fixText(v) {
  if (!v || typeof v !== 'object') return;
  if (v.historyType === 255) v.historyType = -1;
  if (v.historyType === -1 && v.value !== undefined && v.hasCultureInvariantString === undefined) v.hasCultureInvariantString = true;
  if (v.sourceText) fixText(v.sourceText);
  if (v.sourceFmt) fixText(v.sourceFmt);
}

function convertList(props, owner) {
  for (const [name, p0] of Object.entries(props || {})) for (const p of [].concat(p0)) convertProperty(name, p, owner);
}

// Objets de sauvegarde (SaveEntity / SaveComponent) : convertit leurs proprietes du format 3.x, sur place
function toV4Objects(objects) {
  for (const o of objects || []) if (o && o.properties) convertList(o.properties, null);
  return objects;
}
// Une proprietes au moins sans arbre de type : objet fabrique par la lib (ou modifie par elle)
const fromLib = (o) => o && o.properties && Object.values(o.properties).some((p0) => [].concat(p0).some((p) => p && !p.propertyTagType));
const mode = (counts) => Object.entries(counts).sort((a, b) => b[1] - a[1])[0];

// Sauvegarde entiere : en plus des proprietes, les objets de la lib prennent la version d'objet (saveCustomVersion) et
// les donnees de fin (trailingData) que portent, dans cette meme sauvegarde, les objets lus de leur classe ; le parseur
// 4.x ecrit chaque objet au format de sa version (une version 52, celle de la lib, attend les en-tetes de la 1.1)
function toV4Save(save) {
  const objects = Object.values(save.levels || {}).flatMap((l) => l.objects || []);
  // objets crees par la lib : reconnus a leur nom (identifiant de session, nextId), jamais a leur version : la partie
  // garde des objets d'origine de la carte en version 52 et 46 (constate le 11/11/2026 : 598 gisements, 127 generateurs)
  const created = objects.filter((o) => o && LIB_NAME.test(o.instanceName || ''));
  const ours = objects.filter((o) => o && (LIB_NAME.test(o.instanceName || '') || fromLib(o)));
  const mine = new Set(ours);
  const versions = {}, trailing = {};
  for (const o of objects) {
    if (!o || mine.has(o)) continue;
    versions[o.saveCustomVersion] = (versions[o.saveCustomVersion] || 0) + 1;
    const t = (trailing[o.typePath] = trailing[o.typePath] || {}), k = JSON.stringify(o.trailingData || []);
    t[k] = (t[k] || 0) + 1;
  }
  const version = mode(versions);
  for (const o of created) {
    if (version && o.saveCustomVersion < Number(version[0])) o.saveCustomVersion = Number(version[0]);
    const t = trailing[o.typePath] && mode(trailing[o.typePath]);
    if (t && (!o.trailingData || !o.trailingData.length) && t[0] !== '[]') o.trailingData = JSON.parse(t[0]);
  }
  toV4Objects(ours);
  return save;
}
// nom d'objet cree par la lib : <classe>_<session ddMMyyHHmmss>_<compteur> (satisfactoryLib.js, initSession / nextId),
// suivi d'un composant eventuel ; le jeu numerote les siens sur 10 chiffres
const LIB_NAME = /_\d{12}_\d{3,}(\.|$)/;

// Valeur d'un booleen lu dans une sauvegarde 1.2 : le parseur 4.1.2 la lit toujours fausse (voir parser.js), le
// drapeau 0x10 fait foi
const boolValue = (p) => !!(p && (p.value || ((p.flags || 0) & FLAG_BOOL_TRUE)));

// Etiquettes (AActor::Tags) : le parseur 4.1.2 les garde en octets bruts (tableau de FName) ; decodage en chaines
function tagsOf(obj) {
  const p = obj && obj.properties && obj.properties.Tags;
  if (!p) return [];
  if (Array.isArray(p.values)) return p.values.map(String);
  if (!p.rawBytes) return [];
  const b = Buffer.from(p.rawBytes);
  const out = [];
  let i = 4;
  for (let n = b.readInt32LE(0); n > 0 && i < b.length; n--) {
    const len = b.readInt32LE(i); i += 4;
    // FString : longueur avec le zero final, negative pour de l'UTF-16
    if (len >= 0) { out.push(b.toString('latin1', i, i + len - 1)); i += len; } else { out.push(b.toString('utf16le', i, i - 2 * len - 2)); i += -2 * len; }
  }
  return out;
}

module.exports = { toV4Objects, toV4Save, boolValue, tagsOf, FLAG_BOOL_TRUE, FLAG_NATIVE };
