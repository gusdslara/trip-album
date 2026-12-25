# 📥 Download High-Resolution Earth Textures

## Quick Start - Automated Download (16K Only)

### Option 1: PowerShell Script (Windows - Easiest!)

1. **Open PowerShell in the project folder**
   ```powershell
   cd scripts
   ```

2. **Run the download script**
   ```powershell
   .\download-earth-textures.ps1
   ```

3. **Follow the prompts**
   - Script will download 16K textures automatically (~576 MB)
   - 21K textures require manual download (see below)

---

## Manual Download Instructions

### 16K Textures (For City-Level Detail)

**Source:** Planet Pixel Emporium  
**URL:** https://planetpixelemporium.com/earth.html

**Steps:**
1. Scroll down to **"Texture Maps"** section
2. Right-click on each link and select "Save Link As..."
3. Download these 3 files:

| File to Download | Save As | Size |
|-----------------|---------|------|
| 16k Color Map | `earth_texture_16k.jpg` | ~192 MB |
| 16k Bump Map | `earth_bump_16k.jpg` | ~192 MB |
| 16k Specular Map | `earth_specular_16k.jpg` | ~192 MB |

**Direct Links (if available):**
- Color: http://planetpixelemporium.com/download/download.php?file=/Earth/earth_16k.jpg
- Bump: http://planetpixelemporium.com/download/download.php?file=/Earth/earthbump_16k.jpg
- Specular: http://planetpixelemporium.com/download/download.php?file=/Earth/earthspec_16k.jpg

4. Save all files to: `images/earth/` folder

---

### 21K Textures (For Street/Home-Level Detail)

**Source:** NASA Visible Earth  
**URL:** https://visibleearth.nasa.gov/collection/1484/blue-marble

**Steps:**
1. Go to the NASA Blue Marble collection
2. Click on **"Blue Marble Next Generation"** or similar high-res image
3. Click the **"Download"** button
4. Select **21600×10800** resolution
5. Rename the downloaded file to: `earth_texture_21k.jpg`
6. Save to: `images/earth/` folder

**For Bump and Specular Maps (21K):**
- Option 1: Download from NASA if available
- Option 2: Reuse 16K versions (good enough):
  ```
  Copy earth_bump_16k.jpg as earth_bump_21k.jpg
  Copy earth_specular_16k.jpg as earth_specular_21k.jpg
  ```

---

## Alternative Download Methods

### Using wget (Git Bash or WSL)

```bash
cd images/earth

# Download 16K textures
wget http://planetpixelemporium.com/download/download.php?file=/Earth/earth_16k.jpg -O earth_texture_16k.jpg
wget http://planetpixelemporium.com/download/download.php?file=/Earth/earthbump_16k.jpg -O earth_bump_16k.jpg
wget http://planetpixelemporium.com/download/download.php?file=/Earth/earthspec_16k.jpg -O earth_specular_16k.jpg
```

### Using curl (Command Prompt or PowerShell)

```bash
cd images/earth

# Download 16K textures
curl -L "http://planetpixelemporium.com/download/download.php?file=/Earth/earth_16k.jpg" -o earth_texture_16k.jpg
curl -L "http://planetpixelemporium.com/download/download.php?file=/Earth/earthbump_16k.jpg" -o earth_bump_16k.jpg
curl -L "http://planetpixelemporium.com/download/download.php?file=/Earth/earthspec_16k.jpg" -o earth_specular_16k.jpg
```

---

## Verify Downloads

After downloading, check that you have these files in `images/earth/`:

```
images/earth/
├── earth_texture_4k.jpg      ✓ (existing)
├── earth_texture_10k.jpg     ✓ (existing)
├── earth_texture_16k.jpg     ← NEW!
├── earth_texture_21k.jpg     ← NEW! (optional)
├── earth_bump_4k.jpg         ✓ (existing)
├── earth_bump_10k.jpg        ✓ (existing)
├── earth_bump_16k.jpg        ← NEW!
├── earth_bump_21k.jpg        ← NEW! (optional)
├── earth_specular_4k.jpg     ✓ (existing)
├── earth_specular_10k.jpg    ✓ (existing)
├── earth_specular_16k.jpg    ← NEW!
└── earth_specular_21k.jpg    ← NEW! (optional)
```

**Check file sizes:**
- 4K files: ~12 MB each
- 10K files: ~75 MB each
- 16K files: ~192 MB each
- 21K files: ~330 MB each

---

## After Downloading

1. **Restart the app**
   ```bash
   npm run dev
   ```

2. **Test the textures**
   - Open browser console (F12)
   - Look for preloading messages:
     ```
     📦 Preloading 16k textures in background...
     ✓ Preloaded 16k textures (ready for instant switch)
     ```

3. **Zoom in to see the detail!**
   - Scroll with mouse wheel
   - Watch the detail level indicator (bottom-right)
   - See it change: 4K → 10K → 16K → 21K

---

## Troubleshooting

### Download Failed / 404 Error
- Website may have changed URLs
- Try manual download from the website
- Check your internet connection

### File Too Large / Slow Download
- 16K textures are ~192 MB each
- 21K textures are ~330 MB each
- Make sure you have good internet connection
- Consider downloading just 16K first

### Wrong File Name
Make sure files are named exactly:
- `earth_texture_16k.jpg` (not `earth_16k.jpg`)
- `earth_bump_16k.jpg` (not `earthbump_16k.jpg`)
- `earth_specular_16k.jpg` (not `earthspec_16k.jpg`)

### Textures Not Loading
1. Check file paths (case-sensitive on some systems)
2. Verify files are in `images/earth/` folder
3. Hard refresh browser: Ctrl+Shift+R
4. Check browser console for errors

---

## Quick Reference

### Minimum for City Detail
- Download only **16K textures** (~576 MB total)
- Skip 21K if you want faster downloads

### Maximum Detail (Streets/Home)
- Download **16K textures** (~576 MB)
- Download **21K textures** (~1 GB)
- Or reuse 16K bump/specular with 21K color

### Storage Requirements
- Current (4K/10K): ~175 MB
- With 16K: ~750 MB
- With 16K + 21K: ~1.7 GB

---

## Alternative Sources

### Free Texture Sources
1. **Solar System Scope** - https://www.solarsystemscope.com/textures/
   - 8K textures (good quality)
   - Free for non-commercial use

2. **Natural Earth** - https://www.naturalearthdata.com/
   - Vector and raster data
   - Various resolutions

3. **NASA Earth Observatory** - https://earthobservatory.nasa.gov/
   - Various Earth imagery
   - Different seasons and conditions

---

## Need Help?

If downloads fail or you need assistance:
1. Check the URLs are still valid
2. Try downloading with a browser (right-click → Save As)
3. See `BUG_FIXES.md` for troubleshooting
4. See `CONSOLE_FIX.md` for texture loading issues

---

**Ready to see your home from space? Download and explore!** 🌍🏠✨
