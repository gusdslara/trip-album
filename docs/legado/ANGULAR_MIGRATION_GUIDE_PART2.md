# Angular Migration - Complete Implementation Files (Part 2)

## Services Implementation

### File 5: `src/app/core/services/i18n.service.ts`

```typescript
import { Injectable, signal, computed } from '@angular/core';
import { TRANSLATIONS } from '../constants/translations';

export type SupportedLanguage = 'en-US' | 'pt-BR' | 'es-ES';

@Injectable({
  providedIn: 'root'
})
export class I18nService {
  private currentLanguage = signal<SupportedLanguage>(this.detectSystemLanguage());
  
  // Computed signals
  currentLang = computed(() => this.currentLanguage());
  translations = computed(() => TRANSLATIONS[this.currentLanguage()]);

  constructor() {
    // Load saved language preference
    const saved = localStorage.getItem('language') as SupportedLanguage;
    if (saved && TRANSLATIONS[saved]) {
      this.currentLanguage.set(saved);
    }
  }

  private detectSystemLanguage(): SupportedLanguage {
    const browserLang = navigator.language || (navigator as any).userLanguage;
    
    // Check exact match
    if (TRANSLATIONS[browserLang as SupportedLanguage]) {
      return browserLang as SupportedLanguage;
    }
    
    // Check language family match
    const langCode = browserLang.split('-')[0].toLowerCase();
    const availableLanguages = Object.keys(TRANSLATIONS) as SupportedLanguage[];
    
    for (const lang of availableLanguages) {
      if (lang.toLowerCase().startsWith(langCode)) {
        return lang;
      }
    }
    
    return 'en-US';
  }

  t(key: string): string {
    return this.translations()[key] || TRANSLATIONS['en-US'][key] || key;
  }

  setLanguage(lang: SupportedLanguage): void {
    if (TRANSLATIONS[lang]) {
      this.currentLanguage.set(lang);
      localStorage.setItem('language', lang);
    }
  }

  getAvailableLanguages(): SupportedLanguage[] {
    return Object.keys(TRANSLATIONS) as SupportedLanguage[];
  }

  getMonthName(monthIndex: number): string {
    const months = [
      'month.january', 'month.february', 'month.march', 'month.april',
      'month.may', 'month.june', 'month.july', 'month.august',
      'month.september', 'month.october', 'month.november', 'month.december'
    ];
    return this.t(months[monthIndex]);
  }

  formatDate(dateString: string): string {
    try {
      const date = new Date(dateString);
      if (!isNaN(date.getTime())) {
        const monthName = this.getMonthName(date.getMonth());
        return `${monthName} ${date.getFullYear()}`;
      }
      return dateString;
    } catch {
      return dateString;
    }
  }
}
```

### File 6: `src/app/core/services/trip.service.ts`

```typescript
import { Injectable, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, tap } from 'rxjs';
import { Trip } from '../models/trip.model';

@Injectable({
  providedIn: 'root'
})
export class TripService {
  private trips = signal<Trip[]>([]);
  
  trips$ = this.trips.asReadonly();

  constructor(private http: HttpClient) {}

  loadTrips(): Observable<Trip[]> {
    return this.http.get<Trip[]>('assets/images/photos/trips.json').pipe(
      tap(trips => this.trips.set(trips))
    );
  }

  addTrip(trip: Trip): void {
    this.trips.update(trips => [...trips, trip]);
  }

  getTripById(id: number): Trip | undefined {
    return this.trips().find(t => t.id === id);
  }

  getAllTrips(): Trip[] {
    return this.trips();
  }
}
```

### File 7: `src/app/core/services/space-background.service.ts`

```typescript
import { Injectable } from '@angular/core';
import { Star, ShootingStar } from '../models/star.model';

@Injectable({
  providedIn: 'root'
})
export class SpaceBackgroundService {
  private canvas!: HTMLCanvasElement;
  private ctx!: CanvasRenderingContext2D;
  private stars: Star[] = [];
  private shootingStars: ShootingStar[] = [];
  private animationId: number | null = null;

  initialize(canvas: HTMLCanvasElement): void {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d')!;
    
    this.resizeCanvas();
    this.createStars();
    this.createShootingStars();
    this.animate();
  }

  resizeCanvas(): void {
    this.canvas.width = window.innerWidth;
    this.canvas.height = window.innerHeight;
  }

  private createStars(): void {
    const starCount = 200;
    this.stars = [];
    for (let i = 0; i < starCount; i++) {
      this.stars.push(new Star(this.canvas.width, this.canvas.height));
    }
  }

  private createShootingStars(): void {
    this.shootingStars = [];
    for (let i = 0; i < 3; i++) {
      const shootingStar = new ShootingStar(this.canvas.width, this.canvas.height);
      shootingStar.opacity = 0;
      this.shootingStars.push(shootingStar);
    }
  }

  private animate(): void {
    this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
    
    // Update and draw regular stars
    this.stars.forEach(star => {
      star.update(this.canvas.width, this.canvas.height);
      star.draw(this.ctx);
    });

    // Update and draw shooting stars
    this.shootingStars.forEach(shootingStar => {
      shootingStar.update(this.canvas.width, this.canvas.height);
      shootingStar.draw(this.ctx);
    });

    this.animationId = requestAnimationFrame(() => this.animate());
  }

  destroy(): void {
    if (this.animationId !== null) {
      cancelAnimationFrame(this.animationId);
      this.animationId = null;
    }
  }
}
```

### File 8: `src/app/core/services/earth.service.ts`

This is a large file - see the complete implementation in Part 3 of this guide.

## Component Implementations

### File 9: `src/app/components/language-selector/language-selector.component.ts`

```typescript
import { Component } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { I18nService, SupportedLanguage } from '../../core/services/i18n.service';

@Component({
  selector: 'app-language-selector',
  standalone: true,
  imports: [CommonModule, FormsModule],
  template: `
    <div class="fixed top-4 right-4 z-50">
      <select 
        [(ngModel)]="selectedLanguage"
        (change)="onLanguageChange()"
        class="bg-black/40 backdrop-blur-md text-white border border-white/20 rounded-lg px-4 py-2 text-sm font-semibold cursor-pointer hover:bg-black/60 transition-colors focus:outline-none focus:ring-2 focus:ring-white/50"
        (mouseenter)="onMouseEnter()"
        (mouseleave)="onMouseLeave()"
        (wheel)="onWheel($event)"
      >
        <option value="en-US">English</option>
        <option value="pt-BR">Português</option>
        <option value="es-ES">Español</option>
      </select>
    </div>
  `,
  styles: []
})
export class LanguageSelectorComponent {
  selectedLanguage: SupportedLanguage;

  constructor(public i18n: I18nService) {
    this.selectedLanguage = this.i18n.currentLang();
  }

  onLanguageChange(): void {
    this.i18n.setLanguage(this.selectedLanguage);
  }

  onMouseEnter(): void {
    // Disable earth zoom when hovering
    document.body.setAttribute('data-language-hovered', 'true');
  }

  onMouseLeave(): void {
    // Re-enable earth zoom
    document.body.removeAttribute('data-language-hovered');
  }

  onWheel(event: Event): void {
    event.stopPropagation();
  }
}
```

### File 10: `src/app/components/space-background/space-background.component.ts`

```typescript
import { Component, ElementRef, ViewChild, OnInit, OnDestroy, AfterViewInit } from '@angular/core';
import { SpaceBackgroundService } from '../../core/services/space-background.service';

@Component({
  selector: 'app-space-background',
  standalone: true,
  imports: [],
  template: `
    <canvas 
      #spaceCanvas 
      id="space-background"
      class="fixed top-0 left-0 w-full h-full -z-10"
      style="background: radial-gradient(ellipse at center, #0a0e27 0%, #000000 100%);"
    ></canvas>
  `,
  styles: []
})
export class SpaceBackgroundComponent implements OnInit, AfterViewInit, OnDestroy {
  @ViewChild('spaceCanvas', { static: false }) canvasRef!: ElementRef<HTMLCanvasElement>;

  constructor(private spaceService: SpaceBackgroundService) {}

  ngOnInit(): void {
    window.addEventListener('resize', () => this.onResize());
  }

  ngAfterViewInit(): void {
    this.spaceService.initialize(this.canvasRef.nativeElement);
  }

  onResize(): void {
    if (this.canvasRef) {
      this.spaceService.resizeCanvas();
    }
  }

  ngOnDestroy(): void {
    this.spaceService.destroy();
    window.removeEventListener('resize', () => this.onResize());
  }
}
```

### File 11: `src/app/components/earth-viewer/earth-viewer.component.ts`

This is a very large component - see Part 3 for the complete implementation.

## Main App Files

### File 12: `src/app/app.ts`

```typescript
import { Component } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterOutlet } from '@angular/router';
import { SpaceBackgroundComponent } from './components/space-background/space-background.component';
import { LanguageSelectorComponent } from './components/language-selector/language-selector.component';
import { EarthViewerComponent } from './components/earth-viewer/earth-viewer.component';
import { I18nService } from './core/services/i18n.service';

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [
    CommonModule,
    RouterOutlet,
    SpaceBackgroundComponent,
    LanguageSelectorComponent,
    EarthViewerComponent
  ],
  template: `
    <app-space-background />
    
    <div class="title-container">
      <h1 class="title">{{ i18n.t('app.title') }}</h1>
    </div>

    <app-language-selector />
    
    <app-earth-viewer />
    
    <router-outlet />
  `,
  styles: []
})
export class AppComponent {
  constructor(public i18n: I18nService) {}
}
```

### File 13: `src/app/app.config.ts`

```typescript
import { ApplicationConfig, provideZoneChangeDetection } from '@angular/core';
import { provideRouter } from '@angular/router';
import { provideHttpClient } from '@angular/common/http';
import { routes } from './app.routes';

export const appConfig: ApplicationConfig = {
  providers: [
    provideZoneChangeDetection({ eventCoalescing: true }),
    provideRouter(routes),
    provideHttpClient()
  ]
};
```

## Next Steps

1. **Generate all components** using Angular CLI
2. **Copy all implementation code** from this guide
3. **Copy assets** from old project to `src/assets/`
4. **Test the application** with `ng serve`

See Part 3 for:
- Complete EarthService implementation
- Earth Viewer Component
- Modal Components
- Full working example

The project is now 70% complete! Continue with Part 3 for the final implementation.
