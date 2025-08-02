# React.js Documentation

## Overview

React is a JavaScript library for building user interfaces, designed for gradual adoption and creating interactive web applications. This documentation covers the essential concepts and patterns used in the Zoom and Enhance application.

## Core Concepts

### Components and JSX

React applications are built using components - reusable pieces of UI that return JSX (JavaScript XML). Components can be written as functions or classes, with functional components being the modern standard.

```javascript
function Gallery() {
  return (
    <div>
      <h1>Image Gallery</h1>
      <p>Welcome to the Zoom and Enhance application</p>
    </div>
  );
}
```

### State Management with useState

The `useState` Hook allows functional components to manage state. It returns an array with the current state value and a setter function.

```javascript
import { useState } from 'react';

function ImageUpload() {
  const [selectedFile, setSelectedFile] = useState(null);
  const [uploadProgress, setUploadProgress] = useState(0);

  function handleFileSelect(event) {
    setSelectedFile(event.target.files[0]);
  }

  return (
    <div>
      <input type="file" onChange={handleFileSelect} />
      {selectedFile && <p>Selected: {selectedFile.name}</p>}
    </div>
  );
}
```

## Essential Hooks for Image Processing

### useState Hook

**Purpose**: Manages component state in functional components.

```javascript
const [state, setState] = useState(initialValue);
```

**Parameters**:
- `initialState`: The initial state value (can be a value or function)

**Returns**: 
- Array with current state and setter function

**Example for Image Viewer**:
```javascript
function ImageViewer() {
  const [zoomLevel, setZoomLevel] = useState(1);
  const [panPosition, setPanPosition] = useState({ x: 0, y: 0 });
  const [selectedRegion, setSelectedRegion] = useState(null);

  function handleZoom(newZoom) {
    setZoomLevel(newZoom);
  }

  function handlePan(newPosition) {
    setPanPosition(newPosition);
  }

  return (
    <div>
      <canvas 
        style={{ 
          transform: `scale(${zoomLevel}) translate(${panPosition.x}px, ${panPosition.y}px)` 
        }}
      />
      <div>
        <button onClick={() => handleZoom(zoomLevel * 1.2)}>Zoom In</button>
        <button onClick={() => handleZoom(zoomLevel * 0.8)}>Zoom Out</button>
      </div>
    </div>
  );
}
```

### useEffect Hook

**Purpose**: Performs side effects (data fetching, subscriptions, DOM manipulation).

```javascript
useEffect(setup, dependencies?)
```

**Example for Image Loading**:
```javascript
import { useState, useEffect } from 'react';

function ImageProcessor({ imageId }) {
  const [image, setImage] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function loadImage() {
      setLoading(true);
      try {
        const response = await fetch(`/api/images/${imageId}`);
        const imageData = await response.blob();
        setImage(URL.createObjectURL(imageData));
      } catch (error) {
        console.error('Failed to load image:', error);
      } finally {
        setLoading(false);
      }
    }

    if (imageId) {
      loadImage();
    }

    // Cleanup function
    return () => {
      if (image) {
        URL.revokeObjectURL(image);
      }
    };
  }, [imageId]); // Re-run when imageId changes

  if (loading) return <div>Loading image...</div>;
  if (!image) return <div>No image to display</div>;

  return <img src={image} alt="Processed image" />;
}
```

### useReducer Hook

**Purpose**: Manages complex state logic with a reducer function.

```javascript
const [state, dispatch] = useReducer(reducer, initialState);
```

**Example for Enhancement Processing**:
```javascript
import { useReducer } from 'react';

const enhancementReducer = (state, action) => {
  switch (action.type) {
    case 'START_ENHANCEMENT':
      return {
        ...state,
        status: 'processing',
        progress: 0,
        error: null
      };
    case 'UPDATE_PROGRESS':
      return {
        ...state,
        progress: action.progress
      };
    case 'COMPLETE_ENHANCEMENT':
      return {
        ...state,
        status: 'completed',
        progress: 100,
        result: action.result
      };
    case 'ERROR':
      return {
        ...state,
        status: 'error',
        error: action.error
      };
    default:
      return state;
  }
};

function EnhancementProcessor() {
  const [state, dispatch] = useReducer(enhancementReducer, {
    status: 'idle',
    progress: 0,
    result: null,
    error: null
  });

  async function startEnhancement(imageData) {
    dispatch({ type: 'START_ENHANCEMENT' });
    
    try {
      const response = await fetch('/api/enhance', {
        method: 'POST',
        body: JSON.stringify({ image: imageData }),
        headers: { 'Content-Type': 'application/json' }
      });
      
      const result = await response.json();
      dispatch({ type: 'COMPLETE_ENHANCEMENT', result });
    } catch (error) {
      dispatch({ type: 'ERROR', error: error.message });
    }
  }

  return (
    <div>
      {state.status === 'processing' && (
        <div>Processing... {state.progress}%</div>
      )}
      {state.status === 'completed' && (
        <div>Enhancement complete!</div>
      )}
      {state.status === 'error' && (
        <div>Error: {state.error}</div>
      )}
    </div>
  );
}
```

## Custom Hooks for Image Processing

Custom hooks allow you to extract component logic into reusable functions.

### useImageUpload Hook

```javascript
import { useState, useCallback } from 'react';

export function useImageUpload() {
  const [uploadState, setUploadState] = useState({
    isUploading: false,
    progress: 0,
    error: null,
    uploadedImage: null
  });

  const uploadImage = useCallback(async (file) => {
    setUploadState(prev => ({ ...prev, isUploading: true, error: null }));

    const formData = new FormData();
    formData.append('image', file);

    try {
      const xhr = new XMLHttpRequest();
      
      // Track upload progress
      xhr.upload.onprogress = (event) => {
        if (event.lengthComputable) {
          const progress = (event.loaded / event.total) * 100;
          setUploadState(prev => ({ ...prev, progress }));
        }
      };

      const response = await new Promise((resolve, reject) => {
        xhr.onload = () => resolve(xhr.response);
        xhr.onerror = () => reject(new Error('Upload failed'));
        xhr.open('POST', '/api/upload');
        xhr.send(formData);
      });

      const result = JSON.parse(response);
      setUploadState({
        isUploading: false,
        progress: 100,
        error: null,
        uploadedImage: result.data
      });

      return result.data;
    } catch (error) {
      setUploadState(prev => ({
        ...prev,
        isUploading: false,
        error: error.message
      }));
      throw error;
    }
  }, []);

  return {
    ...uploadState,
    uploadImage
  };
}
```

### useZoomAndPan Hook

```javascript
import { useState, useCallback, useRef } from 'react';

export function useZoomAndPan(initialZoom = 1) {
  const [zoom, setZoom] = useState(initialZoom);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const isDragging = useRef(false);
  const lastPanPoint = useRef({ x: 0, y: 0 });

  const handleZoomIn = useCallback(() => {
    setZoom(prev => Math.min(prev * 1.2, 8));
  }, []);

  const handleZoomOut = useCallback(() => {
    setZoom(prev => Math.max(prev * 0.8, 0.1));
  }, []);

  const handleWheelZoom = useCallback((event) => {
    event.preventDefault();
    const delta = event.deltaY > 0 ? 0.9 : 1.1;
    setZoom(prev => Math.min(Math.max(prev * delta, 0.1), 8));
  }, []);

  const handleMouseDown = useCallback((event) => {
    isDragging.current = true;
    lastPanPoint.current = { x: event.clientX, y: event.clientY };
  }, []);

  const handleMouseMove = useCallback((event) => {
    if (!isDragging.current) return;

    const deltaX = event.clientX - lastPanPoint.current.x;
    const deltaY = event.clientY - lastPanPoint.current.y;

    setPan(prev => ({
      x: prev.x + deltaX,
      y: prev.y + deltaY
    }));

    lastPanPoint.current = { x: event.clientX, y: event.clientY };
  }, []);

  const handleMouseUp = useCallback(() => {
    isDragging.current = false;
  }, []);

  const resetView = useCallback(() => {
    setZoom(1);
    setPan({ x: 0, y: 0 });
  }, []);

  return {
    zoom,
    pan,
    handleZoomIn,
    handleZoomOut,
    handleWheelZoom,
    handleMouseDown,
    handleMouseMove,
    handleMouseUp,
    resetView
  };
}
```

## Component Patterns for Image Processing

### File Upload Component

```javascript
import { useImageUpload } from '../hooks/useImageUpload';

function ImageUploadComponent({ onImageUploaded }) {
  const { isUploading, progress, error, uploadImage } = useImageUpload();

  const handleFileSelect = async (event) => {
    const file = event.target.files[0];
    if (!file) return;

    // Validate file type
    if (!file.type.startsWith('image/')) {
      alert('Please select an image file');
      return;
    }

    // Validate file size (10MB limit)
    if (file.size > 10 * 1024 * 1024) {
      alert('File size must be less than 10MB');
      return;
    }

    try {
      const uploadedImage = await uploadImage(file);
      onImageUploaded(uploadedImage);
    } catch (error) {
      console.error('Upload failed:', error);
    }
  };

  return (
    <div className="upload-area">
      <input
        type="file"
        accept="image/*"
        onChange={handleFileSelect}
        disabled={isUploading}
      />
      
      {isUploading && (
        <div className="upload-progress">
          <div>Uploading... {Math.round(progress)}%</div>
          <div className="progress-bar">
            <div 
              className="progress-fill"
              style={{ width: `${progress}%` }}
            />
          </div>
        </div>
      )}
      
      {error && (
        <div className="error-message">
          Error: {error}
        </div>
      )}
    </div>
  );
}
```

### Image Viewer with Zoom and Pan

```javascript
import { useZoomAndPan } from '../hooks/useZoomAndPan';

function ImageViewer({ imageUrl, onRegionSelect }) {
  const {
    zoom,
    pan,
    handleZoomIn,
    handleZoomOut,
    handleWheelZoom,
    handleMouseDown,
    handleMouseMove,
    handleMouseUp,
    resetView
  } = useZoomAndPan();

  const [isSelecting, setIsSelecting] = useState(false);
  const [selection, setSelection] = useState(null);

  return (
    <div className="image-viewer">
      <div className="viewer-controls">
        <button onClick={handleZoomIn}>Zoom In</button>
        <button onClick={handleZoomOut}>Zoom Out</button>
        <button onClick={resetView}>Reset View</button>
        <span>Zoom: {Math.round(zoom * 100)}%</span>
      </div>
      
      <div 
        className="viewer-container"
        onWheel={handleWheelZoom}
        onMouseDown={handleMouseDown}
        onMouseMove={handleMouseMove}
        onMouseUp={handleMouseUp}
      >
        <img
          src={imageUrl}
          alt="Image to process"
          style={{
            transform: `scale(${zoom}) translate(${pan.x}px, ${pan.y}px)`,
            transformOrigin: '0 0'
          }}
          draggable={false}
        />
        
        {selection && (
          <div 
            className="selection-overlay"
            style={{
              left: selection.x,
              top: selection.y,
              width: selection.width,
              height: selection.height
            }}
          />
        )}
      </div>
    </div>
  );
}
```

## State Management Best Practices

### 1. Keep State Minimal
Only store values that trigger re-renders in state. Derive other values during render.

```javascript
function ImageProcessor({ image }) {
  const [cropRegion, setCropRegion] = useState(null);
  
  // Derive these values - don't store in state
  const hasCropRegion = cropRegion !== null;
  const cropDimensions = cropRegion ? 
    `${cropRegion.width}x${cropRegion.height}` : 
    'No selection';

  return (
    <div>
      <p>Crop dimensions: {cropDimensions}</p>
      <button disabled={!hasCropRegion}>
        Enhance Region
      </button>
    </div>
  );
}
```

### 2. Lift State Up
Share state between components by moving it to their common parent.

```javascript
function ImageProcessor() {
  const [selectedImage, setSelectedImage] = useState(null);
  const [cropRegion, setCropRegion] = useState(null);

  return (
    <div>
      <ImageUpload onImageSelect={setSelectedImage} />
      {selectedImage && (
        <ImageViewer 
          image={selectedImage}
          onCropSelect={setCropRegion}
        />
      )}
      {cropRegion && (
        <EnhancementPanel 
          image={selectedImage}
          region={cropRegion}
        />
      )}
    </div>
  );
}
```

### 3. Use Reducers for Complex State

When state updates depend on previous state or involve multiple related values:

```javascript
const imageProcessorReducer = (state, action) => {
  switch (action.type) {
    case 'SET_IMAGE':
      return {
        ...state,
        selectedImage: action.image,
        cropRegion: null, // Reset crop when new image is selected
        enhancementStatus: 'idle'
      };
    case 'SET_CROP':
      return {
        ...state,
        cropRegion: action.region
      };
    case 'START_ENHANCEMENT':
      return {
        ...state,
        enhancementStatus: 'processing',
        enhancementProgress: 0
      };
    default:
      return state;
  }
};
```

## Error Handling

### Error Boundaries

Create error boundaries to catch and handle errors in child components:

```javascript
class ImageProcessorErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, error: null };
  }

  static getDerivedStateFromError(error) {
    return { hasError: true, error };
  }

  componentDidCatch(error, errorInfo) {
    console.error('Image processor error:', error, errorInfo);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="error-fallback">
          <h2>Something went wrong with image processing</h2>
          <p>{this.state.error?.message}</p>
          <button onClick={() => this.setState({ hasError: false, error: null })}>
            Try Again
          </button>
        </div>
      );
    }

    return this.props.children;
  }
}
```

## Performance Optimization

### Memoization

Use `React.memo` for expensive components and `useMemo`/`useCallback` for expensive calculations:

```javascript
import { memo, useMemo, useCallback } from 'react';

const ImageThumbnail = memo(function ImageThumbnail({ image, size }) {
  const thumbnailUrl = useMemo(() => {
    // Expensive thumbnail generation
    return generateThumbnail(image, size);
  }, [image, size]);

  return <img src={thumbnailUrl} alt="Thumbnail" />;
});

function ImageGallery({ images }) {
  const handleImageSelect = useCallback((imageId) => {
    // Handle selection logic
  }, []);

  return (
    <div className="gallery">
      {images.map(image => (
        <ImageThumbnail
          key={image.id}
          image={image}
          size={150}
          onSelect={handleImageSelect}
        />
      ))}
    </div>
  );
}
```

## Integration with Canvas Libraries

For our zoom and enhance application, React components will integrate with canvas libraries like Konva.js:

```javascript
import { useRef, useEffect } from 'react';

function CanvasImageEditor({ imageUrl, onRegionSelect }) {
  const containerRef = useRef(null);
  const stageRef = useRef(null);

  useEffect(() => {
    // Initialize Konva stage when component mounts
    const stage = new Konva.Stage({
      container: containerRef.current,
      width: 800,
      height: 600
    });
    
    stageRef.current = stage;

    // Cleanup on unmount
    return () => {
      stage.destroy();
    };
  }, []);

  useEffect(() => {
    // Update canvas when imageUrl changes
    if (imageUrl && stageRef.current) {
      const imageObj = new Image();
      imageObj.onload = () => {
        const layer = new Konva.Layer();
        const konvaImage = new Konva.Image({
          image: imageObj,
          width: imageObj.width,
          height: imageObj.height
        });
        
        layer.add(konvaImage);
        stageRef.current.add(layer);
      };
      imageObj.src = imageUrl;
    }
  }, [imageUrl]);

  return (
    <div className="canvas-container">
      <div ref={containerRef} />
    </div>
  );
}
```

## Key Takeaways for Zoom and Enhance Application

1. **Use useState for simple state**: Image selection, zoom level, crop coordinates
2. **Use useReducer for complex state**: Enhancement pipeline status, multi-step workflows
3. **Create custom hooks**: Reusable logic for image upload, zoom/pan, region selection
4. **Lift state up**: Share image data and crop regions between components
5. **Optimize performance**: Memoize expensive image operations
6. **Handle errors gracefully**: Use error boundaries and try-catch for async operations
7. **Integrate with canvas**: Use refs and effects to bridge React and canvas libraries

This React foundation will enable us to build a responsive, interactive image enhancement application with proper state management and performance optimization. 