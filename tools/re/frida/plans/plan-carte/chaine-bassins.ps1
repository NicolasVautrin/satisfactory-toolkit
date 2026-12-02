# Chaine complete d'un plan « bassins » (utilisateur, 23/11/2026 : « go » pour bl2) : production par bassin, pose dans les
# mailles, note du juge, tournees a 4 poles, ordre des wagons, double voie, relief, eau, pages. Chaque etape ecrit son
# journal <etape>-<nom>.log ; la page de suivi (node suivi-bassins.js <nom>) les relit.
#   pwsh -File chaine-bassins.ps1 <nom> [options de bassins-lp.js...]      ex. : pwsh -File chaine-bassins.ps1 bl2 --voisins 1500
# Ne touche a aucun autre plan : haut-bas.js refuse un nom dont la solution existe deja et ne vient pas de lui.
$dir = $PSScriptRoot
Set-Location $dir
$env:PATH = 'C:\nvm4w\nodejs;' + $env:PATH
Remove-Item Env:REUTILISER_SOL -ErrorAction SilentlyContinue
$nom = $args[0]
if (-not $nom) { 'usage : pwsh -File chaine-bassins.ps1 <nom> [options de bassins-lp.js]'; exit 2 }
$opts = @(); if ($args.Count -gt 1) { $opts = $args[1..($args.Count - 1)] }
$d = 'une-passe-ns-fer.json'
function Etape($t) { "== $(Get-Date -Format HH:mm:ss) $t" }
Etape '1 production par bassin'; node bassins-lp.js --nom $nom @opts *> "bassins-$nom.log"; if ($LASTEXITCODE -ne 0) { 'ECHEC bassins-lp'; exit 1 }
Etape '2 pose dans les mailles'; node haut-bas.js --nom $nom --affectation "bassins-$nom.json" *> "haut-bas-$nom.log"; if ($LASTEXITCODE -ne 0) { 'ECHEC haut-bas'; exit 1 }
Etape '3 juge'; node juge.js --nom $nom --solution "une-passe-sol-$nom.json" --donnees $d *> "juge-$nom.log"; if ($LASTEXITCODE -ne 0) { 'ECHEC juge'; exit 1 }
Etape '4 tournees'; node juge-tournees.js $nom --donnees $d *> "juge-tournees-$nom.log"; node tournees.js $nom --scen d --cpsat 600 *> "tournees-$nom.log"; if ($LASTEXITCODE -ne 0) { 'ECHEC tournees'; exit 1 }
Etape '5 ordre des wagons'; node ordre-wagons.js $nom *> "ordre-wagons-$nom.log"
Etape '6 double voie'; node reseau-voie.js $nom *> "reseau-voie-$nom.log"
Etape '7 relief'; $env:TRACER_AGENT = 'geo'; $env:GEO_FILS = '8'; node juge-terrain.js $nom *> "juge-terrain-$nom.log"
Etape '8 eau'; node passe-eau.js $nom --donnees $d *> "passe-eau-$nom.log"
Etape '9 pages'; node juge-tournees-page.js $nom *> "page-$nom.log"; node juge-carte.js $nom --couloirs 0 *> "carte-$nom.log"; node emprise-gares.js $nom --json *> "emprise-$nom.log"
Etape 'fin'
