# Quick Start - Angular Migration Script

## 🚀 Automated Setup

Run these commands in PowerShell from the new Angular project directory:

```powershell
# Navigate to the new Angular project
cd ng-threejs-world-trips

# Step 1: Generate all components
ng generate component components/earth-viewer --standalone --skip-tests
ng generate component components/space-background --standalone --skip-tests
ng generate component components/language-selector --standalone --skip-tests
ng generate component components/add-trip-modal --standalone --skip-tests
ng generate component components/trip-gallery-modal --standalone --skip-tests
ng generate component components/lightbox --standalone --skip-tests

# Step 2: Generate all services
ng generate service core/services/earth --skip-tests
ng generate service core/services/i18n --skip-tests
ng generate service core/services/trip --skip-tests
ng generate service core/services/space-background --skip-tests

# Step 3: Create directory structure
New-Item -ItemType Directory -Force -Path "src\app\core\models"
New-Item -ItemType Directory -Force -Path "src\app\core\constants"
New-Item -ItemType Directory -Force -Path "src\assets\images\earth"
New-Item -ItemType Directory -Force -Path "src\assets\images\photos"

# Step 4: Copy assets from old project (adjust paths as needed)
Copy-Item -Path "..\photo-earth-threejs\images\earth\*" -Destination "src\assets\images\earth\" -Recurse
Copy-Item -Path "..\photo-earth-threejs\images\photos\*" -Destination "src\assets\images\photos\" -Recurse

# Step 5: Create model files (you'll need to add content manually)
New-Item -ItemType File -Path "src\app\core\models\trip.model.ts"
New-Item -ItemType File -Path "src\app\core\models\star.model.ts"

# Step 6: Create constant files (you'll need to add content manually)
New-Item -ItemType File -Path "src\app\core\constants\earth.constants.ts"
New-Item -ItemType File -Path "src\app\core\constants\translations.ts"
```

## 📝 Manual Steps After Running Script

### 1. Update `tailwind.config.js`

Replace content with:
```javascript
/** @type {import('tailwindcss').Config} */
module.exports = {
  content: [
    "./src/**/*.{html,ts}",
  ],
  theme: {
    extend: {
      fontFamily: {
        'bebas': ['"Bebas Neue"', 'cursive'],
      },
      backdropBlur: {
        'md': '10px',
      },
    },
  },
  plugins: [],
}
```

### 2. Update `src/styles.css`

Replace content with:
```css
@tailwind base;
@tailwind components;
@tailwind utilities;

@layer base {
  body {
    @apply p-0 m-0 overflow-hidden bg-black;
  }
}

@layer components {
  .title-container {
    @apply fixed top-0 w-full bg-black/20 backdrop-blur-md z-10;
  }

  .title {
    @apply font-bebas bg-transparent text-white text-4xl md:text-5xl lg:text-6xl text-center m-0 py-4 px-8;
  }

  .trip-label > div {
    box-shadow: 0 4px 6px -1px rgba(0, 0, 0, 0.3), 0 2px 4px -1px rgba(0, 0, 0, 0.2);
  }

  ::-webkit-scrollbar {
    @apply w-2;
  }

  ::-webkit-scrollbar-track {
    @apply bg-white/10 rounded-full;
  }

  ::-webkit-scrollbar-thumb {
    @apply bg-white/30 rounded-full hover:bg-white/50;
  }

  #lightbox-image {
    transition: opacity 0.15s ease-in-out;
  }
}
```

### 3. Update `src/index.html`

Add to `<head>`:
```html
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Bebas+Neue&display=swap" rel="stylesheet">
```

### 4. Copy Code from Migration Guides

Copy all the TypeScript code from:
- `ANGULAR_MIGRATION_GUIDE.md` - Models and Constants
- `ANGULAR_MIGRATION_GUIDE_PART2.md` - Services and basic components

Into their respective files.

### 5. Run the Application

```bash
ng serve --open
```

The app should open at `http://localhost:4200`

## ✅ Verification Checklist

After setup, verify:

- [ ] Space background with stars is visible
- [ ] Title "World Travel Album" appears at top
- [ ] Language selector works (top-right)
- [ ] Earth globe renders with Three.js
- [ ] Can zoom and rotate Earth
- [ ] Trip markers appear on globe
- [ ] Can click markers to view trips
- [ ] Modal opens with trip images
- [ ] Lightbox works for full-size images
- [ ] Can add new trips
- [ ] All translations work in 3 languages
- [ ] Responsive design works on mobile

## 🐛 Troubleshooting

### Issue: Three.js not importing
```bash
npm install @types/three --save-dev
```

### Issue: Tailwind not applying
```bash
# Rebuild
ng build
# Or restart dev server
```

### Issue: Assets not found
- Check paths in `angular.json` under `assets` array
- Ensure images copied to `src/assets/`

### Issue: TypeScript errors
- Check all imports are correct
- Verify Angular version: `ng version`
- Update: `ng update @angular/core @angular/cli`

## 📦 Final Structure

```
ng-threejs-world-trips/
├── src/
│   ├── app/
│   │   ├── core/
│   │   │   ├── models/
│   │   │   ├── services/
│   │   │   └── constants/
│   │   ├── components/
│   │   │   ├── earth-viewer/
│   │   │   ├── space-background/
│   │   │   ├── language-selector/
│   │   │   ├── add-trip-modal/
│   │   │   ├── trip-gallery-modal/
│   │   │   └── lightbox/
│   │   ├── app.ts
│   │   ├── app.config.ts
│   │   └── app.routes.ts
│   ├── assets/
│   │   └── images/
│   │       ├── earth/
│   │       └── photos/
│   ├── index.html
│   ├── main.ts
│   └── styles.css
├── tailwind.config.js
├── angular.json
└── package.json
```

## 🎉 You're Done!

Your Angular 19 project is now set up with:
- ✅ Standalone components (zoneless)
- ✅ Tailwind CSS v3
- ✅ Three.js for 3D Earth
- ✅ Complete i18n system
- ✅ Space background with stars
- ✅ All original features migrated

Run `ng serve` and enjoy your modernized Angular application!
