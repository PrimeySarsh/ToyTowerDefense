param(
  [Parameter(Mandatory = $true)]
  [string]$ProjectRoot
)

$ErrorActionPreference = 'Stop'

$sourceDirectory = Join-Path $ProjectRoot 'output/imagegen/units'
$alphaDirectory = Join-Path $sourceDirectory 'alpha'
$targetDirectory = Join-Path $ProjectRoot 'public/assets/icons/units'
$chromaScript = 'C:\Users\Primey\.codex\skills\.system\imagegen\scripts\remove_chroma_key.py'

New-Item -ItemType Directory -Force -Path $alphaDirectory, $targetDirectory | Out-Null

$chromaIcons = @(
  'BarrierBlock',
  'BasicTower',
  'ProjectileTower',
  'MagicCannon',
  'RibbonTrap',
  'SoldierTower',
  'Caterpillar',
  'GiantSoldier',
  'ToySoldier'
)

foreach ($iconId in $chromaIcons) {
  $sourcePath = Join-Path $sourceDirectory "$iconId-source.png"
  $alphaPath = Join-Path $alphaDirectory "$iconId.png"
  & python $chromaScript --input $sourcePath --out $alphaPath --auto-key border --soft-matte --transparent-threshold 12 --opaque-threshold 220 --despill --force
  if ($LASTEXITCODE -ne 0) {
    throw "Chroma removal failed for $iconId"
  }
}

Copy-Item -LiteralPath (Join-Path $sourceDirectory 'Spider-source.png') -Destination (Join-Path $alphaDirectory 'Spider.png') -Force

Add-Type -AssemblyName System.Drawing

$iconIds = @('BarrierBlock', 'BasicTower', 'ProjectileTower', 'MagicCannon', 'RibbonTrap', 'SoldierTower', 'Caterpillar', 'Spider', 'GiantSoldier', 'ToySoldier')
foreach ($iconId in $iconIds) {
  $inputPath = Join-Path $alphaDirectory "$iconId.png"
  $outputPath = Join-Path $targetDirectory "$iconId.png"
  $source = [System.Drawing.Image]::FromFile($inputPath)
  try {
    $bitmap = [System.Drawing.Bitmap]::new(384, 384, [System.Drawing.Imaging.PixelFormat]::Format32bppArgb)
    try {
      $graphics = [System.Drawing.Graphics]::FromImage($bitmap)
      try {
        $graphics.Clear([System.Drawing.Color]::Transparent)
        $graphics.CompositingMode = [System.Drawing.Drawing2D.CompositingMode]::SourceCopy
        $graphics.CompositingQuality = [System.Drawing.Drawing2D.CompositingQuality]::HighQuality
        $graphics.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
        $graphics.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::HighQuality
        $graphics.PixelOffsetMode = [System.Drawing.Drawing2D.PixelOffsetMode]::HighQuality
        $graphics.DrawImage($source, 0, 0, 384, 384)
      }
      finally {
        $graphics.Dispose()
      }
      $bitmap.Save($outputPath, [System.Drawing.Imaging.ImageFormat]::Png)
    }
    finally {
      $bitmap.Dispose()
    }
  }
  finally {
    $source.Dispose()
  }
}

Get-Item -LiteralPath ($iconIds | ForEach-Object { Join-Path $targetDirectory "$_.png" }) |
  Select-Object Name, Length
