# Tournees seules sur le plan en place, puis reseau de double voie et carte (utilisateur, 20/11/2026 : « on a dit
# 1600/min max » apres un wagon de caoutchouc a 1 755 /min) : tournees.js (wagons partages, 1 600 /min par quai, sans
# arret sur ralentissement, plafond 15 min), reseau-voie.js, carte-plan.js. Journal tournees-700r.log (suivi :
# node suivi.js tournees-700r.log --tournees). Etat precedent dans resultat-tournees-avant-1600\.
$dir = $PSScriptRoot
Set-Location $dir
Remove-Item Env:STAGNATION -ErrorAction SilentlyContinue
Remove-Item Env:REUTILISER_SOL -ErrorAction SilentlyContinue
New-Item -ItemType Directory -Force resultat-tournees-avant-1600 | Out-Null
Copy-Item tournees-700.json, tournees-700r.json, tournees-700r.log, reseau-voie-700.json, reseau-voie-700r.log -Destination resultat-tournees-avant-1600 -ErrorAction SilentlyContinue
Copy-Item gares-plan.json gares-plan-700r.json
Remove-Item tournees-700r.log -ErrorAction SilentlyContinue
Set-Content tournees-700r.log.debut (Get-Date -Format o)
node tournees.js 700r --scen d --cpsat 600 *> tournees-700r.log
if ($LASTEXITCODE -ne 0) { 'ARRET' | Add-Content tournees-700r.log; exit 1 }
Copy-Item tournees-700r.json tournees-700.json
node reseau-voie.js 700 *> reseau-voie-700r.log
(Select-String -Path reseau-voie-700r.log -Pattern 'double voie').Line | Add-Content tournees-700r.log
node carte-plan.js *> carte-plan-700r.log
$k = 'C:\Users\nicolasv\satisfactory-toolkit\tools\re\frida\plans\cache\carte'; Copy-Item $k\carte-plan.html $k\carte-plan-rapide.html; Copy-Item $k\carte-plan-autonome.html $k\carte-plan-rapide-autonome.html
Copy-Item tournees-700.json, tournees-700r.log, reseau-voie-700.json, reseau-voie-700r.log -Destination resultat-rapide
'FIN' | Add-Content tournees-700r.log
