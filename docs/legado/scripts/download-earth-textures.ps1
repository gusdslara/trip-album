# PowerShell script to download high-resolution Earth textures
# Run this script to automatically download 16K and 21K textures

Write-Host "🌍 Earth Texture Downloader" -ForegroundColor Cyan
Write-Host "============================`n" -ForegroundColor Cyan

# Create images/earth directory if it doesn't exist
$earthDir = "..\images\earth"
if (!(Test-Path $earthDir)) {
    New-Item -ItemType Directory -Path $earthDir -Force | Out-Null
}

# Change to earth directory
Set-Location $earthDir

Write-Host "📁 Download directory: $(Get-Location)`n" -ForegroundColor Yellow

# NASA Blue Marble URLs (21K - highest quality)
# Note: These are example URLs. NASA's actual download links require manual navigation.
# You'll need to visit the website and get the direct download links.

Write-Host "🔗 DOWNLOAD LINKS FOR 21K TEXTURES (Highest Quality)" -ForegroundColor Green
Write-Host "================================================`n" -ForegroundColor Green
Write-Host "Visit NASA Visible Earth:" -ForegroundColor White
Write-Host "https://visibleearth.nasa.gov/collection/1484/blue-marble`n" -ForegroundColor Cyan

Write-Host "Instructions for 21K textures:" -ForegroundColor Yellow
Write-Host "1. Click on 'Blue Marble Next Generation' image" -ForegroundColor White
Write-Host "2. Click the 'Download' button" -ForegroundColor White
Write-Host "3. Select 21600x10800 resolution" -ForegroundColor White
Write-Host "4. Save as: earth_texture_21k.jpg`n" -ForegroundColor White

# Planet Pixel Emporium URLs (16K - made for 3D)
Write-Host "🔗 DOWNLOAD LINKS FOR 16K TEXTURES (Best for 3D)" -ForegroundColor Green
Write-Host "================================================`n" -ForegroundColor Green

$baseUrl = "https://planetpixelemporium.com/download/download.php"

# 16K texture URLs (these are the actual download links)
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

# Ask user if they want to download 16K textures
Write-Host "`nReady to download 16K textures?" -ForegroundColor Yellow
Write-Host "Total size: ~576 MB" -ForegroundColor White
$response = Read-Host "Download 16K textures now? (y/n)"

if ($response -eq "y" -or $response -eq "Y") {
    Write-Host "`n🚀 Starting downloads...`n" -ForegroundColor Cyan
    
    foreach ($texture in $textures) {
        Write-Host "📦 Downloading $($texture.Name) ($($texture.Size))..." -ForegroundColor Yellow
        
        try {
            # Use Invoke-WebRequest to download
            $outputPath = Join-Path (Get-Location) $texture.File
            
            # Check if file already exists
            if (Test-Path $outputPath) {
                Write-Host "   ⚠️  File already exists: $($texture.File)" -ForegroundColor Yellow
                $overwrite = Read-Host "   Overwrite? (y/n)"
                if ($overwrite -ne "y" -and $overwrite -ne "Y") {
                    Write-Host "   ⏭️  Skipped`n" -ForegroundColor Gray
                    continue
                }
            }
            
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
    
    Write-Host "`n✅ 16K texture downloads complete!" -ForegroundColor Green
} else {
    Write-Host "`n⏭️  Skipped 16K downloads" -ForegroundColor Gray
    Write-Host "You can download manually from:" -ForegroundColor White
    Write-Host "https://planetpixelemporium.com/earth.html`n" -ForegroundColor Cyan
}

# Summary
Write-Host "`n📋 SUMMARY" -ForegroundColor Cyan
Write-Host "=========`n" -ForegroundColor Cyan

Write-Host "Downloaded files should be in:" -ForegroundColor White
Write-Host "$(Get-Location)`n" -ForegroundColor Yellow

Write-Host "Expected files:" -ForegroundColor White
$expectedFiles = @(
    "earth_texture_16k.jpg",
    "earth_bump_16k.jpg", 
    "earth_specular_16k.jpg",
    "earth_texture_21k.jpg (manual download)",
    "earth_bump_21k.jpg (manual download)",
    "earth_specular_21k.jpg (manual download)"
)

foreach ($file in $expectedFiles) {
    $exists = Test-Path $file.Split(" ")[0]
    if ($exists) {
        Write-Host "  ✓ $file" -ForegroundColor Green
    } else {
        Write-Host "  ✗ $file" -ForegroundColor Red
    }
}

Write-Host "`n📚 Next Steps:" -ForegroundColor Cyan
Write-Host "1. Download 21K textures manually from NASA (optional)" -ForegroundColor White
Write-Host "2. Restart your app: npm run dev" -ForegroundColor White
Write-Host "3. Zoom in to see the amazing detail!" -ForegroundColor White
Write-Host "4. Check console for texture loading messages`n" -ForegroundColor White

Write-Host "🎉 All done! Happy exploring!" -ForegroundColor Green
