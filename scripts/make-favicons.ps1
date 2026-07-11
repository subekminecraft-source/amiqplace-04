$src = "C:\Users\Admin\.cursor\projects\c-Users-Admin-Desktop-AMIQPLACE-CURSOR\assets\c__Users_Admin_AppData_Roaming_Cursor_User_workspaceStorage_empty-window_images_high-resolution-color-logo__5_-629cd4d8-4b92-48d9-9c81-e94deb726cf4.png"
$destDir = "C:\Users\Admin\Desktop\AMIQPLACE CURSOR\assets"

if (-not (Test-Path $src)) {
  Write-Error "Source logo not found: $src"
  exit 1
}

if (-not (Test-Path $destDir)) {
  New-Item -ItemType Directory -Path $destDir | Out-Null
}

Add-Type -AssemblyName System.Drawing

$source = [System.Drawing.Image]::FromFile($src)
$transparent = New-Object System.Drawing.Bitmap $source.Width, $source.Height, ([System.Drawing.Imaging.PixelFormat]::Format32bppArgb)

for ($x = 0; $x -lt $source.Width; $x++) {
  for ($y = 0; $y -lt $source.Height; $y++) {
    $p = $source.GetPixel($x, $y)
    if ($p.R -le 32 -and $p.G -le 32 -and $p.B -le 32) {
      $transparent.SetPixel($x, $y, [System.Drawing.Color]::FromArgb(0, 0, 0, 0))
    } else {
      $transparent.SetPixel($x, $y, [System.Drawing.Color]::FromArgb($p.A, $p.R, $p.G, $p.B))
    }
  }
}

$source.Dispose()

function Save-Icon {
  param([string]$Path, [int]$Size)

  $pad = [Math]::Max(1, [int]($Size * 0.08))
  $inner = $Size - (2 * $pad)
  $bmp = New-Object System.Drawing.Bitmap $Size, $Size, ([System.Drawing.Imaging.PixelFormat]::Format32bppArgb)
  $g = [System.Drawing.Graphics]::FromImage($bmp)
  $g.Clear([System.Drawing.Color]::Transparent)
  $g.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
  $g.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::HighQuality
  $g.DrawImage($transparent, $pad, $pad, $inner, $inner)
  $bmp.Save($Path, [System.Drawing.Imaging.ImageFormat]::Png)
  $g.Dispose()
  $bmp.Dispose()
}

Save-Icon "$destDir\favicon-16x16.png" 16
Save-Icon "$destDir\favicon-32x32.png" 32
Save-Icon "$destDir\favicon-48x48.png" 48
Save-Icon "$destDir\apple-touch-icon.png" 180
Save-Icon "$destDir\icon-512x512.png" 512
$transparent.Save("$destDir\amiqplace-icon.png", [System.Drawing.Imaging.ImageFormat]::Png)
$transparent.Dispose()

Write-Output "Favicons generated with transparent background."
