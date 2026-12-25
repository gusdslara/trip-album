/**
 * Helper script to download high-resolution Earth textures
 * 
 * This script provides URLs and instructions for downloading textures
 * from various free sources.
 */

console.log(`
╔════════════════════════════════════════════════════════════════╗
║         Earth Texture Download Helper                          ║
╚════════════════════════════════════════════════════════════════╝

To add higher resolution textures to your globe, download from these sources:

┌─ NASA Blue Marble (Free, High Quality) ─────────────────────────┐
│                                                                  │
│ Source: NASA Visible Earth                                      │
│ URL: https://visibleearth.nasa.gov/collection/1484/blue-marble  │
│                                                                  │
│ Available Resolutions:                                           │
│   • 21600x10800 (21k) - Highest quality                         │
│   • 10800x5400  (10k)                                           │
│   • 5400x2700   (5k)                                            │
│                                                                  │
│ Download Instructions:                                           │
│ 1. Click on any Blue Marble image                               │
│ 2. Click "Download" button                                      │
│ 3. Select desired resolution                                    │
│ 4. Save to: images/earth/earth_texture_[resolution].jpg         │
│                                                                  │
└──────────────────────────────────────────────────────────────────┘

┌─ Planet Pixel Emporium (Free, Made for 3D) ─────────────────────┐
│                                                                  │
│ Source: Planet Pixel Emporium                                   │
│ URL: https://planetpixelemporium.com/earth.html                 │
│                                                                  │
│ Available Textures:                                              │
│   • Color Map (diffuse)                                         │
│   • Bump/Height Map                                             │
│   • Specular Map (water reflection)                             │
│   • Night Lights Map                                            │
│   • Cloud Map                                                   │
│                                                                  │
│ Resolutions: 1k, 2k, 4k, 8k, 16k                                │
│                                                                  │
│ Download Instructions:                                           │
│ 1. Scroll to "Texture Maps" section                             │
│ 2. Right-click on desired resolution links                      │
│ 3. Save each map type:                                          │
│    - Color → earth_texture_[res].jpg                            │
│    - Bump → earth_bump_[res].jpg                                │
│    - Specular → earth_specular_[res].jpg                        │
│                                                                  │
└──────────────────────────────────────────────────────────────────┘

┌─ Solar System Scope (Free, Very High Quality) ──────────────────┐
│                                                                  │
│ Source: Solar System Scope                                      │
│ URL: https://www.solarsystemscope.com/textures/                 │
│                                                                  │
│ Available: 8k Earth textures                                    │
│ Features: Day, night, clouds, height maps                       │
│                                                                  │
│ Note: Free for non-commercial use                               │
│                                                                  │
└──────────────────────────────────────────────────────────────────┘

┌─ File Placement ─────────────────────────────────────────────────┐
│                                                                  │
│ After downloading, place files in: images/earth/                │
│                                                                  │
│ Expected file structure:                                         │
│   images/earth/                                                  │
│   ├── earth_texture_4k.jpg    (already present)                 │
│   ├── earth_texture_10k.jpg   (already present)                 │
│   ├── earth_texture_16k.jpg   ← add this for more detail        │
│   ├── earth_texture_21k.jpg   ← add this for city-level detail  │
│   ├── earth_bump_4k.jpg                                          │
│   ├── earth_bump_10k.jpg                                         │
│   ├── earth_bump_16k.jpg                                         │
│   ├── earth_bump_21k.jpg                                         │
│   ├── earth_specular_4k.jpg                                      │
│   ├── earth_specular_10k.jpg                                     │
│   ├── earth_specular_16k.jpg                                     │
│   └── earth_specular_21k.jpg                                     │
│                                                                  │
└──────────────────────────────────────────────────────────────────┘

┌─ After Downloading ──────────────────────────────────────────────┐
│                                                                  │
│ 1. Update LOD_LEVELS in main.js:                                │
│                                                                  │
│    const LOD_LEVELS = {                                          │
│      '4k': { maxDistance: 2.5, url: '4k' },                     │
│      '10k': { maxDistance: 1.8, url: '10k' },                   │
│      '16k': { maxDistance: 1.3, url: '16k' },                   │
│      '21k': { maxDistance: 1.0, url: '21k' }                    │
│    };                                                            │
│                                                                  │
│ 2. Update updateTextureLOD() function to include new levels     │
│                                                                  │
│ 3. See TEXTURE_LOD_GUIDE.md for detailed instructions           │
│                                                                  │
└──────────────────────────────────────────────────────────────────┘

┌─ Quick Start (Recommended) ──────────────────────────────────────┐
│                                                                  │
│ For best results with city-level detail:                        │
│                                                                  │
│ 1. Download 16k textures from Planet Pixel Emporium:           │
│    https://planetpixelemporium.com/earth.html                   │
│                                                                  │
│ 2. Download these files:                                        │
│    • earthmap16k.jpg → earth_texture_16k.jpg                    │
│    • earthbump16k.jpg → earth_bump_16k.jpg                      │
│    • earthspec16k.jpg → earth_specular_16k.jpg                  │
│                                                                  │
│ 3. Save to images/earth/ folder                                 │
│                                                                  │
│ 4. Update main.js (see TEXTURE_LOD_GUIDE.md)                    │
│                                                                  │
└──────────────────────────────────────────────────────────────────┘

For more information, see TEXTURE_LOD_GUIDE.md
`);

// Helper function to estimate download size
function estimateTextureSize(resolution) {
  const sizes = {
    '4k': '~12 MB',
    '8k': '~48 MB',
    '10k': '~75 MB',
    '16k': '~192 MB',
    '21k': '~330 MB'
  };
  return sizes[resolution] || 'Unknown';
}

console.log('\n📦 Estimated Download Sizes:');
console.log('   4k:  ' + estimateTextureSize('4k') + ' (per texture type)');
console.log('   8k:  ' + estimateTextureSize('8k') + ' (per texture type)');
console.log('   10k: ' + estimateTextureSize('10k') + ' (per texture type)');
console.log('   16k: ' + estimateTextureSize('16k') + ' (per texture type)');
console.log('   21k: ' + estimateTextureSize('21k') + ' (per texture type)');
console.log('\n   Note: You need 3 textures (color, bump, specular) per resolution');
console.log('   Example: 16k set = ~576 MB total\n');
