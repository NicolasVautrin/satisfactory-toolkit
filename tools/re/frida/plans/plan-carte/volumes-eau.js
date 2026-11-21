// Volumes d'eau du jeu (FGWaterVolume) et leurs bornes, lus en jeu par l'agent (lecture seule) : sert a viser un volume d'eau
// pour une pose a blanc d'extracteur loin du joueur (references/pieges.md, « Extracteur d'eau loin du joueur » : buildAim
// avec opts.onActor = le volume d'eau). Ecrit volumes-eau.json : chemin, bornes (min, max en uu).
//   node volumes-eau.js
'use strict';
const fs = require('fs');
const S = __dirname.replace(/\\/g, '/') + '/';
const { call } = require('../client.js');
(async () => {
  const p = await call('player');
  const c = p.eyes.location;
  const sc = await call('scan', 'FGWaterVolume', { x: c.x, y: c.y, z: 0 }, 2000000, 2000);
  const out = [];
  for (const it of sc.items) {
    const b = await call('bounds', it.path);
    out.push({ path: it.path, location: it.location, bounds: b });
  }
  fs.writeFileSync(S + 'volumes-eau.json', JSON.stringify(out));
  console.log('volumes d\'eau :', out.length, '| exemple :', JSON.stringify(out[0]).slice(0, 400));
})().catch((e) => { console.error(e.message || e); process.exit(1); });
