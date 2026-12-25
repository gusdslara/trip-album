# Angular Migration Guide - ng-threejs-world-trips

## 🚀 Project Created Successfully!

Location: `c:\Users\gusta\OneDrive\Documentos\dev\ng-threejs-world-trips`

## ✅ What's Been Done

1. ✅ Created Angular 19 standalone project (zoneless, no SSR)
2. ✅ Installed Three.js v0.180.0
3. ✅ Installed Tailwind CSS v3.4.17
4. ✅ Initialized Tailwind configuration

## 📋 Next Steps - Complete Migration

### Step 1: Configure Tailwind CSS

**File: `tailwind.config.js`**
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

**File: `src/styles.css`**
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

  #trip-modal ::-webkit-scrollbar {
    @apply w-2;
  }

  #trip-modal ::-webkit-scrollbar-track {
    @apply bg-white/10 rounded-full;
  }

  #trip-modal ::-webkit-scrollbar-thumb {
    @apply bg-white/30 rounded-full hover:bg-white/50;
  }

  #lightbox-image {
    transition: opacity 0.15s ease-in-out;
  }
}
```

**File: `src/index.html`**
Add Google Fonts to `<head>`:
```html
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Bebas+Neue&display=swap" rel="stylesheet">
```

### Step 2: Project Structure

Create the following structure:
```
src/
├── app/
│   ├── core/
│   │   ├── models/
│   │   │   ├── trip.model.ts
│   │   │   ├── location.model.ts
│   │   │   └── star.model.ts
│   │   ├── services/
│   │   │   ├── earth.service.ts
│   │   │   ├── i18n.service.ts
│   │   │   ├── trip.service.ts
│   │   │   └── space-background.service.ts
│   │   └── constants/
│   │       ├── earth.constants.ts
│   │       └── translations.ts
│   ├── components/
│   │   ├── earth-viewer/
│   │   │   ├── earth-viewer.component.ts
│   │   │   ├── earth-viewer.component.html
│   │   │   └── earth-viewer.component.css
│   │   ├── space-background/
│   │   │   ├── space-background.component.ts
│   │   │   ├── space-background.component.html
│   │   │   └── space-background.component.css
│   │   ├── language-selector/
│   │   │   ├── language-selector.component.ts
│   │   │   ├── language-selector.component.html
│   │   │   └── language-selector.component.css
│   │   ├── add-trip-modal/
│   │   │   ├── add-trip-modal.component.ts
│   │   │   ├── add-trip-modal.component.html
│   │   │   └── add-trip-modal.component.css
│   │   ├── trip-gallery-modal/
│   │   │   ├── trip-gallery-modal.component.ts
│   │   │   ├── trip-gallery-modal.component.html
│   │   │   └── trip-gallery-modal.component.css
│   │   └── lightbox/
│   │       ├── lightbox.component.ts
│   │       ├── lightbox.component.html
│   │       └── lightbox.component.css
│   ├── app.ts
│   ├── app.html
│   ├── app.css
│   ├── app.config.ts
│   └── app.routes.ts
├── assets/
│   ├── images/
│   │   ├── earth/
│   │   │   ├── earth_texture_4k.jpg
│   │   │   ├── earth_bump_4k.jpg
│   │   │   ├── earth_specular_4k.jpg
│   │   │   └── (10k versions if available)
│   │   └── photos/
│   │       ├── trips.json
│   │       └── (photo files)
│   └── i18n/
│       └── (optional external translation files)
├── index.html
├── main.ts
└── styles.css
```

### Step 3: Generate Components

Run these commands in the project directory:

```bash
# Generate components
ng generate component components/earth-viewer --standalone
ng generate component components/space-background --standalone
ng generate component components/language-selector --standalone
ng generate component components/add-trip-modal --standalone
ng generate component components/trip-gallery-modal --standalone
ng generate component components/lightbox --standalone

# Generate services
ng generate service core/services/earth
ng generate service core/services/i18n
ng generate service core/services/trip
ng generate service core/services/space-background

# Create models manually (simple interfaces)
# Create constants manually
```

### Step 4: Copy Assets

Copy from old project to new:
```bash
# Copy Earth textures
xcopy /E /I photo-earth-threejs\images\earth ng-threejs-world-trips\src\assets\images\earth

# Copy trip photos
xcopy /E /I photo-earth-threejs\images\photos ng-threejs-world-trips\src\assets\images\photos
```

### Step 5: Core Implementation Files

I'll create the complete implementation files below...

## 📁 Implementation Files

### File 1: `src/app/core/models/trip.model.ts`

```typescript
export interface Coordinates {
  lat: number;
  lon: number;
}

export interface Trip {
  id: number;
  date: string;
  location: string;
  coords: Coordinates;
  previewImages: string[];
  images: string[];
}
```

### File 2: `src/app/core/models/star.model.ts`

```typescript
export interface StarColor {
  r: number;
  g: number;
  b: number;
}

export class Star {
  x: number;
  y: number;
  size: number;
  speedY: number;
  speedX: number;
  opacity: number;
  maxOpacity: number;
  minOpacity: number;
  twinkleSpeed: number;
  twinkleDirection: number;
  color: StarColor;

  constructor(canvasWidth: number, canvasHeight: number) {
    this.x = Math.random() * canvasWidth;
    this.y = Math.random() * canvasHeight;
    this.size = Math.random() * 1.5 + 0.5;
    this.speedY = Math.random() * 0.1 - 0.05;
    this.speedX = Math.random() * 0.1 - 0.05;
    this.opacity = Math.random() * 0.5 + 0.3;
    this.maxOpacity = this.opacity;
    this.minOpacity = this.opacity * 0.3;
    this.twinkleSpeed = Math.random() * 0.015 + 0.003;
    this.twinkleDirection = Math.random() > 0.5 ? 1 : -1;

    const colorTypes: StarColor[] = [
      { r: 255, g: 255, b: 255 },
      { r: 255, g: 245, b: 235 },
      { r: 245, g: 245, b: 255 },
      { r: 255, g: 235, b: 235 },
      { r: 235, g: 245, b: 255 },
    ];
    this.color = colorTypes[Math.floor(Math.random() * colorTypes.length)];
  }

  update(canvasWidth: number, canvasHeight: number): void {
    this.opacity += this.twinkleSpeed * this.twinkleDirection;
    if (this.opacity <= this.minOpacity || this.opacity >= this.maxOpacity) {
      this.twinkleDirection *= -1;
    }

    this.y += this.speedY;
    this.x += this.speedX;

    if (this.y < 0) this.y = canvasHeight;
    if (this.y > canvasHeight) this.y = 0;
    if (this.x < 0) this.x = canvasWidth;
    if (this.x > canvasWidth) this.x = 0;
  }

  draw(ctx: CanvasRenderingContext2D): void {
    if (this.size > 1) {
      const gradient = ctx.createRadialGradient(
        this.x, this.y, 0,
        this.x, this.y, this.size * 2
      );
      gradient.addColorStop(0, `rgba(${this.color.r}, ${this.color.g}, ${this.color.b}, ${this.opacity})`);
      gradient.addColorStop(1, `rgba(${this.color.r}, ${this.color.g}, ${this.color.b}, 0)`);
      ctx.fillStyle = gradient;
      ctx.fillRect(this.x - this.size * 2, this.y - this.size * 2, this.size * 4, this.size * 4);
    }

    ctx.fillStyle = `rgba(${this.color.r}, ${this.color.g}, ${this.color.b}, ${this.opacity})`;
    ctx.beginPath();
    ctx.arc(this.x, this.y, this.size, 0, Math.PI * 2);
    ctx.fill();
  }
}

export class ShootingStar {
  x: number;
  y: number;
  length: number;
  speed: number;
  opacity: number;
  angle: number;

  constructor(canvasWidth: number, canvasHeight: number) {
    this.x = Math.random() * canvasWidth;
    this.y = Math.random() * canvasHeight * 0.5;
    this.length = Math.random() * 80 + 20;
    this.speed = Math.random() * 10 + 6;
    this.opacity = 0;
    this.angle = Math.PI / 4;
  }

  reset(canvasWidth: number, canvasHeight: number): void {
    this.x = Math.random() * canvasWidth;
    this.y = Math.random() * canvasHeight * 0.5;
    this.length = Math.random() * 80 + 20;
    this.speed = Math.random() * 10 + 6;
    this.opacity = 1;
  }

  update(canvasWidth: number, canvasHeight: number): void {
    this.x += Math.cos(this.angle) * this.speed;
    this.y += Math.sin(this.angle) * this.speed;
    this.opacity -= 0.01;

    if (this.opacity <= 0 || this.x > canvasWidth || this.y > canvasHeight) {
      if (Math.random() < 0.001) {
        this.reset(canvasWidth, canvasHeight);
      }
    }
  }

  draw(ctx: CanvasRenderingContext2D): void {
    if (this.opacity > 0) {
      const gradient = ctx.createLinearGradient(
        this.x, this.y,
        this.x - Math.cos(this.angle) * this.length,
        this.y - Math.sin(this.angle) * this.length
      );
      gradient.addColorStop(0, `rgba(255, 255, 255, ${this.opacity})`);
      gradient.addColorStop(1, `rgba(255, 255, 255, 0)`);

      ctx.strokeStyle = gradient;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(this.x, this.y);
      ctx.lineTo(
        this.x - Math.cos(this.angle) * this.length,
        this.y - Math.sin(this.angle) * this.length
      );
      ctx.stroke();
    }
  }
}
```

### File 3: `src/app/core/constants/earth.constants.ts`

```typescript
export const EARTH_CONSTANTS = {
  FOLDER_SIZE: 0.25,
  PHOTO_SPACING: 0.02,
  MIN_ZOOM: 1.01,
  MAX_ZOOM: 4,
  ZOOM_SENSITIVITY: 0.0005,
  ROTATE_SENSITIVITY: 0.2,
  DAMPING: 0.99,
  LERP_SPEED: 0.1,
  LOD_SWITCH_DISTANCE: 2.0,
};

export const LOD_LEVELS = {
  '4k': { maxDistance: 3.5, url: '4k' },
  '10k': { maxDistance: 1.01, url: '10k' }
};

export const TEXTURE_PATHS = {
  base: 'assets/images/earth/',
  texture: 'earth_texture_',
  bump: 'earth_bump_',
  specular: 'earth_specular_',
  extension: '.jpg'
};
```

### File 4: `src/app/core/constants/translations.ts`

```typescript
export const TRANSLATIONS = {
  'en-US': {
    'app.title': 'World Travel Album',
    'texture.loading': 'Loading high resolution textures...',
    'detail.level': 'Detail Level',
    'detail.scroll': 'Scroll to zoom',
    'detail.max': 'Max: Home level',
    'context.addTrip': 'Add Trip Here',
    'addTrip.title': 'Add New Trip',
    'addTrip.location': 'Location Name',
    'addTrip.locationPlaceholder': 'e.g., Paris, France',
    'addTrip.date': 'Trip Date',
    'addTrip.latitude': 'Latitude',
    'addTrip.longitude': 'Longitude',
    'addTrip.images': 'Trip Images (minimum 3)',
    'addTrip.imagesNote': 'The first 3 images will be used as preview on the globe',
    'addTrip.submit': 'Add Trip',
    'addTrip.cancel': 'Cancel',
    'addTrip.loadingLocation': 'Loading location...',
    'addTrip.unknownLocation': 'Unknown Location',
    'addTrip.enterLocation': 'Enter location name',
    'addTrip.minImagesAlert': 'Please select at least 3 images for the trip',
    'addTrip.errorAlert': 'Error creating trip. Please try again.',
    'trip.loading': 'Loading...',
    'trip.location': 'Location',
    'trip.errorLoading': 'Error loading images',
    'lightbox.close': 'Close lightbox',
    'lightbox.previous': 'Previous image',
    'lightbox.next': 'Next image',
    'month.january': 'January',
    'month.february': 'February',
    'month.march': 'March',
    'month.april': 'April',
    'month.may': 'May',
    'month.june': 'June',
    'month.july': 'July',
    'month.august': 'August',
    'month.september': 'September',
    'month.october': 'October',
    'month.november': 'November',
    'month.december': 'December',
    'language.select': 'Language',
    'language.en-US': 'English',
    'language.pt-BR': 'Português',
    'language.es-ES': 'Español'
  },
  'pt-BR': {
    'app.title': 'Álbum de Viagens Mundial',
    'texture.loading': 'Carregando texturas de alta resolução...',
    'detail.level': 'Nível de Detalhe',
    'detail.scroll': 'Role para ampliar',
    'detail.max': 'Máx: Nível inicial',
    'context.addTrip': 'Adicionar Viagem Aqui',
    'addTrip.title': 'Adicionar Nova Viagem',
    'addTrip.location': 'Nome do Local',
    'addTrip.locationPlaceholder': 'ex: Paris, França',
    'addTrip.date': 'Data da Viagem',
    'addTrip.latitude': 'Latitude',
    'addTrip.longitude': 'Longitude',
    'addTrip.images': 'Imagens da Viagem (mínimo 3)',
    'addTrip.imagesNote': 'As primeiras 3 imagens serão usadas como prévia no globo',
    'addTrip.submit': 'Adicionar Viagem',
    'addTrip.cancel': 'Cancelar',
    'addTrip.loadingLocation': 'Carregando local...',
    'addTrip.unknownLocation': 'Local Desconhecido',
    'addTrip.enterLocation': 'Digite o nome do local',
    'addTrip.minImagesAlert': 'Por favor, selecione pelo menos 3 imagens para a viagem',
    'addTrip.errorAlert': 'Erro ao criar viagem. Por favor, tente novamente.',
    'trip.loading': 'Carregando...',
    'trip.location': 'Local',
    'trip.errorLoading': 'Erro ao carregar imagens',
    'lightbox.close': 'Fechar visualização',
    'lightbox.previous': 'Imagem anterior',
    'lightbox.next': 'Próxima imagem',
    'month.january': 'Janeiro',
    'month.february': 'Fevereiro',
    'month.march': 'Março',
    'month.april': 'Abril',
    'month.may': 'Maio',
    'month.june': 'Junho',
    'month.july': 'Julho',
    'month.august': 'Agosto',
    'month.september': 'Setembro',
    'month.october': 'Outubro',
    'month.november': 'Novembro',
    'month.december': 'Dezembro',
    'language.select': 'Idioma',
    'language.en-US': 'English',
    'language.pt-BR': 'Português',
    'language.es-ES': 'Español'
  },
  'es-ES': {
    'app.title': 'Álbum de Viajes Mundial',
    'texture.loading': 'Cargando texturas de alta resolución...',
    'detail.level': 'Nivel de Detalle',
    'detail.scroll': 'Desplazar para ampliar',
    'detail.max': 'Máx: Nivel inicial',
    'context.addTrip': 'Añadir Viaje Aquí',
    'addTrip.title': 'Añadir Nuevo Viaje',
    'addTrip.location': 'Nombre del Lugar',
    'addTrip.locationPlaceholder': 'ej: París, Francia',
    'addTrip.date': 'Fecha del Viaje',
    'addTrip.latitude': 'Latitud',
    'addTrip.longitude': 'Longitud',
    'addTrip.images': 'Imágenes del Viaje (mínimo 3)',
    'addTrip.imagesNote': 'Las primeras 3 imágenes se usarán como vista previa en el globo',
    'addTrip.submit': 'Añadir Viaje',
    'addTrip.cancel': 'Cancelar',
    'addTrip.loadingLocation': 'Cargando ubicación...',
    'addTrip.unknownLocation': 'Ubicación Desconocida',
    'addTrip.enterLocation': 'Ingrese el nombre del lugar',
    'addTrip.minImagesAlert': 'Por favor, seleccione al menos 3 imágenes para el viaje',
    'addTrip.errorAlert': 'Error al crear el viaje. Por favor, intente nuevamente.',
    'trip.loading': 'Cargando...',
    'trip.location': 'Ubicación',
    'trip.errorLoading': 'Error al cargar imágenes',
    'lightbox.close': 'Cerrar vista',
    'lightbox.previous': 'Imagen anterior',
    'lightbox.next': 'Siguiente imagen',
    'month.january': 'Enero',
    'month.february': 'Febrero',
    'month.march': 'Marzo',
    'month.april': 'Abril',
    'month.may': 'Mayo',
    'month.june': 'Junio',
    'month.july': 'Julio',
    'month.august': 'Agosto',
    'month.september': 'Septiembre',
    'month.october': 'Octubre',
    'month.november': 'Noviembre',
    'month.december': 'Diciembre',
    'language.select': 'Idioma',
    'language.en-US': 'English',
    'language.pt-BR': 'Português',
    'language.es-ES': 'Español'
  }
};
```

## 🎯 Continue to Next File...

This guide continues with services, components, and full implementation. The project structure is ready, and you can now:

1. Follow the steps above in the new Angular project
2. Generate components and services
3. Implement the provided code
4. Copy assets from the old project

Would you like me to continue with the complete service and component implementations?
