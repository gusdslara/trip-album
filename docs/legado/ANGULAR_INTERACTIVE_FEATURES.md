# Angular Migration - Interactive Features Implementation Guide

## Overview
This document outlines all the interactive features from the vanilla JS version that need to be added to the Angular implementation.

## ✅ Already Implemented Components
1. **TripGalleryModalComponent** - Shows trip photos in a grid
2. **LightboxComponent** - Fullscreen image viewer with navigation
3. **AddTripModalComponent** - Form to add new trips with geocoding

## 🔄 Features to Add to EarthViewerComponent

### 1. Click Detection with Raycasting
**Purpose**: Detect when user clicks on trip folders

**Implementation**:
```typescript
// Add to class properties
private raycaster = new THREE.Raycaster();
private focusedFolderId: string | null = null;
private isFocusing = false;

// Add @Output for events
@Output() tripClicked = new EventEmitter<any>();
@Output() rightClick = new EventEmitter<{lat: number, lon: number}>();

// Modify onMouseDown to add raycasting
private onMouseDown(event: MouseEvent): void {
  this.freeSpinning = false;
  
  // Get normalized mouse coordinates
  const rect = this.renderer.domElement.getBoundingClientRect();
  const mouse = {
    x: ((event.clientX - rect.left) / rect.width) * 2 - 1,
    y: -((event.clientY - rect.top) / rect.height) * 2 + 1
  };

  // Update raycaster
  this.raycaster.setFromCamera(mouse, this.camera);

  // Find intersections with folders
  const intersections = this.raycaster.intersectObjects(this.scene.children, true);
  if (intersections.length > 0) {
    const clickedPlane = intersections.find(x => x.object.geometry?.type === 'PlaneGeometry');
    if (!clickedPlane) return;

    // Find folder parent
    let folder = clickedPlane.object;
    while (folder && folder.name !== 'folder') {
      folder = folder.parent;
    }

    if (folder && folder.userData.id) {
      const trip = folder.userData;
      const isCentered = this.isFolderCentered(trip.coords);

      if (this.focusedFolderId === trip.id && isCentered && !this.isFocusing) {
        // Second click - open modal
        this.tripClicked.emit(trip);
      } else {
        // First click - smooth rotate to center
        this.focusedFolderId = trip.id;
        this.isFocusing = true;
        this.rotateSmooth(trip.coords.lat, trip.coords.lon, () => {
          this.isFocusing = false;
        });
      }
    }
  }
}
```

### 2. Smooth Rotation Animation
**Purpose**: Smoothly rotate Earth to focus on clicked trip

**Implementation**:
```typescript
// Add to class properties
private targetLat: number | null = null;
private targetLon: number | null = null;
private rotateCallback: (() => void) | null = null;
private readonly LERP_SPEED = 0.1;

// Add method
private rotateSmooth(lat: number, lon: number, callback?: () => void): void {
  this.targetLat = lat;
  this.targetLon = lon;
  this.rotateCallback = callback || null;
  this.freeSpinning = false;
}

// Modify animate() to include smooth rotation
private animate(): void {
  const deltaTime = this.clock.getDelta();

  // Smooth rotation to target
  if (this.targetLat !== null && this.targetLon !== null) {
    const currentLat = this.getLatitude();
    const currentLon = this.getLongitude();
    
    const newLat = currentLat + (this.targetLat - currentLat) * this.LERP_SPEED;
    const newLon = currentLon + (this.targetLon - currentLon) * this.LERP_SPEED;
    
    this.rotate(newLat, newLon);
    
    // Check if centered
    if (Math.abs(this.targetLat - newLat) < 0.1 && Math.abs(this.targetLon - newLon) < 0.1) {
      this.targetLat = null;
      this.targetLon = null;
      if (this.rotateCallback) {
        this.rotateCallback();
        this.rotateCallback = null;
      }
    }
  } else if (this.freeSpinning) {
    // Original free spinning code
    this.speed.lat *= this.DAMPING;
    this.speed.lon *= this.DAMPING;
    this.rotate(
      this.getLatitude() + this.speed.lat * deltaTime,
      this.getLongitude() + this.speed.lon * deltaTime
    );
  }

  // ... rest of animate
}

// Helper method
private isFolderCentered(coords: {lat: number, lon: number}): boolean {
  const currentLat = this.getLatitude();
  const currentLon = this.getLongitude();
  const latDiff = Math.abs(currentLat - coords.lat);
  const lonDiff = Math.abs(currentLon - coords.lon);
  return latDiff < 5 && lonDiff < 5;
}
```

### 3. Right-Click Context Menu
**Purpose**: Allow adding trips by right-clicking on Earth

**Implementation**:
```typescript
// Add to initThreeJS()
this.renderer.domElement.addEventListener('contextmenu', (e) => this.onContextMenu(e));

// Add method
private onContextMenu(event: MouseEvent): void {
  event.preventDefault();
  
  const rect = this.renderer.domElement.getBoundingClientRect();
  const mouse = {
    x: ((event.clientX - rect.left) / rect.width) * 2 - 1,
    y: -((event.clientY - rect.top) / rect.height) * 2 + 1
  };

  this.raycaster.setFromCamera(mouse, this.camera);
  const intersections = this.raycaster.intersectObject(this.earth);
  
  if (intersections.length > 0) {
    const point = intersections[0].point;
    const coords = this.cartesianToLatLon(point);
    this.rightClick.emit(coords);
  }
}

// Helper method
private cartesianToLatLon(point: THREE.Vector3): {lat: number, lon: number} {
  const lat = this.rad2deg(Math.asin(point.y));
  const lon = this.rad2deg(Math.atan2(point.x, point.z));
  return { lat, lon };
}
```

### 4. Update folder userData
**Change in createTripFolder()**:
```typescript
folderGroup.userData = { ...trip, id: trip.id };  // Add id to userData
```

## 🔄 Integration in TripsPageComponent

### Update trips.component.ts
```typescript
import { Component } from '@angular/core';
import { CommonModule } from '@angular/common';
import { EarthViewerComponent } from '../../components/earth-viewer/earth-viewer';
import { TripGalleryModalComponent } from '../../components/trip-gallery-modal/trip-gallery-modal.component';
import { LightboxComponent } from '../../components/lightbox/lightbox.component';
import { AddTripModalComponent } from '../../components/add-trip-modal/add-trip-modal.component';
import { SpaceBackgroundComponent } from '../../components/space-background/space-background';
import { LanguageSelectorComponent } from '../../components/language-selector/language-selector';

@Component({
  selector: 'app-trips',
  imports: [
    CommonModule,
    EarthViewerComponent,
    TripGalleryModalComponent,
    LightboxComponent,
    AddTripModalComponent,
    SpaceBackgroundComponent,
    LanguageSelectorComponent
  ],
  templateUrl: './trips.html',
  styleUrl: './trips.css'
})
export class TripsPage {
  // Modal state
  selectedTrip: any = null;
  lightboxImages: string[] = [];
  lightboxIndex = 0;
  addTripCoords: {lat: number, lon: number} | null = null;

  // Event handlers
  onTripClicked(trip: any) {
    this.selectedTrip = trip;
  }

  closeTripModal() {
    this.selectedTrip = null;
  }

  openLightbox(index: number) {
    if (this.selectedTrip) {
      this.lightboxImages = this.selectedTrip.images;
      this.lightboxIndex = index;
    }
  }

  closeLightbox() {
    this.lightboxImages = [];
  }

  onRightClick(coords: {lat: number, lon: number}) {
    this.addTripCoords = coords;
  }

  closeAddTripModal() {
    this.addTripCoords = null;
  }

  onSaveTrip(tripData: any) {
    console.log('Save trip:', tripData);
    // TODO: Implement trip saving logic
    this.closeAddTripModal();
  }
}
```

### Update trips.html
```html
<app-space-background />
<app-language-selector />

<div class="title-container">
  <h1 class="title">{{ 'app.title' | i18n }}</h1>
</div>

<app-earth-viewer 
  (tripClicked)="onTripClicked($event)"
  (rightClick)="onRightClick($event)">
</app-earth-viewer>

<!-- Trip Gallery Modal -->
<app-trip-gallery-modal 
  *ngIf="selectedTrip"
  [trip]="selectedTrip"
  (closeModal)="closeTripModal()"
  (openImage)="openLightbox($event)">
</app-trip-gallery-modal>

<!-- Lightbox -->
<app-lightbox
  *ngIf="lightboxImages.length > 0"
  [images]="lightboxImages"
  [initialIndex]="lightboxIndex"
  (closeModal)="closeLightbox()">
</app-lightbox>

<!-- Add Trip Modal -->
<app-add-trip-modal
  *ngIf="addTripCoords"
  [coordinates]="addTripCoords"
  (closeModal)="closeAddTripModal()"
  (saveTrip)="onSaveTrip($event)">
</app-add-trip-modal>
```

## Summary

### Files to Modify:
1. ✅ Created: `trip-gallery-modal.component.ts/html/css`
2. ✅ Created: `lightbox.component.ts/html/css`
3. ✅ Created: `add-trip-modal.component.ts/html/css`
4. 🔄 Update: `earth-viewer.ts` (add click detection, smooth rotation, raycasting)
5. 🔄 Update: `trips.ts` (add modal state and event handlers)
6. 🔄 Update: `trips.html` (add modal components)

### Features Added:
- ✅ Trip gallery modal with image loading
- ✅ Lightbox with keyboard navigation and fade transitions
- ✅ Add trip modal with Nominatim geocoding
- 🔄 Click detection on folders
- 🔄 Smooth rotation animation
- 🔄 Right-click context menu
- 🔄 Modal integration

### Testing Checklist:
1. Click folder once → smooth rotation to center
2. Click centered folder → opens trip gallery
3. Click image in gallery → opens lightbox
4. Navigate lightbox → prev/next with keyboard arrows
5. Press Escape → closes modals
6. Right-click Earth → opens add trip modal with geocoded location
