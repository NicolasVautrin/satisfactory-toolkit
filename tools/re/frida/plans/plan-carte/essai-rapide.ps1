# Plan a 700 m avec carburant ET nucleaire places par le solveur (utilisateur, 19/11/2026 : « faire la meme chose avec les
# 3.5 modules du nuke, et dans ce cas on libere vraiment toutes les ressources », « il faut 7 modules ») : gisements rendus
# par les deux complexes, passe des modules, passe 1, poles de gare, passe des modules et passe 1 refaites sur les nouveaux
# poles de gare, passes 2 a 4 (livraisons au nucleaire au prorata des modules de chaque site), petrole, aluminium, metre,
# tournees, reseau, carte. DEROGATION URANIUM (utilisateur, 19/11/2026 : « cout 0, on s'en fout de la taille des belts »,
# « le but est d'etre pres des intrants plutot que pres de l'uranium ») ; carburant en 15 modules de 500. Resultats dans
# rapide.log ; uranium a 10 % du cout d'un convoyeur, sans cout d'ouverture de site, plafonds de 20 min, arret sur ralentissement, sources les plus proches, poles de gare ponderes par les flux ; eau du carburant et des ateliers d'acide par tuyau (plus de limite de 300 m) :, resultat-rapide\, carte-plan-rapide(-autonome).html
#
# Option -Depuis <etape | rang> (utilisateur, 19/11/2026 : « t'as moyen de relancer uniquement une etape pour voir si on
# fait mieux ? », « il faut une option pour eviter de relancer les etapes precedentes ») :
#   powershell -File essai-rapide.ps1 -Depuis passe4      (nom : sa derniere occurrence ; rang : 1 a 12 dans $etapes)
# - les etapes d'avant ne sont pas relancees : leurs resultats sont encore sur le disque ;
# - le registre des gares (gares-plan.json, complete par chaque passe et remis a zero par la passe 1) est remis dans l'etat
#   ou l'etape l'avait trouve : instantane pris avant chaque etape (etat-chaine\<rang>\) ; sans instantane (chaine lancee
#   avant cette option), il est reconstitue en rejouant SANS SOLVEUR (REUTILISER_SOL=1, quelques secondes) les passes
#   depuis la derniere passe 1, avec controle : aucun autre fichier ne doit changer, et chaque passe rejouee doit
#   retrouver les memes paires de gares que dans son journal ;
# - l'etape relancee repart de sa solution precedente (DEPART) : le solveur ne peut que l'ameliorer ;
# - le resultat precedent est garde dans resultat-rapide-precedent\ et compare dans rapide.log.
param([string]$Depuis = '', [switch]$SansSynthese)
$dir = $PSScriptRoot
Set-Location $dir
# arret sur ralentissement (19/11/2026 : « lorsque la convergence ralentit on peut s'arreter ») : plus de 1 % de gain en 8 min,
# jamais avant 3 min ; les temps des passes deviennent des plafonds. 8 min et non 5 : la passe 4 et les tournees font des
# paliers jusqu'a 7,5 min avant un nouveau gain (analyse-convergence.js) ; avec 5 min, la chaine du 19/11 les avait coupees
# a 69 % et a 53 % d'ecart. Pas de seuil d'ecart : l'ecart atteint depend de la passe et du modele (passe 4 : 13 a 29 %)
$env:STAGNATION = '480'; $env:STAGNATION_MIN = '180'
$etapes = @(
  @('liberes-modules', @()), @('passe-modules', @('--temps', '300', '--uranium-libre')), @('passe1', @()), @('poles-gare', @('--R', '700')),
  @('passe-modules', @('--temps', '1200', '--uranium-libre')), @('passe1', @()), @('passe2', @()), @('inventaire-poutres-nuke', @()),
  @('passe3', @('--temps', '1200')), @('passe-petrole', @()), @('passe4', @('--temps', '1200')), @('passe-alu', @())
)
$garder = @('passe1.json', 'passe2.json', 'passe3.json', 'passe4.json', 'passe-alu.json', 'passe-petrole.json', 'passe-carburant.json',
  'passe-modules.json', 'passe-nuke.json', 'gares-plan.json', 'poles-gare.json', 'tournees-700.json', 'minerai.json', 'minerai-carburant.json',
  'reseau-voie-700.json', 'rapide.log', 'tournees-700r.log', 'reseau-voie-700r.log', 'passe-modules-sol.json', 'passe1-sol.json',
  'poles-gare-sol.json', 'passe2-sol.json', 'passe3-sol.json', 'passe-petrole-sol.json', 'passe4-sol.json', 'passe-alu-sol.json')
$debut = 0
if ($Depuis) {
  if ($Depuis -match '^\d+$') { $debut = [int]$Depuis - 1 } else { $debut = -1; for ($j = 0; $j -lt $etapes.Count; $j++) { if ($etapes[$j][0] -eq $Depuis) { $debut = $j } } }
  if ($debut -lt 0 -or $debut -ge $etapes.Count) { "etape inconnue : $Depuis"; exit 1 }
  # resultat precedent, pour comparer (avec les journaux et solutions encore sur le disque)
  Remove-Item resultat-rapide-precedent -Recurse -ErrorAction SilentlyContinue
  New-Item -ItemType Directory -Force resultat-rapide-precedent | Out-Null
  Copy-Item $garder -Destination resultat-rapide-precedent -ErrorAction SilentlyContinue
  Copy-Item chaine-*.log -Destination resultat-rapide-precedent
  # journal : les lignes des etapes non relancees sont gardees (la page de suivi les montre faites)
  $avant = @(Get-Content rapide.log -ErrorAction SilentlyContinue | Where-Object { $_ -match '^\S+ : code ' } | Select-Object -First $debut)
  Set-Content rapide.log $avant
  "reprise depuis l'etape $($debut + 1) ($($etapes[$debut][0])), sans relancer les precedentes" | Add-Content rapide.log
} else {
  Remove-Item rapide.log -ErrorAction SilentlyContinue
  New-Item -ItemType Directory -Force avant-rapide | Out-Null
  Copy-Item passe1.json, passe2.json, passe3.json, passe4.json, passe-alu.json, passe-petrole.json, passe-carburant.json, gares-plan.json, poles-gare.json, tournees-700.json, minerai.json, minerai-carburant.json, reseau-voie-700.json -Destination avant-rapide -ErrorAction SilentlyContinue
}
Set-Content rapide.log.debut (Get-Date -Format o)
# registre des gares a l'etat ou l'etape de reprise l'avait trouve (inutile si une passe 1, qui le remet a zero, est relancee)
$dernierP1 = -1; for ($j = 0; $j -lt $etapes.Count; $j++) { if ($etapes[$j][0] -eq 'passe1') { $dernierP1 = $j } }
if ($debut -gt $dernierP1) {
  $inst = "etat-chaine\$debut\gares-plan.json"
  if (Test-Path $inst) { Copy-Item $inst gares-plan.json; "registre des gares repris de l'instantane $inst" | Add-Content rapide.log }
  else {
    $t0 = Get-Date; $code = 0
    $empreintes = @{}; Get-ChildItem *.json | Where-Object { $_.Name -ne 'gares-plan.json' } | ForEach-Object { $empreintes[$_.Name] = (Get-FileHash $_.FullName).Hash }
    $env:REUTILISER_SOL = '1'
    for ($j = $dernierP1; $j -lt $debut; $j++) {
      $n = $etapes[$j][0]; $a = $etapes[$j][1]
      node "$n.js" @a *> "rejeu-$n.log"
      if ($LASTEXITCODE -ne 0) { $code = 1; "rejeu de $n en erreur (rejeu-$n.log)" | Add-Content rapide.log; break }
      $jr = if (Test-Path "chaine-$n-$($j + 1).log") { "chaine-$n-$($j + 1).log" } else { "chaine-$n.log" }
      $p0 = (Select-String -Path $jr -Pattern 'paires de gares|paire de gares' | ForEach-Object { $_.Line -replace '^.*paires? de gares', '' }) -join '|'
      $p1 = (Select-String -Path "rejeu-$n.log" -Pattern 'paires de gares|paire de gares' | ForEach-Object { $_.Line -replace '^.*paires? de gares', '' }) -join '|'
      if ($p0 -ne $p1) { $code = 1; "rejeu de $n : paires de gares differentes de son journal ($jr)" | Add-Content rapide.log; break }
    }
    Remove-Item Env:REUTILISER_SOL
    if ($code -eq 0) {
      $chg = @(Get-ChildItem *.json | Where-Object { $_.Name -ne 'gares-plan.json' -and $empreintes.ContainsKey($_.Name) -and $empreintes[$_.Name] -ne (Get-FileHash $_.FullName).Hash } | ForEach-Object { $_.Name })
      if ($chg.Count) { $code = 1; "rejeu : fichiers changes $($chg -join ', ')" | Add-Content rapide.log }
      else { "registre des gares reconstitue sans solveur en $([math]::Round(((Get-Date) - $t0).TotalSeconds)) s (passes $($dernierP1 + 1) a $debut rejouees, resultats identiques)" | Add-Content rapide.log }
    }
    if ($code -ne 0) { 'ARRET' | Add-Content rapide.log; exit 1 }
  }
}
for ($i = $debut; $i -lt $etapes.Count; $i++) {
  $e = $etapes[$i]; $t0 = Get-Date; $n = $e[0]; $a = $e[1]
  # instantane du registre des gares avant l'etape, pour une reprise ulterieure
  New-Item -ItemType Directory -Force "etat-chaine\$i" | Out-Null
  if (Test-Path gares-plan.json) { Copy-Item gares-plan.json "etat-chaine\$i\gares-plan.json" }
  # etape de reprise : solution precedente comme point de depart
  $repart = $Depuis -and $i -eq $debut -and (Test-Path "$n-sol.json")
  if ($repart) { Copy-Item "$n-sol.json" "$n-depart.json"; $env:DEPART = "$dir\$n-depart.json" }
  # passe 4 a son plafond, sans arret sur ralentissement (20/11/2026 : la chaine du soir l'avait coupee a 675 s et 68,9 %
  # d'ecart, contre 1 040 s et 32,5 % au tour precedent ; manques en cascade jusqu'au haut du plan ; « go relance depuis la
  # passe 4 »)
  if ($n -eq 'passe4') { Remove-Item Env:STAGNATION -ErrorAction SilentlyContinue }
  node "$n.js" @a *> "chaine-$n.log"
  $code = $LASTEXITCODE
  $env:STAGNATION = '480'
  Remove-Item Env:DEPART -ErrorAction SilentlyContinue
  if ($n -eq 'passe-modules' -or $n -eq 'passe1') { Copy-Item "chaine-$n.log" "chaine-$n-$($i + 1).log" }
  "$n : code $code en $([math]::Round(((Get-Date) - $t0).TotalSeconds)) s" | Add-Content rapide.log
  if ($code -ne 0) { 'ARRET' | Add-Content rapide.log; exit 1 }
  if ($repart) {
    $av = Get-Content "$n-depart.json" -Raw | ConvertFrom-Json; $ap = Get-Content "$n-sol.json" -Raw | ConvertFrom-Json
    "$n avant : objectif $([math]::Round($av.objective)) ecart $([math]::Round(100 * $av.gap, 2)) % | apres : objectif $([math]::Round($ap.objective)) ecart $([math]::Round(100 * $ap.gap, 2)) % (objectif $([math]::Round(100 * ($ap.objective - $av.objective) / [math]::Abs($av.objective), 2)) %)" | Add-Content rapide.log
  }
}
Copy-Item gares-plan.json gares-plan-700r.json
(node convoyeurs-km.js 2>&1 | Out-String).Trim() | Add-Content rapide.log
# tournees sans arret sur ralentissement : palier de 10,7 min avant le gain final le 19/11 (60 % -> 14 %), plus long que
# la fenetre de 8 min ; elles vont a leur plafond. Wagons partages par defaut (tournees.js --mixte 1600, 19/11 :
# « on generalise les wagons partages » : 49 gares au lieu de 70)
# -SansSynthese (20/11/2026) : chaine suivie du haut du plan (essai-tout.ps1), qui fait les tournees, le reseau et la carte
if (-not $SansSynthese) {
Remove-Item Env:STAGNATION -ErrorAction SilentlyContinue
node tournees.js 700r --scen d --cpsat 600 *> tournees-700r.log
(Select-String -Path tournees-700r.log -Pattern '^\(d\)').Line | Add-Content rapide.log
if ($Depuis -and (Test-Path resultat-rapide-precedent\tournees-700r.log)) { "tournees avant : $((Select-String -Path resultat-rapide-precedent\tournees-700r.log -Pattern '^\(d\)').Line)" | Add-Content rapide.log }
Copy-Item tournees-700r.json tournees-700.json
node reseau-voie.js 700 *> reseau-voie-700r.log
(Get-Content reseau-voie-700r.log -Tail 3 | Out-String).Trim() | Add-Content rapide.log
if ($Depuis -and (Test-Path resultat-rapide-precedent\reseau-voie-700r.log)) { "reseau avant : $((Get-Content resultat-rapide-precedent\reseau-voie-700r.log -Tail 3 | Out-String).Trim())" | Add-Content rapide.log }
node carte-plan.js *> carte-plan-700r.log
}
Select-String -Path chaine-passe-modules.log, chaine-passe1.log, chaine-passe2.log, chaine-passe3.log, chaine-passe-petrole.log, chaine-passe4.log, chaine-passe-alu.log -Pattern 'manque [1-9]|statut|convoyeurs de minerai|charbon compacte importe|^== |livraisons au nucleaire|lignes locales' | ForEach-Object { "$($_.Filename): " + ($_.Line -replace '^.*== ', '') } | Add-Content rapide.log
$k = 'C:\Users\nicolasv\satisfactory-toolkit\tools\re\frida\plans\cache\carte'
if (-not $SansSynthese) {
if ($Depuis) { Copy-Item $k\carte-plan-rapide-autonome.html $k\carte-plan-rapide-precedent-autonome.html -ErrorAction SilentlyContinue }
Copy-Item $k\carte-plan.html $k\carte-plan-rapide.html; Copy-Item $k\carte-plan-autonome.html $k\carte-plan-rapide-autonome.html
}
New-Item -ItemType Directory -Force resultat-rapide | Out-Null; Copy-Item $garder -Destination resultat-rapide -ErrorAction SilentlyContinue
'FIN' | Add-Content rapide.log
