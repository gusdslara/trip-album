# Earth Texture LOD (Level of Detail) System

## Overview
The application now implements a dynamic Level of Detail (LOD) system that automatically loads higher resolution Earth textures when zooming in closer to the globe. This provides:

- **Better performance** when viewing from far away (using 4k textures)
- **More detail** when zooming in (automatically switches to 10k textures)
- **Smooth transitions** with debouncing to prevent texture thrashing
- **Efficient memory usage** by only loading high-res textures when needed

## How It Works

### LOD Levels
The system uses two resolution levels:
- **4k textures** (2048x1024) - Used when camera distance > 1.8 units
- **10k textures** (5120x2560) - Used when camera distance ≤ 1.8 units

### Performance Optimizations
1. **Debouncing**: Textures are only swapped 500ms after zoom stops
2. **Loading state**: Prevents multiple simultaneous texture loads
3. **Progressive loading**: Each texture (color, bump, specular) loads independently

## Adding Higher Resolution Textures

### Option 1: Download from NASA Blue Marble
NASA provides free high-resolution Earth textures:

1. Visit: https://visibleearth.nasa.gov/collection/1484/blue-marble
2. Download the desired resolution (e.g., 21600x10800 for "Blue Marble Next Generation")
3. Save to `images/earth/` folder

### Option 2: Planet Pixel Emporium
High-quality textures designed for 3D applications:

1. Visit: https://planetpixelemporium.com/earth.html
2. Download textures in various resolutions (up to 16k)
3. Available maps: color, bump, specular, night lights, clouds

### Option 3: Natural Earth Data
Free vector and raster map data:

1. Visit: https://www.naturalearthdata.com/
2. Download physical earth textures
3. Process to desired resolution

## Adding More LOD Levels

To add a 16k or 21k resolution level, update the `LOD_LEVELS` object in `main.js`:

```javascript
const LOD_LEVELS = {
  '4k': { maxDistance: 2.5, url: '4k' },
  '10k': { maxDistance: 1.8, url: '10k' },
  '16k': { maxDistance: 1.3, url: '16k' }  // Add new level
};
```

Then add the logic to `updateTextureLOD()`:

```javascript
if (distance <= LOD_LEVELS['16k'].maxDistance) {
  targetResolution = '16k';
} else if (distance <= LOD_LEVELS['10k'].maxDistance) {
  targetResolution = '10k';
} else {
  targetResolution = '4k';
}
```

## Recommended Texture Sources

### For City-Level Detail
To be able to see individual cities clearly, you'll need:
- **Minimum**: 16k (8192x4096) textures
- **Recommended**: 21k or higher textures
- **Format**: JPEG (good compression) or PNG (better quality)

### File Naming Convention
Place textures in `images/earth/` with this naming:
```
earth_texture_4k.jpg
earth_texture_10k.jpg
earth_texture_16k.jpg
earth_texture_21k.jpg
earth_bump_4k.jpg
earth_bump_10k.jpg
earth_bump_16k.jpg
earth_bump_21k.jpg
earth_specular_4k.jpg
earth_specular_10k.jpg
earth_specular_16k.jpg
earth_specular_21k.jpg
```

## Performance Considerations

### Memory Usage
- 4k texture: ~12 MB
- 10k texture: ~75 MB
- 16k texture: ~192 MB
- 21k texture: ~330 MB

### Loading Times
Higher resolution textures take longer to load. Consider:
- Adding a loading indicator
- Preloading adjacent LOD levels
- Using compressed texture formats (KTX2, Basis)

## Advanced: Tile-Based Rendering

For even better performance and detail, consider implementing a tile-based system:

1. **Google Maps/OpenStreetMap Tiles**: Use map tiles at different zoom levels
2. **Cesium.js**: A complete 3D globe solution with built-in tiling
3. **Custom Tile System**: Split high-res textures into tiles and load on demand

Example tile structure:
```
images/earth/tiles/
  zoom_1/tile_0_0.jpg
  zoom_2/tile_0_0.jpg, tile_0_1.jpg, ...
  zoom_3/...
```

## Testing the LOD System

1. Run the application: `npm run dev`
2. Use mouse wheel to zoom in/out
3. Watch the browser console for texture loading messages:
   ```
   Loading 10k textures at distance 1.75
   ✓ Loaded 10k texture
   ✓ Loaded 10k bump map
   ✓ Loaded 10k specular map
   ```

## Troubleshooting

### Textures not loading
- Check file paths in browser Network tab
- Verify file names match the LOD_LEVELS configuration
- Ensure files are in the correct directory

### Poor performance
- Reduce maximum texture resolution
- Increase LOD distance thresholds
- Use JPEG instead of PNG for smaller file sizes

### Texture pop-in visible
- Increase debounce time in `updateTextureLOD()`
- Preload next LOD level before switching
- Add fade transition effect

## Future Enhancements

1. **Smooth crossfading** between LOD levels
2. **Preloading** next LOD level
3. **Satellite imagery** integration
4. **Night lights** layer
5. **Cloud layer** with animation
6. **City lights** that appear when zoomed in
