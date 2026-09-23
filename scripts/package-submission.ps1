$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.IO.Compression
Add-Type -AssemblyName System.IO.Compression.FileSystem
$projectRoot = Split-Path -Parent $PSScriptRoot
$outputDirectory = Join-Path $projectRoot 'submission'
New-Item -ItemType Directory -Path $outputDirectory -Force | Out-Null
$archivePath = Join-Path $outputDirectory ('CampMate-submission-' + (Get-Date -Format 'yyyyMMdd-HHmmss') + '.zip')
$paths = @(& git -C $projectRoot ls-files --cached --others --exclude-standard)
if ($LASTEXITCODE -ne 0) { throw 'Could not list project files.' }
$gitDirectory = Join-Path $projectRoot '.git'
if (-not (Test-Path -LiteralPath (Join-Path $gitDirectory 'HEAD'))) { throw 'A complete .git directory is required.' }
$paths += Get-ChildItem -LiteralPath $gitDirectory -Recurse -Force -File | Where-Object { $_.Name -notlike '*.lock' } | ForEach-Object { $_.FullName.Substring($projectRoot.Length + 1) }
$archive = [System.IO.Compression.ZipFile]::Open($archivePath, [System.IO.Compression.ZipArchiveMode]::Create)
try {
  foreach ($relative in ($paths | Sort-Object -Unique)) {
    $normalized = $relative.Replace('\', '/')
    if ($normalized -match '^(node_modules|submission|\.expo|\.codex|\.claude|\.agents)/') { continue }
    $fullPath = Join-Path $projectRoot $relative
    if (Test-Path -LiteralPath $fullPath -PathType Leaf) {
      [System.IO.Compression.ZipFileExtensions]::CreateEntryFromFile($archive, $fullPath, 'CampMate/' + $normalized, [System.IO.Compression.CompressionLevel]::Optimal) | Out-Null
    }
  }
} finally { $archive.Dispose() }
$check = [System.IO.Compression.ZipFile]::OpenRead($archivePath)
try {
  $names = @($check.Entries | ForEach-Object { $_.FullName })
  foreach ($required in @('CampMate/.git/HEAD','CampMate/.git/config','CampMate/README.md','CampMate/package-lock.json','CampMate/src/lib/weather.ts')) {
    if ($names -notcontains $required) { throw "Archive is missing $required" }
  }
  if ($names -match '/node_modules/') { throw 'Archive must not contain node_modules.' }
  Write-Output "Verified $($names.Count) files; .git included; node_modules excluded."
} finally { $check.Dispose() }
Write-Output $archivePath
