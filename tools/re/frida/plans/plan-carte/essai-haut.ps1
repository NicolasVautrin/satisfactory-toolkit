# Haut du plan (passe 5, utilisateur 20/11/2026 : « go ») sur les passes 1 a 4 en place : ressources libres
# (appro-haut.js), bilan des points (bilan-haut.py : maximum de points au broyeur, recettes de l'optimiseur), poles de la
# passe 4 (pour retirer ses livraisons au nucleaire), inventaire et besoins des modules (inventaire-haut.js), puis les
# 7 niveaux du catalogue (passe-haut.js --niveau 1..7), tournees, reseau, carte. Journal haut.log (suivi :
# node suivi.js haut.log --haut). Registre des gares : remis a l'etat d'avant le haut (gares-plan-avant-haut.json) a
# chaque lancement, instantane avant chaque etape (etat-haut\<rang>\) pour une reprise.
#   powershell -File essai-haut.ps1 [-Depuis <etape | rang>]   (ex. -Depuis passe5-3)
# -NouveauDepart (20/11/2026) : les passes 1 a 4 viennent d'etre refaites (essai-tout.ps1) : le registre d'avant le haut
# est celui qu'elles laissent, pas l'ancien
param([string]$Depuis = '', [switch]$NouveauDepart)
$dir = $PSScriptRoot
Set-Location $dir
# memes regles d'arret que la chaine rapide : moins de 1 % de gain en 8 min, jamais avant 3 min ; plafond 10 min par niveau
$env:STAGNATION = '480'; $env:STAGNATION_MIN = '180'
$etapes = @(
  @('appro-haut', 'node', @('appro-haut.js')), @('bilan-haut', 'python', @('bilan-haut.py')), @('poles-passe4', 'node', @('passe4.js')),
  @('inventaire-haut', 'node', @('inventaire-haut.js'))
)
# niveau 1 a 20 min, sans arret sur ralentissement (20/11/2026 : bloque a 98,4 % d'ecart a 10 min, ses manques vidaient les
# niveaux 3 a 7 ; avant : 24,4 % a 10 min)
for ($k = 1; $k -le 7; $k++) { $etapes += , @("passe5-$k", 'node', @('passe-haut.js', '--niveau', "$k", '--temps', $(if ($k -eq 1) { '1200' } else { '600' }))) }
$debut = 0
if ($Depuis) {
  if ($Depuis -match '^\d+$') { $debut = [int]$Depuis - 1 } else { $debut = -1; for ($j = 0; $j -lt $etapes.Count; $j++) { if ($etapes[$j][0] -eq $Depuis) { $debut = $j } } }
  if ($debut -lt 0 -or $debut -ge $etapes.Count) { "etape inconnue : $Depuis"; exit 1 }
  $avant = @(Get-Content haut.log -ErrorAction SilentlyContinue | Where-Object { $_ -match '^\S+ : code ' } | Select-Object -First $debut)
  Set-Content haut.log $avant
  "reprise depuis l'etape $($debut + 1) ($($etapes[$debut][0])), sans relancer les precedentes" | Add-Content haut.log
  $inst = "etat-haut\$debut\gares-plan.json"
  if (-not (Test-Path $inst)) { "pas d'instantane du registre pour cette etape ($inst)" | Add-Content haut.log; 'ARRET' | Add-Content haut.log; exit 1 }
  Copy-Item $inst gares-plan.json
} else {
  Remove-Item haut.log -ErrorAction SilentlyContinue
  if ($NouveauDepart -or -not (Test-Path gares-plan-avant-haut.json)) { Copy-Item gares-plan.json gares-plan-avant-haut.json }
  Copy-Item gares-plan-avant-haut.json gares-plan.json
  # etat d'avant le haut : pris une seule fois (le 2e lancement du 20/11 l'avait ecrase par les tournees du 1er essai) ;
  # resultat de l'essai precedent du haut : resultat-haut-precedent\
  if (-not (Test-Path avant-haut\tournees-700r.log)) { New-Item -ItemType Directory -Force avant-haut | Out-Null; Copy-Item resultat-rapide\tournees-700.json, resultat-rapide\tournees-700r.log, resultat-rapide\reseau-voie-700.json, resultat-rapide\reseau-voie-700r.log -Destination avant-haut -ErrorAction SilentlyContinue }
  Remove-Item resultat-haut-precedent -Recurse -ErrorAction SilentlyContinue
  if (Test-Path resultat-haut) { Copy-Item resultat-haut resultat-haut-precedent -Recurse }
}
Set-Content haut.log.debut (Get-Date -Format o)
for ($i = $debut; $i -lt $etapes.Count; $i++) {
  $e = $etapes[$i]; $t0 = Get-Date; $n = $e[0]; $a = $e[2]
  New-Item -ItemType Directory -Force "etat-haut\$i" | Out-Null
  Copy-Item gares-plan.json "etat-haut\$i\gares-plan.json"
  if ($n -eq 'poles-passe4') { $env:PLAN_POLES = '1' }
  if ($n -eq 'passe5-1') { Remove-Item Env:STAGNATION -ErrorAction SilentlyContinue }
  & $e[1] @a *> "chaine-$n.log"
  $code = $LASTEXITCODE
  $env:STAGNATION = '480'
  Remove-Item Env:PLAN_POLES -ErrorAction SilentlyContinue
  "$n : code $code en $([math]::Round(((Get-Date) - $t0).TotalSeconds)) s" | Add-Content haut.log
  if ($code -ne 0) { 'ARRET' | Add-Content haut.log; exit 1 }
}
Copy-Item gares-plan.json gares-plan-700r.json
# tournees sans arret sur ralentissement (comme la chaine rapide), wagons partages
Remove-Item Env:STAGNATION -ErrorAction SilentlyContinue
node tournees.js 700r --scen d --cpsat 600 *> tournees-700r.log
(Select-String -Path tournees-700r.log -Pattern '^\(d\)').Line | Add-Content haut.log
"tournees avant le haut : $((Select-String -Path avant-haut\tournees-700r.log -Pattern '^\(d\)').Line)" | Add-Content haut.log
Copy-Item tournees-700r.json tournees-700.json
node reseau-voie.js 700 *> reseau-voie-700r.log
(Get-Content reseau-voie-700r.log -Tail 3 | Out-String).Trim() | Add-Content haut.log
node carte-plan.js *> carte-plan-700r.log
Select-String -Path chaine-bilan-haut.log -Pattern '^points|^  [A-Z]' | ForEach-Object { 'bilan : ' + $_.Line.Trim() } | Add-Content haut.log
for ($k = 1; $k -le 7; $k++) { Select-String -Path "chaine-passe5-$k.log" -Pattern 'manque [1-9]|^statut|^== (liaisons|paires|points)|controle' | ForEach-Object { "passe5-$k : " + ($_.Line -replace '^== ', '') } | Add-Content haut.log }
$kk = 'C:\Users\nicolasv\satisfactory-toolkit\tools\re\frida\plans\cache\carte'
Copy-Item $kk\carte-plan.html $kk\carte-plan-haut.html; Copy-Item $kk\carte-plan-autonome.html $kk\carte-plan-haut-autonome.html
New-Item -ItemType Directory -Force resultat-haut | Out-Null
Copy-Item bilan-haut.json, besoins-haut.json, reste5-*.json, passe5-*.json, gares-plan.json, tournees-700.json, reseau-voie-700.json, haut.log, tournees-700r.log, reseau-voie-700r.log, chaine-passe5-*.log, chaine-bilan-haut.log -Destination resultat-haut -ErrorAction SilentlyContinue
'FIN' | Add-Content haut.log
