# Erzeugt die PNG-Icons aus denselben Formen wie public/favicon.svg. Nur nötig, wenn sich das Icon ändert.
Add-Type -AssemblyName System.Drawing
$ziel = Join-Path $PSScriptRoot '..\public'
foreach ($i in @(@(192, 'icon-192.png'), @(512, 'icon-512.png'), @(180, 'apple-touch-icon.png'))) {
  $g = $i[0]; $f = $g / 512
  $bild = New-Object Drawing.Bitmap $g, $g
  $c = [Drawing.Graphics]::FromImage($bild)
  $c.SmoothingMode = 'AntiAlias'
  $c.Clear([Drawing.ColorTranslator]::FromHtml('#14121f'))
  $farbe = New-Object Drawing.SolidBrush ([Drawing.ColorTranslator]::FromHtml('#9d8cff'))
  foreach ($r in @(@(176, 236, 160, 40, 12), @(132, 166, 48, 180, 20), @(332, 166, 48, 180, 20), @(92, 202, 32, 108, 14), @(388, 202, 32, 108, 14))) {
    $x, $y, $w, $h, $d = $r | ForEach-Object { $_ * $f }
    $d = $d * 2
    $p = New-Object Drawing.Drawing2D.GraphicsPath
    $p.AddArc($x, $y, $d, $d, 180, 90); $p.AddArc($x + $w - $d, $y, $d, $d, 270, 90)
    $p.AddArc($x + $w - $d, $y + $h - $d, $d, $d, 0, 90); $p.AddArc($x, $y + $h - $d, $d, $d, 90, 90)
    $p.CloseFigure(); $c.FillPath($farbe, $p)
  }
  $bild.Save((Join-Path $ziel $i[1]), [Drawing.Imaging.ImageFormat]::Png)
  $c.Dispose(); $bild.Dispose()
}
