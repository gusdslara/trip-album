# Tailwind CSS v4 Migration

## Changes Made

### 1. Dependencies Installed
- `tailwindcss@next` (v4)
- `@tailwindcss/vite@next` (v4)
- `vite` (dev server)

### 2. Configuration Files
- **vite.config.js**: Created Vite config with Tailwind CSS plugin

### 3. CSS Migration (main.css)
All CSS has been converted to Tailwind v4 using `@import "tailwindcss"` and layers:

**Original CSS → Tailwind v4:**
- `body` styles → `@layer base` with `@apply` utilities
- `.title-container` → `@layer components` with responsive utilities
- `.title` → Custom font class with Tailwind utilities
- `#post-details` → Fixed positioning with backdrop blur
- `#post-details.expand` → Top position animation class
- `canvas` → Fixed positioning with gradient background

### 4. Package.json Scripts
Updated scripts to use Vite:
- `npm run dev` - Start development server
- `npm run build` - Build for production
- `npm run preview` - Preview production build
- `npm start` - Alias for dev

### 5. HTML Structure
The HTML remains unchanged, maintaining the original structure. All CSS classes are now available as Tailwind components that can be applied when needed.

## How to Run

```bash
# Start development server
npm run dev

# Build for production
npm run build

# Preview production build
npm run preview
```

## Features Preserved
✅ All original styling behavior maintained
✅ Backdrop blur effects (10px)
✅ Gradient background on canvas
✅ Bebas Neue font integration
✅ Post details animation (expand class)
✅ Fixed positioning for all elements
✅ Smooth transitions (400ms ease-in)

## Tailwind v4 Benefits
- Zero-config setup with Vite plugin
- Faster build times
- Modern CSS features
- All original UI behavior preserved
