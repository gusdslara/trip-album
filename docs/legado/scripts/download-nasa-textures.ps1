# PowerShell script to download high-resolution Earth textures from NASA
# Blue Marble Next Generation - 21600x10800 (21K resolution)

Write-Host "[NASA Earth Texture Downloader]" -ForegroundColor Cyan
Write-Host "============================`n" -ForegroundColor Cyan

# Create images/earth directory if it doesn't exist
$earthDir = "..\images\earth"
if (!(Test-Path $earthDir)) {
    New-Item -ItemType Directory -Path $earthDir -Force | Out-Null
}

# Change to earth directory
Set-Location $earthDir

Write-Host "[*] Download directory: $(Get-Location)`n" -ForegroundColor Yellow

# NASA Blue Marble Next Generation URLs (21600x10800 JPEG - ~21-26 MB each)
$textures = @(
    @{
        Name = "December Blue Marble 21K (21600x10800)"
        File = "earth_texture_21k.jpg"
        Url = "https://eoimages.gsfc.nasa.gov/images/imagerecords/73000/73909/world.topo.bathy.200412.3x21600x10800.jpg"
        Size = "~26 MB"
    },
    @{
        Name = "November Blue Marble 21K (21600x10800)"
        File = "earth_texture_21k_november.jpg"
        Url = "https://eoimages.gsfc.nasa.gov/images/imagerecords/73000/73884/world.topo.bathy.200411.3x21600x10800.jpg"
        Size = "~26 MB"
    }
)

Write-Host "[DOWNLOAD 21K TEXTURES FROM NASA]" -ForegroundColor Green
Write-Host "================================================`n" -ForegroundColor Green
Write-Host "These are Blue Marble Next Generation images" -ForegroundColor White
Write-Host "with topography and bathymetry (21600 x 10800 pixels)`n" -ForegroundColor White

$download = Read-Host "Download 21K textures? (Y/N)"

if ($download -eq 'Y' -or $download -eq 'y') {
    Write-Host "`n[*] Starting downloads...`n" -ForegroundColor Cyan
    
    foreach ($texture in $textures) {
        $outputPath = $texture.File
        
        # Check if file already exists
        if (Test-Path $outputPath) {
            Write-Host "[SKIP] $($texture.Name) already exists" -ForegroundColor Yellow
            continue
        }
        
        Write-Host "[DOWNLOAD] $($texture.Name) ($($texture.Size))..." -ForegroundColor Cyan
        Write-Host "   URL: $($texture.Url)" -ForegroundColor Gray
        
        try {
            # Download with progress
            $ProgressPreference = 'SilentlyContinue'
            Invoke-WebRequest -Uri $texture.Url -OutFile $outputPath -UseBasicParsing
            $ProgressPreference = 'Continue'
            
            # Check if download was successful
            if (Test-Path $outputPath) {
                $fileSize = (Get-Item $outputPath).Length / 1MB
                $fileSizeRounded = [math]::Round($fileSize, 2)
                Write-Host "   [OK] Downloaded successfully! ($fileSizeRounded MB)" -ForegroundColor Green
                Write-Host ""
            } else {
                Write-Host "   [FAIL] Download failed!" -ForegroundColor Red
                Write-Host ""
            }
        }
        catch {
            Write-Host "   [ERROR] $($_.Exception.Message)" -ForegroundColor Red
            Write-Host ""
            Write-Host "   [TIP] Try downloading manually from: https://visibleearth.nasa.gov/collection/1484/blue-marble" -ForegroundColor Yellow
            Write-Host ""
        }
    }
    
    Write-Host "`n[SUCCESS] 21K texture downloads complete!" -ForegroundColor Green
} else {
    Write-Host "`n[SKIP] Skipped 21K downloads" -ForegroundColor Gray
}

Write-Host "`n[INFO] Alternative resolutions available:" -ForegroundColor Cyan
Write-Host "  - 10800x10800 (square, 21K): 117-123 MB PNG" -ForegroundColor White
Write-Host "  - 21600x21600 (square, very large): 177-276 MB PNG" -ForegroundColor White
Write-Host "  - Explorer Base Map (21600x10800): 231 MB GeoTIFF" -ForegroundColor White
Write-Host "`nVisit: https://visibleearth.nasa.gov/collection/1484/blue-marble`n" -ForegroundColor Cyan

Write-Host "[DONE] Press any key to exit..." -ForegroundColor Cyan
$null = $Host.UI.RawUI.ReadKey("NoEcho,IncludeKeyDown")
