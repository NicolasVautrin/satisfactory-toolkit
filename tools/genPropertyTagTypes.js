// Releve, dans une vraie sauvegarde, de l'arbre de type (propertyTagType) et des drapeaux de chaque propriete, pour que
// les proprietes fabriquees par la lib s'ecrivent au format des sauvegardes 1.2 (parseur 4.x, lib/shared/saveFormat.js).
// Proprietes de premier niveau par nom, membres de structures par « <structure>.<membre> » ; paquet de chaque structure
// (/Script/CoreUObject, /Script/FactoryGame...) ; structures serialisees nativement (drapeau 0x08).
// Rien n'est recopie a la main : relancer apres une mise a jour du jeu.
// usage : node tools/genPropertyTagTypes.js <sauvegarde.sav> [sortie, defaut data/propertyTagTypes.json]
'use strict';
const fs = require('fs');
const path = require('path');
const { Parser } = require('../lib/shared/parser');
const { readFileAsArrayBuffer } = require('../satisfactoryLib');

const [src, out = path.join(__dirname, '..', 'data', 'propertyTagTypes.json')] = process.argv.slice(2);
if (!src) throw new Error('usage : node tools/genPropertyTagTypes.js <sauvegarde.sav> [sortie]');

const save = Parser.ParseSave(path.basename(src), readFileAsArrayBuffer(src));
const props = {}, members = {}, packages = {}, native = new Set(), conflicts = new Set();
const NATIVE = 0x08; // FPropertyTag : HasBinaryOrNativeSerialize

function note(table, key, p) {
  const tag = JSON.stringify(p.propertyTagType);
  const entry = { tag: p.propertyTagType, flags: (p.flags || 0) & NATIVE };
  if (!table[key]) table[key] = entry;
  else if (JSON.stringify(table[key].tag) !== tag) conflicts.add(key);
}
function structsOf(node) {
  if (!node) return;
  if (node.name === 'StructProperty' && node.children[0]) {
    const s = node.children[0];
    if (s.children[0]) packages[s.name] = s.children[0].name;
  }
  for (const c of node.children || []) structsOf(c);
}
function walk(list, owner) {
  for (const [name, p0] of Object.entries(list || {})) {
    for (const p of [].concat(p0)) {
      if (!p || !p.propertyTagType) continue;
      note(owner ? members : props, owner ? owner + '.' + name : name, p);
      structsOf(p.propertyTagType);
      const t = p.propertyTagType;
      if (t.name === 'StructProperty' && t.children[0] && (p.flags & NATIVE)) native.add(t.children[0].name);
      if (p.value && p.value.properties) walk(p.value.properties, p.value.type || (t.children[0] && t.children[0].name));
      if (Array.isArray(p.values)) for (const v of p.values) if (v && v.properties) walk(v.properties, v.type);
    }
  }
}
let n = 0;
for (const level of Object.values(save.levels)) for (const o of level.objects || []) { walk(o.properties); n++; }

const result = {
  source: path.basename(src), date: new Date().toISOString().slice(0, 10), objects: n,
  // proprietes dont l'arbre change selon la classe : la table garde le premier, la conversion le signale
  conflicts: [...conflicts].sort(),
  packages, nativeStructs: [...native].sort(), properties: props, members,
};
fs.writeFileSync(out, JSON.stringify(result, null, 1) + '\n');
console.log(`${n} objets ; ${Object.keys(props).length} proprietes, ${Object.keys(members).length} membres de structures, `
  + `${Object.keys(packages).length} structures, ${native.size} natives ; ${conflicts.size} conflits -> ${out}`);
