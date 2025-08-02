# Canvas Libraries: Fabric.js for Image Manipulation

> **Comprehensive guide to Fabric.js for the "Zoom and Enhance" application**
> 
> **Focus**: Interactive image manipulation, zoom, pan, selection, and region extraction

## 📚 Overview

Fabric.js is a powerful HTML5 Canvas library that provides an interactive platform for creating image editing applications. For our "zoom and enhance" application, it's the primary tool for implementing:

- **Interactive Image Viewing**: Zoom and pan functionality
- **Region Selection**: Precise area selection for enhancement  
- **Canvas Manipulation**: Transform and control image display
- **Event Handling**: Mouse and keyboard interactions

## 🚀 Getting Started

### Installation
```bash
npm install fabric
```

### Basic Setup
```javascript
import { fabric } from 'fabric';

// Initialize canvas
const canvas = new fabric.Canvas('canvas-id');

// Load image onto canvas
fabric.Image.fromURL('path/to/image.jpg', (img) => {
  img.scale(0.5);
  canvas.add(img);
  canvas.centerObject(img);
  canvas.renderAll();
});
```

## 🔍 Zoom and Pan Implementation

### Mouse Wheel Zoom (Basic)
```javascript
canvas.on('mouse:wheel', function(opt) {
  const delta = opt.e.deltaY;
  let zoom = canvas.getZoom();
  zoom *= 0.999 ** delta;
  
  // Set zoom limits
  if (zoom > 20) zoom = 20;
  if (zoom < 0.01) zoom = 0.01;
  
  canvas.setZoom(zoom);
  opt.e.preventDefault();
  opt.e.stopPropagation();
});
```

### Zoom to Point (Centered Zoom)
```javascript
canvas.on('mouse:wheel', function(opt) {
  const delta = opt.e.deltaY;
  let zoom = canvas.getZoom();
  zoom *= 0.999 ** delta;
  
  if (zoom > 20) zoom = 20;
  if (zoom < 0.01) zoom = 0.01;
  
  // Zoom toward cursor position
  canvas.zoomToPoint({ x: opt.e.offsetX, y: opt.e.offsetY }, zoom);
  opt.e.preventDefault();
  opt.e.stopPropagation();
});
```

### Alt+Drag Panning
```javascript
canvas.on('mouse:down', function(opt) {
  const evt = opt.e;
  if (evt.altKey === true) {
    this.isDragging = true;
    this.selection = false;
    this.lastPosX = evt.clientX;
    this.lastPosY = evt.clientY;
  }
});

canvas.on('mouse:move', function(opt) {
  if (this.isDragging) {
    const e = opt.e;
    const vpt = this.viewportTransform;
    vpt[4] += e.clientX - this.lastPosX;
    vpt[5] += e.clientY - this.lastPosY;
    this.requestRenderAll();
    this.lastPosX = e.clientX;
    this.lastPosY = e.clientY;
  }
});

canvas.on('mouse:up', function(opt) {
  this.setViewportTransform(this.viewportTransform);
  this.isDragging = false;
  this.selection = true;
});
```

### Constrained Panning with Boundaries
```javascript
function constrainPanning(canvas, imageWidth, imageHeight) {
  canvas.on('mouse:move', function(opt) {
    if (this.isDragging) {
      const e = opt.e;
      const zoom = canvas.getZoom();
      const vpt = this.viewportTransform;
      
      // Calculate new position
      vpt[4] += e.clientX - this.lastPosX;
      vpt[5] += e.clientY - this.lastPosY;
      
      // Apply constraints
      if (vpt[4] >= 0) {
        vpt[4] = 0;
      } else if (vpt[4] < canvas.getWidth() - imageWidth * zoom) {
        vpt[4] = canvas.getWidth() - imageWidth * zoom;
      }
      
      if (vpt[5] >= 0) {
        vpt[5] = 0;
      } else if (vpt[5] < canvas.getHeight() - imageHeight * zoom) {
        vpt[5] = canvas.getHeight() - imageHeight * zoom;
      }
      
      this.lastPosX = e.clientX;
      this.lastPosY = e.clientY;
      this.requestRenderAll();
    }
  });
}
```

## ✂️ Region Selection

### Basic Rectangle Selection
```javascript
// Add selection rectangle
const rect = new fabric.Rect({
  left: 100,
  top: 100,
  width: 200,
  height: 150,
  fill: 'transparent',
  stroke: 'red',
  strokeWidth: 2,
  strokeDashArray: [5, 5],
  selectable: true,
  moveable: true
});

canvas.add(rect);
```

### Custom Selection Tool
```javascript
class SelectionTool {
  constructor(canvas) {
    this.canvas = canvas;
    this.isDrawing = false;
    this.startPoint = null;
    this.selectionRect = null;
  }
  
  enable() {
    this.canvas.selection = false;
    this.canvas.on('mouse:down', this.onMouseDown.bind(this));
    this.canvas.on('mouse:move', this.onMouseMove.bind(this));
    this.canvas.on('mouse:up', this.onMouseUp.bind(this));
  }
  
  onMouseDown(opt) {
    if (opt.e.ctrlKey) {
      this.isDrawing = true;
      this.startPoint = this.canvas.getPointer(opt.e);
      
      this.selectionRect = new fabric.Rect({
        left: this.startPoint.x,
        top: this.startPoint.y,
        width: 0,
        height: 0,
        fill: 'rgba(0,0,255,0.1)',
        stroke: 'blue',
        strokeWidth: 1,
        selectable: false,
        evented: false
      });
      
      this.canvas.add(this.selectionRect);
    }
  }
  
  onMouseMove(opt) {
    if (this.isDrawing) {
      const pointer = this.canvas.getPointer(opt.e);
      const width = pointer.x - this.startPoint.x;
      const height = pointer.y - this.startPoint.y;
      
      this.selectionRect.set({
        width: Math.abs(width),
        height: Math.abs(height),
        left: width < 0 ? pointer.x : this.startPoint.x,
        top: height < 0 ? pointer.y : this.startPoint.y
      });
      
      this.canvas.renderAll();
    }
  }
  
  onMouseUp(opt) {
    if (this.isDrawing) {
      this.isDrawing = false;
      const bounds = this.selectionRect.getBoundingRect();
      
      // Extract selection data
      const selectionData = {
        x: bounds.left,
        y: bounds.top,
        width: bounds.width,
        height: bounds.height
      };
      
      // Emit selection event
      this.canvas.fire('region:selected', { selection: selectionData });
    }
  }
  
  getSelectionCoordinates() {
    if (this.selectionRect) {
      return this.selectionRect.getBoundingRect();
    }
    return null;
  }
}
```

## 🖼️ Image Loading and Management

### Load Image from URL
```javascript
function loadImageToCanvas(canvas, imageUrl) {
  return new Promise((resolve, reject) => {
    fabric.Image.fromURL(imageUrl, (img) => {
      if (!img) {
        reject(new Error('Failed to load image'));
        return;
      }
      
      // Scale image to fit canvas
      const canvasWidth = canvas.getWidth();
      const canvasHeight = canvas.getHeight();
      const imageAspect = img.width / img.height;
      const canvasAspect = canvasWidth / canvasHeight;
      
      let scale;
      if (imageAspect > canvasAspect) {
        scale = canvasWidth / img.width;
      } else {
        scale = canvasHeight / img.height;
      }
      
      img.scale(scale);
      canvas.clear();
      canvas.add(img);
      canvas.centerObject(img);
      canvas.renderAll();
      
      resolve(img);
    }, { crossOrigin: 'anonymous' });
  });
}
```

### Load Image from File Upload
```javascript
function loadImageFromFile(canvas, file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    
    reader.onload = function(e) {
      fabric.Image.fromURL(e.target.result, (img) => {
        if (!img) {
          reject(new Error('Failed to load image from file'));
          return;
        }
        
        canvas.clear();
        canvas.add(img);
        canvas.centerObject(img);
        canvas.renderAll();
        
        resolve(img);
      });
    };
    
    reader.onerror = () => reject(new Error('Failed to read file'));
    reader.readAsDataURL(file);
  });
}
```

## 🎛️ Canvas Controls and Utilities

### Viewport Management
```javascript
class ViewportController {
  constructor(canvas) {
    this.canvas = canvas;
  }
  
  fitToScreen() {
    const objects = this.canvas.getObjects();
    if (objects.length === 0) return;
    
    const group = new fabric.Group(objects);
    const groupBounds = group.getBoundingRect();
    
    const canvasWidth = this.canvas.getWidth();
    const canvasHeight = this.canvas.getHeight();
    
    const scaleX = canvasWidth / groupBounds.width;
    const scaleY = canvasHeight / groupBounds.height;
    const scale = Math.min(scaleX, scaleY) * 0.9; // 90% to add padding
    
    this.canvas.setZoom(scale);
    this.canvas.viewportTransform[4] = (canvasWidth - groupBounds.width * scale) / 2;
    this.canvas.viewportTransform[5] = (canvasHeight - groupBounds.height * scale) / 2;
    this.canvas.renderAll();
  }
  
  resetZoom() {
    this.canvas.setZoom(1);
    this.canvas.viewportTransform[4] = 0;
    this.canvas.viewportTransform[5] = 0;
    this.canvas.renderAll();
  }
  
  zoomToSelection(bounds) {
    const canvasWidth = this.canvas.getWidth();
    const canvasHeight = this.canvas.getHeight();
    
    const scaleX = canvasWidth / bounds.width;
    const scaleY = canvasHeight / bounds.height;
    const scale = Math.min(scaleX, scaleY) * 0.8;
    
    const centerX = bounds.left + bounds.width / 2;
    const centerY = bounds.top + bounds.height / 2;
    
    this.canvas.zoomToPoint({ x: centerX, y: centerY }, scale);
  }
}
```

### Region Extraction for Enhancement
```javascript
function extractRegionForEnhancement(canvas, selectionBounds) {
  // Create a temporary canvas for extraction
  const extractCanvas = document.createElement('canvas');
  extractCanvas.width = selectionBounds.width;
  extractCanvas.height = selectionBounds.height;
  const extractCtx = extractCanvas.getContext('2d');
  
  // Get the main canvas element
  const mainCanvasElement = canvas.getElement();
  
  // Extract the selected region
  extractCtx.drawImage(
    mainCanvasElement,
    selectionBounds.left,
    selectionBounds.top,
    selectionBounds.width,
    selectionBounds.height,
    0,
    0,
    selectionBounds.width,
    selectionBounds.height
  );
  
  // Convert to blob for upload
  return new Promise(resolve => {
    extractCanvas.toBlob(resolve, 'image/jpeg', 0.9);
  });
}
```

## 🎨 Styling and Appearance

### Selection Styling
```javascript
fabric.Object.prototype.set({
  borderColor: '#3498db',
  borderScaleFactor: 2,
  cornerColor: '#e74c3c',
  cornerSize: 8,
  transparentCorners: false,
  cornerStrokeColor: '#2c3e50'
});
```

### Custom Selection Rectangle Style
```javascript
const customSelectionStyle = {
  fill: 'rgba(52, 152, 219, 0.1)',
  stroke: '#3498db',
  strokeWidth: 2,
  strokeDashArray: [5, 5],
  rx: 5, // rounded corners
  ry: 5
};
```

## 🔧 Advanced Features

### Keyboard Shortcuts
```javascript
function setupKeyboardControls(canvas) {
  document.addEventListener('keydown', (e) => {
    switch(e.code) {
      case 'Delete':
        deleteSelectedObjects(canvas);
        break;
      case 'KeyZ':
        if (e.ctrlKey) {
          e.preventDefault();
          // Implement undo
        }
        break;
      case 'Escape':
        canvas.discardActiveObject();
        canvas.renderAll();
        break;
      case 'KeyF':
        if (e.ctrlKey) {
          e.preventDefault();
          fitToScreen(canvas);
        }
        break;
    }
  });
}
```

### Touch Support for Mobile
```javascript
function enableTouchSupport(canvas) {
  let lastTouchDistance = 0;
  let lastTouchCenter = null;
  
  canvas.on('touch:gesture', function(e) {
    if (e.e.touches && e.e.touches.length === 2) {
      const touch1 = e.e.touches[0];
      const touch2 = e.e.touches[1];
      
      const distance = Math.sqrt(
        Math.pow(touch2.clientX - touch1.clientX, 2) +
        Math.pow(touch2.clientY - touch1.clientY, 2)
      );
      
      if (lastTouchDistance > 0) {
        const zoom = canvas.getZoom();
        const delta = distance / lastTouchDistance;
        const newZoom = zoom * delta;
        
        const center = {
          x: (touch1.clientX + touch2.clientX) / 2,
          y: (touch1.clientY + touch2.clientY) / 2
        };
        
        canvas.zoomToPoint(center, newZoom);
      }
      
      lastTouchDistance = distance;
    }
  });
}
```

## 🐛 Performance Optimization

### Efficient Rendering
```javascript
// Batch updates to avoid multiple renders
canvas.off('after:render'); // Remove default re-render
canvas.requestRenderAll = requestIdleCallback ? 
  () => requestIdleCallback(() => canvas.renderAll()) :
  () => requestAnimationFrame(() => canvas.renderAll());

// Optimize for large images
canvas.enableRetinaScaling = false; // Disable on lower-end devices
```

### Memory Management
```javascript
function disposeCanvas(canvas) {
  canvas.clear();
  canvas.dispose();
  
  // Clean up any stored references
  canvas.off(); // Remove all event listeners
}
```

## 🧪 Testing Patterns

### Selection Testing
```javascript
function testRegionSelection(canvas, expectedBounds) {
  const selectionTool = new SelectionTool(canvas);
  
  // Simulate selection
  const mockEvent = {
    e: { ctrlKey: true, clientX: expectedBounds.x, clientY: expectedBounds.y }
  };
  
  selectionTool.onMouseDown(mockEvent);
  selectionTool.onMouseMove({
    e: { clientX: expectedBounds.x + expectedBounds.width, 
         clientY: expectedBounds.y + expectedBounds.height }
  });
  selectionTool.onMouseUp(mockEvent);
  
  const actualBounds = selectionTool.getSelectionCoordinates();
  return JSON.stringify(actualBounds) === JSON.stringify(expectedBounds);
}
```

## 🔗 Integration with React

### React Hook for Fabric.js
```javascript
import { useEffect, useRef, useState } from 'react';
import { fabric } from 'fabric';

export function useFabricCanvas(canvasId) {
  const canvasRef = useRef(null);
  const [canvas, setCanvas] = useState(null);
  
  useEffect(() => {
    const fabricCanvas = new fabric.Canvas(canvasId, {
      width: 800,
      height: 600,
      backgroundColor: '#f0f0f0'
    });
    
    canvasRef.current = fabricCanvas;
    setCanvas(fabricCanvas);
    
    return () => {
      fabricCanvas.dispose();
    };
  }, [canvasId]);
  
  return canvas;
}
```

### React Component Example
```jsx
import React, { useEffect, useState } from 'react';

function ImageEditor() {
  const canvas = useFabricCanvas('image-canvas');
  const [selectedRegion, setSelectedRegion] = useState(null);
  
  useEffect(() => {
    if (canvas) {
      canvas.on('region:selected', (e) => {
        setSelectedRegion(e.selection);
      });
    }
  }, [canvas]);
  
  const handleEnhanceRegion = async () => {
    if (selectedRegion && canvas) {
      const imageBlob = await extractRegionForEnhancement(canvas, selectedRegion);
      // Send to enhancement API
    }
  };
  
  return (
    <div>
      <canvas id="image-canvas" />
      {selectedRegion && (
        <button onClick={handleEnhanceRegion}>
          Enhance Selected Region
        </button>
      )}
    </div>
  );
}
```

## 📚 Additional Resources

- **Official Documentation**: [fabricjs.com](http://fabricjs.com/)
- **API Reference**: Comprehensive method documentation
- **GitHub Examples**: Community examples and demos
- **Performance Tips**: Best practices for large images
- **Mobile Optimization**: Touch gesture handling

## 🎯 Project-Specific Implementation

For the "Zoom and Enhance" application:

1. **Image Loading**: Use `loadImageToCanvas()` for initial image display
2. **Zoom/Pan**: Implement mouse wheel zoom with Alt+drag panning
3. **Selection**: Use `SelectionTool` class for precise region selection
4. **Extraction**: Use `extractRegionForEnhancement()` for AI processing
5. **Results Display**: Load enhanced images back as new layers

This comprehensive setup provides all the canvas manipulation capabilities needed for the image enhancement workflow. 