# Internationalization (i18n) Guide

## Overview

This application now supports three languages:
- **en-US** - English (United States)
- **pt-BR** - Português (Brasil)
- **es-ES** - Español (España)

## Features

### 1. Automatic Language Detection
The application automatically detects the user's browser/system language on first visit and sets it as the default language. Supports exact matches (e.g., `pt-BR`) and language family matches (e.g., `pt` → `pt-BR`).

### 2. Language Selector
A dropdown menu in the top-right corner allows users to switch between languages instantly.

### 3. Persistent Language Selection
The selected language is saved to `localStorage` and automatically loaded when the user returns to the application. User preference always takes precedence over system detection.

### 4. Dynamic Translation
All text in the application updates immediately when the language is changed, including:
- Page titles and headings
- Button labels
- Form labels and placeholders
- Modal content
- Loading messages
- Error messages
- Console logs (optional)
- Date formatting with localized month names

## File Structure

```
i18n.js                 # Translation module with all language strings
index.html              # Updated with data-i18n attributes
main.js                 # Updated to use translation functions
```

## How It Works

### i18n.js Module

The `i18n.js` module exports several functions:

- **`t(key)`** - Gets the translated string for the given key
- **`setLanguage(lang)`** - Changes the current language
- **`getCurrentLanguage()`** - Returns the current language code
- **`formatDate(dateString)`** - Formats dates with localized month names
- **`getMonthName(monthIndex)`** - Gets the localized month name
- **`initI18n()`** - Initializes the i18n system

### HTML Translation Attributes

Three special attributes are used for translations:

1. **`data-i18n`** - For element text content
   ```html
   <h1 data-i18n="app.title">World Travel Album</h1>
   ```

2. **`data-i18n-placeholder`** - For input placeholders
   ```html
   <input data-i18n-placeholder="addTrip.locationPlaceholder" />
   ```

3. **`data-i18n-aria`** - For ARIA labels
   ```html
   <button data-i18n-aria="lightbox.close">...</button>
   ```

### JavaScript Translation

Use the `t()` function to get translated strings:

```javascript
import { t } from './i18n.js';

console.log(t('console.loading'));
alert(t('addTrip.minImagesAlert'));
```

### Date Formatting

Use the `formatDate()` function for localized date strings:

```javascript
import { formatDate } from './i18n.js';

const formattedDate = formatDate(trip.date);
// en-US: "March 2024"
// pt-BR: "Março 2024"
// es-ES: "Marzo 2024"
```

## Adding a New Language

To add a new language:

1. Open `i18n.js`
2. Add a new language object to the `translations` object:

```javascript
const translations = {
  'en-US': { ... },
  'pt-BR': { ... },
  'es-ES': { ... },
  'fr-FR': {  // New language
    'app.title': 'Album de Voyage Mondial',
    // ... all other translations
  }
};
```

3. Update the language selector in `index.html`:

```html
<select id="language-selector">
  <option value="en-US">English</option>
  <option value="pt-BR">Português</option>
  <option value="es-ES">Español</option>
  <option value="fr-FR">Français</option>  <!-- New option -->
</select>
```

## Translation Keys Reference

### App UI
- `app.title` - Main application title
- `texture.loading` - Texture loading indicator
- `detail.level` - Detail level label
- `detail.scroll` - Scroll to zoom instruction
- `detail.max` - Maximum zoom level text

### Context Menu
- `context.addTrip` - Add trip button text

### Add Trip Modal
- `addTrip.title` - Modal title
- `addTrip.location` - Location field label
- `addTrip.locationPlaceholder` - Location input placeholder
- `addTrip.date` - Date field label
- `addTrip.latitude` - Latitude label
- `addTrip.longitude` - Longitude label
- `addTrip.images` - Images field label
- `addTrip.imagesNote` - Image upload note
- `addTrip.submit` - Submit button
- `addTrip.cancel` - Cancel button
- `addTrip.loadingLocation` - Loading location message
- `addTrip.unknownLocation` - Unknown location fallback
- `addTrip.enterLocation` - Placeholder for manual entry
- `addTrip.minImagesAlert` - Minimum images validation error
- `addTrip.errorAlert` - General error message

### Trip Modal
- `trip.loading` - Loading state text
- `trip.location` - Location label
- `trip.errorLoading` - Error loading images message

### Lightbox
- `lightbox.close` - Close button aria label
- `lightbox.previous` - Previous button aria label
- `lightbox.next` - Next button aria label

### Months
- `month.january` through `month.december` - Localized month names

### Console Messages (Optional)
All console messages have translation keys starting with `console.*`

## Language Change Event

The application dispatches a custom event when the language changes:

```javascript
window.addEventListener('languageChanged', (event) => {
  console.log('New language:', event.detail.language);
  // Update dynamic content here
});
```

This event is used to update:
- Trip labels with localized dates
- Any dynamically generated content
- Modal content that was already loaded

## Browser Support

The i18n implementation uses:
- `localStorage` for persistence
- Custom Events API
- ES6 modules

All modern browsers are supported.

## Automatic Language Detection

The application uses a smart language detection system:

1. **First Priority**: User's saved preference from `localStorage`
2. **Second Priority**: Browser/system language detection
3. **Fallback**: English (`en-US`)

### Detection Logic

1. **Exact Match**: If the browser language exactly matches (e.g., `pt-BR`), use it
2. **Language Family Match**: If the language code matches (e.g., `pt` matches `pt-BR`), use it
3. **Default Fallback**: If no match, default to `en-US`

### Examples

- Browser language `pt-BR` → App language `pt-BR` ✓
- Browser language `pt` → App language `pt-BR` ✓
- Browser language `es-MX` → App language `es-ES` ✓
- Browser language `fr-FR` → App language `en-US` (fallback) ✓
- User manually selects language → Saved to localStorage → Always used ✓

## Notes

- The default language is automatically detected from the browser
- If a translation key is missing, it falls back to the English version
- If the English version is also missing, the key itself is displayed
- Language preference persists across browser sessions
- Date formatting respects the selected language, not the browser locale
- Manual language selection always takes precedence over automatic detection
