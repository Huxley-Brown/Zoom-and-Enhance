import { fabric } from 'fabric';

// Extend the fabric Canvas type to include custom properties
interface ExtendedCanvas extends fabric.Canvas {
  isDragging?: boolean;
  lastPosX?: number;
  lastPosY?: number;
}

export interface CanvasConfig {
  enablePanning?: boolean;
  enableZoom?: boolean;
  maxZoom?: number;
  minZoom?: number;
  onZoomChange?: (zoom: number) => void;
  onSelectionChange?: (selection: SelectionArea | null) => void;
}

export interface SelectionArea {
  x: number;
  y: number;
  width: number;
  height: number;
  id: string;
}

export interface ZoomConfig {
  level: number;
  centerX: number;
  centerY: number;
}

export class FabricCanvasManager {
  private canvas: ExtendedCanvas | null = null;
  private container: HTMLElement | null = null;
  private config: CanvasConfig;
  private renderRequestId: number | null = null;
  private selectionMode: boolean = false;
  private isDrawing: boolean = false;
  private startPoint: { x: number; y: number } | null = null;
  private currentSelection: fabric.Rect | null = null;
  private faceHighlights: fabric.Rect[] = [];

  constructor() {
    this.config = {
      enablePanning: true,
      enableZoom: true,
      maxZoom: 5,
      minZoom: 0.1,
    };
    this.setupEventHandlers = this.setupEventHandlers.bind(this);
  }

  public initializeCanvas(canvasElement: HTMLCanvasElement, container?: HTMLElement, config?: CanvasConfig): void {
    this.container = container || null;
    this.config = { ...this.config, ...config };
    
    // Initialize fabric canvas with performance optimizations
    this.canvas = new fabric.Canvas(canvasElement, {
      backgroundColor: '#f8f9fa',
      selection: false, // Will be controlled by selection mode
      preserveObjectStacking: true,
      enableRetinaScaling: true,
      renderOnAddRemove: false, // Manual rendering for performance
      skipTargetFind: false,
      perPixelTargetFind: true,
      imageSmoothingEnabled: true,
    }) as ExtendedCanvas;

    this.setupEventHandlers();
    this.resizeCanvas();
    
    console.log('✅ Canvas initialized with size:', {
      width: this.canvas.getWidth(),
      height: this.canvas.getHeight()
    });

    // Listen for window resize
    window.addEventListener('resize', this.resizeCanvas.bind(this));
  }

  private setupEventHandlers(): void {
    if (!this.canvas) return;

    // Add global keyboard event listeners for debugging
    document.addEventListener('keydown', (e) => {
      if (e.altKey) {
        console.log('🎹 Alt key detected globally');
      }
    });

    // Pan functionality and selection handling
    this.canvas.on('mouse:down', (opt) => {
      const evt = opt.e;
      const target = opt.target;
      
      console.log('🖱️ Mouse down event:', { 
        altKey: evt.altKey, 
        shiftKey: evt.shiftKey, 
        ctrlKey: evt.ctrlKey,
        selectionMode: this.selectionMode,
        target: target?.type || 'none'
      });
      
      if (evt.altKey === true) {
        // Pan mode - always allow panning with Alt key
        console.log('🎯 Starting pan mode');
        this.canvas!.isDragging = true;
        this.canvas!.selection = false;
        this.canvas!.lastPosX = evt.clientX;
        this.canvas!.lastPosY = evt.clientY;
        
        // Set cursor to indicate panning
        this.canvas!.defaultCursor = 'grabbing';
        this.canvas!.hoverCursor = 'grabbing';
        
        // Prevent default behavior
        evt.preventDefault();
      } else if (this.selectionMode) {
        // Selection mode - prevent any object selection/movement
        evt.preventDefault();
        
        // If we clicked on an image, ignore it and start selection
        if (target && target.type === 'image') {
          target.selectable = false;
          target.evented = false;
        }
        
        // Force deselect any active object
        this.canvas!.discardActiveObject();
        this.canvas!.renderAll();
        
        // Start drawing selection rectangle
        this.isDrawing = true;
        const pointer = this.canvas!.getPointer(evt);
        this.startPoint = { x: pointer.x, y: pointer.y };
        
        // Clear previous selection
        if (this.currentSelection) {
          this.canvas!.remove(this.currentSelection);
          this.currentSelection = null;
        }
        
        // Create new selection rectangle
        this.currentSelection = new fabric.Rect({
          left: pointer.x,
          top: pointer.y,
          width: 0,
          height: 0,
          fill: 'transparent',
          stroke: '#007bff',
          strokeWidth: 2,
          strokeDashArray: [5, 5],
          selectable: false,
          evented: false,
          // Style for selection handles when active
          borderColor: '#007bff',
          cornerColor: '#007bff',
          cornerStyle: 'circle',
          cornerSize: 12,
          transparentCorners: false,
          // Minimum size constraints
          minScaleLimit: 0.1,
          // Add unique identifier for debugging
          data: { 
            type: 'user-selection',
            id: `selection-${Date.now()}`
          }
        });
        
        this.canvas!.add(this.currentSelection);
        
        // Debug current objects and ensure proper layering
        const objects = this.canvas!.getObjects();
        console.log('🔍 Canvas objects after adding selection:', objects.map(obj => ({
          type: obj.type,
          constructor: obj.constructor.name,
          visible: obj.visible,
          opacity: obj.opacity
        })));
        
        // Find and preserve image layer
        const imageObj = objects.find(obj => obj.type === 'image' || obj.constructor.name === 'Image');
        if (imageObj) {
          console.log('📷 Image found:', {
            type: imageObj.type,
            constructor: imageObj.constructor.name,
            visible: imageObj.visible,
            opacity: imageObj.opacity
          });
          
          // Keep image at bottom (layer 0)
          imageObj.moveTo(0);
          
          // Move selection to top (last position)
          this.currentSelection.moveTo(objects.length - 1);
          
          console.log('🔵 Layer ordering: Image at 0, Selection at', objects.length - 1);
        } else {
          console.warn('⚠️ No image object found during selection creation');
        }
        
        this.canvas!.selection = false;
      }
    });

    this.canvas.on('mouse:move', (opt) => {
      if (this.canvas!.isDragging) {
        // Pan mode - move the viewport
        const e = opt.e;
        if (typeof this.canvas!.lastPosX === 'number' && typeof this.canvas!.lastPosY === 'number') {
          const vpt = this.canvas!.viewportTransform!;
          const deltaX = e.clientX - this.canvas!.lastPosX;
          const deltaY = e.clientY - this.canvas!.lastPosY;
          
          vpt[4] += deltaX;
          vpt[5] += deltaY;
          
          // Apply the viewport transform immediately
          this.canvas!.setViewportTransform(vpt);
          this.canvas!.requestRenderAll();
          
          console.log('🔄 Panning:', { deltaX, deltaY, vpt: [vpt[4], vpt[5]] });
        }
        
        this.canvas!.lastPosX = e.clientX;
        this.canvas!.lastPosY = e.clientY;
      } else if (this.isDrawing && this.currentSelection && this.startPoint) {
        // Selection mode - update selection rectangle
        const pointer = this.canvas!.getPointer(opt.e);
        const width = Math.abs(pointer.x - this.startPoint.x);
        const height = Math.abs(pointer.y - this.startPoint.y);
        const left = Math.min(pointer.x, this.startPoint.x);
        const top = Math.min(pointer.y, this.startPoint.y);
        
        this.currentSelection.set({
          left: left,
          top: top,
          width: width,
          height: height,
        });
        
        this.canvas!.renderAll();
      }
    });

    this.canvas.on('mouse:up', () => {
      if (this.canvas!.isDragging) {
        // End pan mode
        console.log('🔚 Ending pan mode');
        this.canvas!.isDragging = false;
        this.canvas!.selection = !this.selectionMode;
        
        // Reset cursor
        this.canvas!.defaultCursor = 'default';
        this.canvas!.hoverCursor = 'move';
        
        // Clear pan state
        delete this.canvas!.lastPosX;
        delete this.canvas!.lastPosY;
      } else if (this.isDrawing) {
        // End selection drawing
        this.isDrawing = false;
        this.startPoint = null;
        
        if (this.currentSelection) {
          // Check if selection is big enough to be meaningful
          const minSize = 10;
          if (this.currentSelection.width! < minSize || this.currentSelection.height! < minSize) {
            // Remove too small selections
            this.canvas!.remove(this.currentSelection);
            this.currentSelection = null;
            this.notifySelectionChange();
            return;
          }
          
          // Make selection interactive with constraints
          this.currentSelection.set({
            selectable: true,
            evented: true,
            lockRotation: true, // Prevent rotation
            lockMovementX: false,
            lockMovementY: false,
          });
          
          // Set up selection constraints and events
          this.setupSelectionConstraints(this.currentSelection);
          
          // Ensure proper layering before making active
          const allObjects = this.canvas!.getObjects();
          const imageObj = allObjects.find(obj => obj.type === 'image' || obj.constructor.name === 'Image');
          if (imageObj) {
            imageObj.moveTo(0); // Keep image at bottom
            this.currentSelection.moveTo(allObjects.length - 1); // Move selection to top
            console.log('🎨 Final layer check: Image at 0, Selection at top');
          }
          
          // Make it the active object and show handles
          if (this.canvas) {
            this.canvas.setActiveObject(this.currentSelection);
          }
          
          // Force render to ensure visibility
          this.canvas!.renderAll();
          
          // Notify about selection change
          this.notifySelectionChange();
          
          console.log('✅ Selection created:', {
            x: this.currentSelection.left,
            y: this.currentSelection.top,
            width: this.currentSelection.width,
            height: this.currentSelection.height
          });
        }
        
        this.canvas!.selection = false;
      }
    });

    // Mouse wheel zoom functionality
    this.canvas.on('mouse:wheel', (opt) => {
      const delta = opt.e.deltaY;
      let zoom = this.canvas!.getZoom();
      zoom *= 0.999 ** delta;
      
      // Apply zoom constraints
      zoom = Math.min(Math.max(zoom, this.config.minZoom!), this.config.maxZoom!);
      
      this.canvas!.zoomToPoint({ x: opt.e.offsetX, y: opt.e.offsetY }, zoom);
      opt.e.preventDefault();
      opt.e.stopPropagation();
      
      // Notify zoom change
      if (this.config.onZoomChange) {
        this.config.onZoomChange(zoom);
      }
    });
  }

  private resizeCanvas(): void {
    if (!this.canvas) return;

    let containerWidth = 800;
    let containerHeight = 600;

    if (this.container) {
      const containerRect = this.container.getBoundingClientRect();
      containerWidth = containerRect.width || 800;
      containerHeight = containerRect.height || 600;
    }

    console.log('📏 Resizing canvas:', { width: containerWidth, height: containerHeight });

    this.canvas.setDimensions({
      width: containerWidth,
      height: containerHeight,
    });

    this.canvas.renderAll();
  }

  public loadImage(imageUrl: string): Promise<fabric.Image> {
    return new Promise((resolve, reject) => {
      if (!this.canvas) {
        console.error('❌ Canvas not initialized when trying to load image');
        reject(new Error('Canvas not initialized'));
        return;
      }

      console.log('🖼️ Loading image:', imageUrl);
      
      fabric.Image.fromURL(imageUrl, (img) => {
        if (!this.canvas) {
          reject(new Error('Canvas not initialized'));
          return;
        }

        // Make image completely non-interactive
        img.set({
          selectable: false,
          evented: false,
          moveCursor: 'default',
          hoverCursor: 'default',
          lockMovementX: true,
          lockMovementY: true,
          lockRotation: true,
          lockScalingX: true,
          lockScalingY: true,
          hasControls: false,
          hasBorders: false,
          excludeFromExport: false,
        });

        // Scale image to fit canvas
        const canvasWidth = this.canvas.getWidth();
        const canvasHeight = this.canvas.getHeight();
        const scale = Math.min(canvasWidth / img.width!, canvasHeight / img.height!) * 0.8;
        
        img.scale(scale);
        img.center();
        
        // Apply performance optimizations
        this.optimizeImageForCanvas(img);
        
        // Clear previous content and reset state
        this.canvas.clear();
        this.faceHighlights = [];
        this.currentSelection = null;
        
        this.canvas.add(img);
        
        // Ensure image stays as background layer
        img.moveTo(0);
        
        console.log('🎨 Image added to canvas at layer 0');
        
        // Image loaded successfully
        
        this.requestRender();
        
        console.log('✅ Image loaded and configured');
        resolve(img);
      }, { crossOrigin: 'anonymous' });
    });
  }

  public setZoom(zoomLevel: number, point?: { x: number; y: number }): void {
    if (!this.canvas) return;

    const zoom = Math.min(Math.max(zoomLevel, this.config.minZoom!), this.config.maxZoom!);
    
    if (point) {
      this.canvas.zoomToPoint(new fabric.Point(point.x, point.y), zoom);
    } else {
      this.canvas.setZoom(zoom);
    }
  }

  public getZoom(): number {
    return this.canvas?.getZoom() || 1;
  }

  // Legacy method - now handled by selection mode
  public addRectangleSelection(): fabric.Rect | null {
    console.warn('addRectangleSelection is deprecated. Use setSelectionMode(true) instead.');
    return null;
  }

  public getSelectedArea(): { x: number; y: number; width: number; height: number } | null {
    if (!this.canvas) return null;

    const activeObject = this.canvas.getActiveObject();
    if (!activeObject) return null;

    return {
      x: activeObject.left || 0,
      y: activeObject.top || 0,
      width: (activeObject.width || 0) * (activeObject.scaleX || 1),
      height: (activeObject.height || 0) * (activeObject.scaleY || 1),
    };
  }

  public exportSelection(): string | null {
    if (!this.canvas) return null;

    const selection = this.getSelectedArea();
    if (!selection) return null;

    return this.canvas.toDataURL({
      format: 'png',
      left: selection.x,
      top: selection.y,
      width: selection.width,
      height: selection.height,
    });
  }

  private requestRender(): void {
    if (this.renderRequestId) {
      cancelAnimationFrame(this.renderRequestId);
    }
    
    this.renderRequestId = requestAnimationFrame(() => {
      if (this.canvas) {
        this.canvas.requestRenderAll();
      }
      this.renderRequestId = null;
    });
  }

  private optimizeImageForCanvas(img: fabric.Image): void {
    // Enable caching for better performance
    img.set({
      cacheProperties: ['fill', 'stroke', 'strokeWidth', 'strokeDashArray', 'width', 'height', 'strokeLineCap', 'strokeLineJoin', 'strokeMiterLimit'],
      objectCaching: true,
    });

    // Set image smoothing for better quality at different zoom levels
    if (img.getElement() instanceof HTMLImageElement) {
      const element = img.getElement() as HTMLImageElement;
      element.style.imageRendering = 'auto';
    }
  }

  public saveSelectionState(): string | null {
    if (!this.currentSelection) return null;
    
    const selection = this.getSelectionRelativeToImage();
    return JSON.stringify(selection);
  }

  public loadSelectionState(stateJson: string): boolean {
    try {
      const selection = JSON.parse(stateJson) as SelectionArea;
      
      if (this.canvas) {
        // Clear existing selection
        this.clearSelection();
        
        // Get image bounds for positioning
        const objects = this.canvas.getObjects();
        const image = objects.find(obj => obj.type === 'image') as fabric.Image;
        
        if (image) {
          const imageBounds = image.getBoundingRect();
          
          // Create selection at saved position
          this.currentSelection = new fabric.Rect({
            left: imageBounds.left + selection.x,
            top: imageBounds.top + selection.y,
            width: selection.width,
            height: selection.height,
            fill: 'transparent',
            stroke: '#007bff',
            strokeWidth: 2,
            strokeDashArray: [5, 5],
            selectable: true,
            evented: true,
            lockRotation: true,
            borderColor: '#007bff',
            cornerColor: '#007bff',
            cornerStyle: 'circle',
            cornerSize: 12,
            transparentCorners: false,
            minScaleLimit: 0.1,
          });
          
          this.canvas.add(this.currentSelection);
          this.setupSelectionConstraints(this.currentSelection);
          this.canvas.setActiveObject(this.currentSelection);
          this.requestRender();
          this.notifySelectionChange();
          
          return true;
        }
      }
    } catch (error) {
      console.error('Failed to load selection state:', error);
    }
    
    return false;
  }

  public destroy(): void {
    if (this.renderRequestId) {
      cancelAnimationFrame(this.renderRequestId);
      this.renderRequestId = null;
    }
    
    if (this.canvas) {
      // Clear all objects to free memory
      this.canvas.clear();
      this.canvas.dispose();
      this.canvas = null;
    }
    
    // Reset selection state
    this.currentSelection = null;
    this.selectionMode = false;
    this.isDrawing = false;
    this.startPoint = null;
    this.faceHighlights = [];
    
    window.removeEventListener('resize', this.resizeCanvas.bind(this));
  }

  public getCanvas(): fabric.Canvas | null {
    return this.canvas;
  }

  public highlightFaceRegions(faces: Array<{ x: number; y: number; width: number; height: number; confidence?: number }>): void {
    if (!this.canvas) return;

    // Clear existing face highlights
    this.clearFaceHighlights();

    // Get image bounds for positioning
    const objects = this.canvas.getObjects();
    const image = objects.find(obj => obj.type === 'image') as fabric.Image;
    
    if (!image) return;

    const imageBounds = image.getBoundingRect();
    const canvas = this.canvas; // Store reference to avoid null checks in loop

    faces.forEach((face, index) => {
      const highlight = new fabric.Rect({
        left: imageBounds.left + face.x,
        top: imageBounds.top + face.y,
        width: face.width,
        height: face.height,
        fill: 'transparent',
        stroke: face.confidence && face.confidence > 0.7 ? '#00ff00' : '#ffaa00',
        strokeWidth: 2,
        strokeDashArray: [3, 3],
        selectable: false,
        evented: false,
        opacity: 0.8,
        data: { type: 'face-highlight', faceIndex: index },
      });

      if (canvas) {
        canvas.add(highlight);
        this.faceHighlights.push(highlight);
      }
    });

    this.requestRender();
  }

  public clearFaceHighlights(): void {
    if (!this.canvas) return;

    this.faceHighlights.forEach(highlight => {
      this.canvas!.remove(highlight);
    });
    this.faceHighlights = [];
    this.requestRender();
  }

  public selectFaceRegion(faceIndex: number, bbox: { x: number; y: number; width: number; height: number }): void {
    if (!this.canvas) return;

    console.log(`🎯 Selecting face region ${faceIndex}:`, bbox);

    // Clear existing selection
    this.clearSelection();

    // Get image bounds for positioning
    const objects = this.canvas.getObjects();
    const image = objects.find(obj => obj.type === 'image') as fabric.Image;
    
    if (!image) return;

    const imageBounds = image.getBoundingRect();

    // Create selection for face region
    this.currentSelection = new fabric.Rect({
      left: imageBounds.left + bbox.x,
      top: imageBounds.top + bbox.y,
      width: bbox.width,
      height: bbox.height,
      fill: 'transparent',
      stroke: '#007bff',
      strokeWidth: 2,
      strokeDashArray: [5, 5],
      selectable: true,
      evented: true,
      lockRotation: true,
      borderColor: '#007bff',
      cornerColor: '#007bff',
      cornerStyle: 'circle',
      cornerSize: 12,
      transparentCorners: false,
      minScaleLimit: 0.1,
    });

    this.canvas.add(this.currentSelection);
    this.setupSelectionConstraints(this.currentSelection);
    
    if (this.canvas) {
      this.canvas.setActiveObject(this.currentSelection);
    }
    
    this.requestRender();
    this.notifySelectionChange();
  }

  public setSelectionMode(enabled: boolean): void {
    this.selectionMode = enabled;
    if (this.canvas) {
      this.canvas.selection = !enabled;
      
      // Clear current selection when disabling selection mode
      if (!enabled && this.currentSelection) {
        this.canvas.remove(this.currentSelection);
        this.currentSelection = null;
        this.notifySelectionChange();
      }
    }
  }

  public isSelectionModeEnabled(): boolean {
    return this.selectionMode;
  }

  public clearSelection(): void {
    if (!this.canvas) return;
    
    console.log('🧹 Clearing selection');
    
    // Debug current state before clearing
    const objectsBeforeClear = this.canvas.getObjects();
    console.log('🔍 Objects BEFORE clear:', objectsBeforeClear.map(obj => ({ 
      type: obj.type, 
      constructor: obj.constructor.name,
      id: obj.data?.id || 'no-id'
    })));
    
    if (this.currentSelection) {
      console.log('🎯 Removing selection object:', {
        type: this.currentSelection.type,
        constructor: this.currentSelection.constructor.name,
        id: this.currentSelection.data?.id || 'no-id'
      });
      
      // Store image reference before removal (safety backup)
      const imageObject = objectsBeforeClear.find(obj => obj.type === 'image' || obj.constructor.name === 'Image');
      
      // Remove only the specific selection object
      this.canvas.remove(this.currentSelection);
      this.currentSelection = null;
      
      // Check what happened after removal
      const objectsAfterRemove = this.canvas.getObjects();
      console.log('🔍 Objects AFTER remove:', objectsAfterRemove.map(obj => ({ 
        type: obj.type, 
        constructor: obj.constructor.name,
        id: obj.data?.id || 'no-id'
      })));
      
      // Emergency fix: If image was accidentally removed, re-add it
      if (imageObject && objectsAfterRemove.length === 0) {
        console.log('🚨 Emergency: Image was accidentally removed! Re-adding...');
        this.canvas.add(imageObject);
        imageObject.moveTo(0);
        console.log('✅ Image restored to canvas');
      }
    }
    
    this.canvas.discardActiveObject();
    
    // Ensure image is still present and visible
    const objects = this.canvas.getObjects();
    console.log('🔍 Canvas objects after clear:', objects.map(obj => ({ 
      type: obj.type, 
      constructor: obj.constructor.name,
      visible: obj.visible,
      opacity: obj.opacity 
    })));
    
    // Look for image object (fabric.Image has type 'image' or constructor name 'Image')
    const image = objects.find(obj => obj.type === 'image' || obj.constructor.name === 'Image');
    if (image) {
      // Ensure image is visible and at bottom layer
      image.set({
        visible: true,
        opacity: 1,
        evented: false,
        selectable: false
      });
      image.moveTo(0); // Keep image at bottom layer
      console.log('📷 Image layer maintained and visibility restored');
    } else {
      console.warn('⚠️ Image missing after clear selection - no image object found');
      console.log('Available objects:', objects.map(obj => `${obj.type}(${obj.constructor.name})`));
    }
    
    this.canvas.renderAll();
    this.notifySelectionChange();
    
    console.log('✅ Selection cleared, image preserved');
  }

  public getCurrentSelection(): SelectionArea | null {
    if (!this.currentSelection) return null;

    const bounds = this.currentSelection.getBoundingRect();
    return {
      x: bounds.left,
      y: bounds.top,
      width: bounds.width,
      height: bounds.height,
      id: 'current-selection',
    };
  }

  public getSelectionRelativeToImage(): SelectionArea | null {
    if (!this.canvas || !this.currentSelection) return null;

    // Get image object
    const objects = this.canvas.getObjects();
    const image = objects.find(obj => obj.type === 'image') as fabric.Image;
    if (!image) return null;

    // Invert viewport transform to remove zoom/pan effects
    const vpt = this.canvas.viewportTransform || fabric.iMatrix;
    const invertedVpt = fabric.util.invertTransform(vpt);

    // Selection bounds (screen space) → canvas logical space (no viewport)
    const sel = this.currentSelection.getBoundingRect();
    const selTL = fabric.util.transformPoint(new fabric.Point(sel.left, sel.top), invertedVpt);
    const selBR = fabric.util.transformPoint(new fabric.Point(sel.left + sel.width, sel.top + sel.height), invertedVpt);

    // Image bounds (screen space) → canvas logical space
    const img = image.getBoundingRect();
    const imgTL = fabric.util.transformPoint(new fabric.Point(img.left, img.top), invertedVpt);

    // Compute pixels-per-canvas ratio from scaled image size
    const scaledWidth = image.getScaledWidth();
    const scaledHeight = image.getScaledHeight();
    const pixelsPerCanvasX = (image.width || 1) / scaledWidth;
    const pixelsPerCanvasY = (image.height || 1) / scaledHeight;

    const leftPx = (selTL.x - imgTL.x) * pixelsPerCanvasX;
    const topPx = (selTL.y - imgTL.y) * pixelsPerCanvasY;
    const widthPx = (selBR.x - selTL.x) * pixelsPerCanvasX;
    const heightPx = (selBR.y - selTL.y) * pixelsPerCanvasY;

    return {
      x: Math.max(0, leftPx),
      y: Math.max(0, topPx),
      width: Math.max(0, widthPx),
      height: Math.max(0, heightPx),
      id: 'current-selection',
    };
  }

  private setupSelectionConstraints(selection: fabric.Rect): void {
    if (!this.canvas) return;

    // Get image bounds for constraining selection
    const objects = this.canvas.getObjects();
    const image = objects.find(obj => obj.type === 'image') as fabric.Image;
    
    if (image) {
      const imageBounds = image.getBoundingRect();
      
      // Constrain selection to image boundaries
      selection.on('moving', () => {
        const selectionBounds = selection.getBoundingRect();
        
        // Constrain to image bounds
        if (selectionBounds.left < imageBounds.left) {
          selection.set('left', imageBounds.left);
        }
        if (selectionBounds.top < imageBounds.top) {
          selection.set('top', imageBounds.top);
        }
        if (selectionBounds.left + selectionBounds.width > imageBounds.left + imageBounds.width) {
          selection.set('left', imageBounds.left + imageBounds.width - selectionBounds.width);
        }
        if (selectionBounds.top + selectionBounds.height > imageBounds.top + imageBounds.height) {
          selection.set('top', imageBounds.top + imageBounds.height - selectionBounds.height);
        }
      });
      
      // Constrain scaling to image boundaries
      selection.on('scaling', () => {
        const selectionBounds = selection.getBoundingRect();
        
        // Prevent scaling beyond image bounds
        if (selectionBounds.left < imageBounds.left || 
            selectionBounds.top < imageBounds.top ||
            selectionBounds.left + selectionBounds.width > imageBounds.left + imageBounds.width ||
            selectionBounds.top + selectionBounds.height > imageBounds.top + imageBounds.height) {
          
          // Reset to previous scale if out of bounds
          selection.set({
            scaleX: Math.min(selection.scaleX || 1, 0.98),
            scaleY: Math.min(selection.scaleY || 1, 0.98),
          });
        }
        
        // Minimum size constraint
        const minSize = 10;
        if (selectionBounds.width < minSize || selectionBounds.height < minSize) {
          selection.set({
            scaleX: Math.max(selection.scaleX || 1, minSize / (selection.width || 1)),
            scaleY: Math.max(selection.scaleY || 1, minSize / (selection.height || 1)),
          });
        }
      });
      
      // Update selection info on changes
      selection.on('modified', () => {
        this.notifySelectionChange();
      });
    }
  }

  private notifySelectionChange(): void {
    if (this.config.onSelectionChange) {
      // Provide selection relative to original image pixels for backend cropping
      const selection = this.getSelectionRelativeToImage();
      this.config.onSelectionChange(selection);
    }
  }

  // Zoom the canvas to fit the current selection, centering it with padding
  public zoomToCurrentSelection(paddingRatio: number = 0.1): void {
    if (!this.canvas || !this.currentSelection) return;

    const canvasWidth = this.canvas.getWidth();
    const canvasHeight = this.canvas.getHeight();

    const bounds = this.currentSelection.getBoundingRect();
    const paddedWidth = bounds.width * (1 + paddingRatio);
    const paddedHeight = bounds.height * (1 + paddingRatio);

    const zoomX = canvasWidth / paddedWidth;
    const zoomY = canvasHeight / paddedHeight;
    const targetZoom = Math.min(zoomX, zoomY);

    // Clamp zoom to allowed range
    const zoom = Math.min(Math.max(targetZoom, this.config.minZoom!), this.config.maxZoom!);

    const centerX = bounds.left + bounds.width / 2;
    const centerY = bounds.top + bounds.height / 2;

    this.canvas.zoomToPoint(new fabric.Point(centerX, centerY), zoom);

    // Recenter so selection center is canvas center
    const vpt = this.canvas.viewportTransform!;
    vpt[4] = canvasWidth / 2 - centerX * zoom;
    vpt[5] = canvasHeight / 2 - centerY * zoom;
    this.canvas.setViewportTransform(vpt);
    this.requestRender();
  }
} 