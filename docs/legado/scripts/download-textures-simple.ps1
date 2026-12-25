# PowerShell script to download high-resolution Earth textures
# Run this script to automatically download 16K textures

Write-Host "[Earth Texture Downloader]" -ForegroundColor Cyan
Write-Host "============================`n" -ForegroundColor Cyan

# Create images/earth directory if it doesn't exist
$earthDir = "..\images\earth"
if (!(Test-Path $earthDir)) {
    New-Item -ItemType Directory -Path $earthDir -Force | Out-Null
}

# Change to earth directory
Set-Location $earthDir

Write-Host "[*] Download directory: $(Get-Location)`n" -ForegroundColor Yellow

# 16K texture URLs
$textures = @(
    @{
        Name = "16K Color Map"
        File = "earth_texture_16k.jpg"
        Url = "http://planetpixelemporium.com/download/download.php?file=/Earth/earth_16k.jpg"
        Size = "~192 MB"
    },
    @{
        Name = "16K Bump Map"
        File = "earth_bump_16k.jpg"
        Url = "http://planetpixelemporium.com/download/download.php?file=/Earth/earthbump_16k.jpg"
        Size = "~192 MB"
    },
    @{
        Name = "16K Specular Map"
        File = "earth_specular_16k.jpg"
        Url = "http://planetpixelemporium.com/download/download.php?file=/Earth/earthspec_16k.jpg"
        Size = "~192 MB"
    }
)

Write-Host "[DOWNLOAD 16K TEXTURES]" -ForegroundColor Green
Write-Host "================================================`n" -ForegroundColor Green

$download16k = Read-Host "Download all 16K textures? (~576 MB total) [Y/N]"

if ($download16k -eq 'Y' -or $download16k -eq 'y') {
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
            Invoke-WebRequest -Uri $texture.Url -OutFile $outputPath -UseBasicParsing
            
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
            Write-Host "   [TIP] Try downloading manually from: https://planetpixelemporium.com/earth.html" -ForegroundColor Yellow
            Write-Host ""
        }
    }
    
    Write-Host "`n[SUCCESS] 16K texture downloads complete!" -ForegroundColor Green
} else {
    Write-Host "`n[SKIP] Skipped 16K downloads" -ForegroundColor Gray
}

# NASA 21K Instructions
Write-Host "`n`n[21K TEXTURES - MANUAL DOWNLOAD]" -ForegroundColor Magenta
Write-Host "================================================" -ForegroundColor Magenta
Write-Host "For the highest quality (21K), download manually from NASA:`n" -ForegroundColor White
Write-Host "1. Visit: https://visibleearth.nasa.gov/collection/1484/blue-marble" -ForegroundColor Cyan
Write-Host "2. Click on 'Blue Marble Next Generation' image" -ForegroundColor White
Write-Host "3. Click the 'Download' button" -ForegroundColor White
Write-Host "4. Select 21600x10800 resolution" -ForegroundColor White
Write-Host "5. Save as: earth_texture_21k.jpg in this directory:`n   $(Get-Location)`n" -ForegroundColor White

Write-Host "`n[DONE] Press any key to exit..." -ForegroundColor Cyan
$null = $Host.UI.RawUI.ReadKey("NoEcho,IncludeKeyDown")
