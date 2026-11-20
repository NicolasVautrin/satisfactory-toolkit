# Rejoue la chaine des passes du plan (passe 1 -> aluminium), journal par passe dans chaine-*.log
$dir = $PSScriptRoot
Set-Location $dir
$sauve = Join-Path $dir 'avant-chaine'
New-Item -ItemType Directory -Force $sauve | Out-Null
Copy-Item passe1.json, passe2.json, passe3.json, passe4.json, passe-petrole.json, passe-alu.json, reste3.json, calcaire-reste1.json -Destination $sauve -ErrorAction SilentlyContinue
foreach ($etape in 'passe1', 'passe2', 'inventaire-poutres-nuke', 'passe3', 'passe-petrole', 'passe4', 'passe-alu') {
  $t0 = Get-Date
  $args2 = if ($etape -in 'passe3', 'passe4') { @('--temps', '600') } else { @() }; node "$etape.js" @args2 *> "chaine-$etape.log"
  $code = $LASTEXITCODE
  "$etape : code $code en $([math]::Round(((Get-Date) - $t0).TotalSeconds)) s" | Add-Content chaine.log
  if ($code -ne 0) { "ARRET apres $etape" | Add-Content chaine.log; exit 1 }
}
'FIN' | Add-Content chaine.log
