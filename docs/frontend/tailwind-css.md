# Tailwind CSS Documentation

## Overview

Tailwind CSS is a utility-first CSS framework that enables rapid UI development through pre-defined utility classes. For our zoom-and-enhance application, Tailwind provides responsive design, form styling, and image handling capabilities.

## Installation and Setup

### Installation
```bash
npm install tailwindcss
npx tailwindcss init
```

### Configuration
```javascript
// tailwind.config.js
module.exports = {
  content: [
    "./src/**/*.{js,jsx,ts,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        primary: {
          50: '#f0f9ff',
          500: '#3b82f6',
          600: '#2563eb',
          700: '#1d4ed8'
        }
      }
    },
  },
  plugins: [],
}
```

## Responsive Design for Image Enhancement

### Breakpoints
```css
/* Default Tailwind breakpoints */
sm: 640px   /* Small devices */
md: 768px   /* Medium devices */
lg: 1024px  /* Large devices */
xl: 1280px  /* Extra large devices */
2xl: 1536px /* 2X large devices */
```

### Responsive Image Container
```jsx
// Image upload and display component
<div className="mx-auto max-w-md overflow-hidden rounded-xl bg-white shadow-md md:max-w-2xl">
  <div className="md:flex">
    <div className="md:shrink-0">
      <img 
        className="h-48 w-full object-cover md:h-full md:w-48"
        src="/uploaded-image.jpg"
        alt="User uploaded image"
      />
    </div>
    <div className="p-8">
      <h3 className="text-lg font-semibold">Enhancement Options</h3>
      <button className="mt-4 px-4 py-2 bg-blue-600 text-white rounded hover:bg-blue-700">
        Enhance Image
      </button>
    </div>
  </div>
</div>
```

## Form Components

### File Upload Area
```jsx
<div className="flex flex-col items-center justify-center w-full h-64 border-2 border-gray-300 border-dashed rounded-lg cursor-pointer bg-gray-50 hover:bg-gray-100">
  <div className="flex flex-col items-center justify-center pt-5 pb-6">
    <svg className="w-8 h-8 mb-4 text-gray-500" aria-hidden="true" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 20 16">
      <path stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M13 13h3a3 3 0 0 0 0-6h-.025A5.56 5.56 0 0 0 16 6.5 5.5 5.5 0 0 0 5.207 5.021C5.137 5.017 5.071 5 5 5a4 4 0 0 0 0 8h2.167M10 15V6m0 0L8 8m2-2 2 2"/>
    </svg>
    <p className="mb-2 text-sm text-gray-500">
      <span className="font-semibold">Click to upload</span> or drag and drop
    </p>
    <p className="text-xs text-gray-500">PNG, JPG or WEBP (MAX. 50MB)</p>
  </div>
  <input type="file" className="hidden" />
</div>
```

### Enhancement Controls
```jsx
<div className="space-y-4 p-6 bg-white rounded-lg shadow">
  <h3 className="text-lg font-medium">Enhancement Settings</h3>
  
  {/* Scale Factor */}
  <div>
    <label className="block text-sm font-medium text-gray-700">Scale Factor</label>
    <select className="mt-1 block w-full rounded-md border-gray-300 shadow-sm focus:border-blue-500 focus:ring-blue-500">
      <option value="2">2x Enhancement</option>
      <option value="4">4x Enhancement</option>
      <option value="8">8x Enhancement</option>
    </select>
  </div>
  
  {/* Enhancement Type */}
  <div>
    <label className="block text-sm font-medium text-gray-700">Enhancement Type</label>
    <div className="mt-2 space-y-2">
      <label className="flex items-center">
        <input type="radio" name="enhancement" value="hybrid" className="text-blue-600 focus:ring-blue-500" />
        <span className="ml-2 text-sm">Smart Enhancement (Faces + Background)</span>
      </label>
      <label className="flex items-center">
        <input type="radio" name="enhancement" value="general" className="text-blue-600 focus:ring-blue-500" />
        <span className="ml-2 text-sm">General Enhancement</span>
      </label>
    </div>
  </div>
</div>
```

## Image Display Components

### Before/After Comparison
```jsx
<div className="grid grid-cols-1 md:grid-cols-2 gap-4">
  <div className="space-y-2">
    <h4 className="text-sm font-medium text-gray-700">Original</h4>
    <img 
      className="w-full h-64 object-cover rounded-lg border"
      src="/original-image.jpg"
      alt="Original image"
    />
  </div>
  <div className="space-y-2">
    <h4 className="text-sm font-medium text-gray-700">Enhanced</h4>
    <img 
      className="w-full h-64 object-cover rounded-lg border"
      src="/enhanced-image.jpg"
      alt="Enhanced image"
    />
  </div>
</div>
```

### Interactive Image Viewer
```jsx
<div className="relative bg-gray-100 rounded-lg overflow-hidden">
  <img 
    className="w-full h-auto transition-transform duration-200 hover:scale-105"
    src="/image-to-enhance.jpg"
    alt="Image for enhancement"
  />
  <div className="absolute inset-0 bg-black bg-opacity-0 hover:bg-opacity-10 transition-opacity duration-200">
    <div className="absolute bottom-4 right-4">
      <button className="px-3 py-1 bg-white bg-opacity-90 text-sm rounded shadow hover:bg-opacity-100">
        Zoom In
      </button>
    </div>
  </div>
</div>
```

## Loading and Progress States

### Processing Indicator
```jsx
<div className="flex items-center justify-center p-8">
  <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600"></div>
  <div className="ml-4">
    <p className="text-lg font-medium">Enhancing your image...</p>
    <p className="text-sm text-gray-500">This may take 1-2 minutes</p>
  </div>
</div>
```

### Progress Bar
```jsx
<div className="w-full bg-gray-200 rounded-full h-2">
  <div 
    className="bg-blue-600 h-2 rounded-full transition-all duration-300"
    style={{ width: `${progress}%` }}
  ></div>
</div>
<p className="text-sm text-gray-600 mt-2">{progress}% complete</p>
```

## Utility Classes for Images

### Image Sizing and Fitting
```jsx
{/* Responsive image sizing */}
<img className="w-full h-48 md:h-64 lg:h-80 object-cover" />

{/* Fixed aspect ratio */}
<div className="aspect-w-16 aspect-h-9">
  <img className="object-cover" />
</div>

{/* Image with border and shadow */}
<img className="border-2 border-gray-200 rounded-lg shadow-lg" />
```

### Hover Effects
```jsx
{/* Image with hover zoom */}
<img className="transition-transform duration-300 hover:scale-110" />

{/* Image with hover opacity */}
<img className="transition-opacity duration-300 hover:opacity-75" />
```

## Layout Components

### Main Application Layout
```jsx
<div className="min-h-screen bg-gray-50">
  {/* Header */}
  <header className="bg-white shadow">
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
      <div className="flex justify-between h-16">
        <div className="flex items-center">
          <h1 className="text-xl font-semibold">Zoom & Enhance</h1>
        </div>
      </div>
    </div>
  </header>
  
  {/* Main Content */}
  <main className="max-w-7xl mx-auto py-6 sm:px-6 lg:px-8">
    <div className="px-4 py-6 sm:px-0">
      {/* Content goes here */}
    </div>
  </main>
</div>
```

### Card Layout for Results
```jsx
<div className="bg-white overflow-hidden shadow rounded-lg">
  <div className="px-4 py-5 sm:p-6">
    <h3 className="text-lg leading-6 font-medium text-gray-900">
      Enhancement Results
    </h3>
    <div className="mt-2 max-w-xl text-sm text-gray-500">
      <p>Your image has been successfully enhanced using AI.</p>
    </div>
    <div className="mt-5">
      <button className="bg-blue-600 hover:bg-blue-700 text-white font-bold py-2 px-4 rounded">
        Download Enhanced Image
      </button>
    </div>
  </div>
</div>
```

## Mobile-First Responsive Design

### Mobile Upload Interface
```jsx
<div className="sm:hidden">
  {/* Mobile-optimized upload */}
  <div className="p-4">
    <button className="w-full py-8 border-2 border-dashed border-gray-300 rounded-lg text-center">
      <div className="space-y-2">
        <svg className="mx-auto h-12 w-12 text-gray-400" />
        <p className="text-lg font-medium">Tap to Upload Photo</p>
      </div>
    </button>
  </div>
</div>
```

### Desktop Interface
```jsx
<div className="hidden sm:block">
  {/* Desktop drag-and-drop interface */}
  <div className="border-2 border-dashed border-gray-300 rounded-lg p-12">
    <div className="text-center">
      <svg className="mx-auto h-16 w-16 text-gray-400" />
      <h3 className="mt-4 text-lg font-medium">Drag and drop your image</h3>
      <p className="mt-2 text-sm text-gray-500">or click to browse files</p>
    </div>
  </div>
</div>
```

## Custom CSS for Image Enhancement

### Selection Overlay
```css
@layer components {
  .selection-overlay {
    @apply absolute inset-0 border-2 border-dashed border-blue-500 bg-blue-500 bg-opacity-10;
  }
  
  .enhancement-zone {
    @apply relative overflow-hidden rounded-lg;
  }
  
  .zoom-controls {
    @apply absolute top-4 right-4 space-x-2;
  }
}
```

## Integration with React Components

### Tailwind with React State
```jsx
const [isEnhancing, setIsEnhancing] = useState(false);
const [enhancementType, setEnhancementType] = useState('hybrid');

return (
  <div className={`
    transition-all duration-300
    ${isEnhancing ? 'opacity-50 pointer-events-none' : 'opacity-100'}
  `}>
    <button 
      className={`
        px-4 py-2 rounded font-medium transition-colors
        ${enhancementType === 'hybrid' 
          ? 'bg-blue-600 text-white' 
          : 'bg-gray-200 text-gray-700 hover:bg-gray-300'
        }
      `}
      onClick={() => setEnhancementType('hybrid')}
    >
      Smart Enhancement
    </button>
  </div>
);
```

## Best Practices

1. **Mobile-First Design**: Start with mobile styles, then add larger screen styles
2. **Consistent Spacing**: Use Tailwind's spacing scale (4, 8, 16, etc.)
3. **Color Consistency**: Define custom colors in the config file
4. **Component Classes**: Use `@layer components` for reusable component styles
5. **Performance**: Use `purge` option to remove unused CSS in production

## Performance Optimization

### CSS Purging
```javascript
// tailwind.config.js
module.exports = {
  content: [
    "./src/**/*.{js,jsx,ts,tsx}",
  ],
  // This ensures unused styles are removed in production
}
```

This Tailwind CSS setup provides a solid foundation for building a responsive, accessible, and visually appealing zoom-and-enhance application with efficient styling and consistent design patterns. 