import { fabric } from 'fabric';

export interface CanvasConfig {
  width: number;
  height: number;
  backgroundColor?: string;
  selection?: boolean;
  preserveObjectStacking?: boolean;
}

export interface ZoomConfig {
  minZoom: number;
  maxZoom: number;
  zoomStep: number;
}

export class FabricCanvasManager {
  private canvas: fabric.Canvas | null = null;
  private zoomConfig: ZoomConfig = {
    minZoom: 0.1,
    maxZoom: 8,
    zoomStep: 0.1,
  };

  constructor(canvasElement: HTMLCanvasElement, config: CanvasConfig) {
    this.initializeCanvas(canvasElement, config);
  }

  private initializeCanvas(canvasElement: HTMLCanvasElement, config: CanvasConfig): void {
    this.canvas = new fabric.Canvas(canvasElement, {
      width: config.width,
      height: config.height,
      backgroundColor: config.backgroundColor || '#f8fafc',
      selection: config.selection !== false,
      preserveObjectStacking: config.preserveObjectStacking !== false,
    });

    this.setupEventListeners();
  }

  private setupEventListeners(): void {
    if (!this.canvas) return;

    // Mouse wheel zoom
    this.canvas.on('mouse:wheel', (opt) => {
      const delta = opt.e.deltaY;
      let zoom = this.canvas!.getZoom();
      zoom *= 0.999 ** delta;

      if (zoom > this.zoomConfig.maxZoom) zoom = this.zoomConfig.maxZoom;
      if (zoom < this.zoomConfig.minZoom) zoom = this.zoomConfig.minZoom;

      // Zoom to point
      this.canvas!.zoomToPoint({ x: opt.e.offsetX, y: opt.e.offsetY }, zoom);
      opt.e.preventDefault();
      opt.e.stopPropagation();
    });

    // Pan functionality
    this.canvas.on('mouse:down', (opt) => {
      const evt = opt.e;
      if (evt.altKey === true) {
        this.canvas!.isDragging = true;
        this.canvas!.selection = false;
        this.canvas!.lastPosX = evt.clientX;
        this.canvas!.lastPosY = evt.clientY;
      }
    });

    this.canvas.on('mouse:move', (opt) => {
      if (this.canvas!.isDragging) {
        const e = opt.e;
        const vpt = this.canvas!.viewportTransform!;
        vpt[4] += e.clientX - this.canvas!.lastPosX;
        vpt[5] += e.clientY - this.canvas!.lastPosY;
        this.canvas!.requestRenderAll();
        this.canvas!.lastPosX = e.clientX;
        this.canvas!.lastPosY = e.clientY;
      }
    });

    this.canvas.on('mouse:up', () => {
      this.canvas!.setViewportTransform(this.canvas!.viewportTransform!);
      this.canvas!.isDragging = false;
      this.canvas!.selection = true;
    });
  }

  // Load image onto canvas
  public loadImage(imageUrl: string): Promise<fabric.Image> {
    return new Promise((resolve, reject) => {
      if (!this.canvas) {
        reject(new Error('Canvas not initialized'));
        return;
      }

      fabric.Image.fromURL(imageUrl, (img) => {
        if (!img) {
          reject(new Error('Failed to load image'));
          return;
        }

        // Scale image to fit canvas
        const canvasWidth = this.canvas!.getWidth();
        const canvasHeight = this.canvas!.getHeight();
        const scale = Math.min(
          canvasWidth / img.width!,
          canvasHeight / img.height!
        );

        img.scale(scale);
        img.center();
        
        this.canvas!.clear();
        this.canvas!.add(img);
        this.canvas!.renderAll();
        
        resolve(img);
      }, {
        crossOrigin: 'anonymous'
      });
    });
  }

  // Zoom controls
  public zoomIn(): void {
    if (!this.canvas) return;
    const zoom = this.canvas.getZoom();
    const newZoom = Math.min(zoom + this.zoomConfig.zoomStep, this.zoomConfig.maxZoom);
    this.canvas.setZoom(newZoom);
  }

  public zoomOut(): void {
    if (!this.canvas) return;
    const zoom = this.canvas.getZoom();
    const newZoom = Math.max(zoom - this.zoomConfig.zoomStep, this.zoomConfig.minZoom);
    this.canvas.setZoom(newZoom);
  }

  public zoomToFit(): void {
    if (!this.canvas) return;
    const objects = this.canvas.getObjects();
    if (objects.length === 0) return;

    const group = new fabric.Group(objects);
    const groupWidth = group.width!;
    const groupHeight = group.height!;
    const canvasWidth = this.canvas.getWidth();
    const canvasHeight = this.canvas.getHeight();

    const scale = Math.min(
      (canvasWidth - 40) / groupWidth,
      (canvasHeight - 40) / groupHeight
    );

    this.canvas.setZoom(scale);
    this.canvas.viewportCenterObject(group);
  }

  public resetZoom(): void {
    if (!this.canvas) return;
    this.canvas.setZoom(1);
    this.canvas.setViewportTransform([1, 0, 0, 1, 0, 0]);
  }

  // Selection rectangle for cropping
  public enableRectangleSelection(): fabric.Rect {
    if (!this.canvas) throw new Error('Canvas not initialized');

    const rect = new fabric.Rect({
      left: 100,
      top: 100,
      width: 200,
      height: 200,
      fill: 'transparent',
      stroke: '#3b82f6',
      strokeWidth: 2,
      strokeDashArray: [5, 5],
      selectable: true,
      hasControls: true,
      hasBorders: true,
    });

    this.canvas.add(rect);
    this.canvas.setActiveObject(rect);
    this.canvas.renderAll();

    return rect;
  }

  public getSelectionCoordinates(rect: fabric.Rect): {
    x: number;
    y: number;
    width: number;
    height: number;
  } {
    const scaleX = rect.scaleX || 1;
    const scaleY = rect.scaleY || 1;
    
    return {
      x: rect.left || 0,
      y: rect.top || 0,
      width: (rect.width || 0) * scaleX,
      height: (rect.height || 0) * scaleY,
    };
  }

  // Canvas utilities
  public clear(): void {
    if (!this.canvas) return;
    this.canvas.clear();
  }

  public getCanvas(): fabric.Canvas | null {
    return this.canvas;
  }

  public resize(width: number, height: number): void {
    if (!this.canvas) return;
    this.canvas.setDimensions({ width, height });
  }

  public dispose(): void {
    if (this.canvas) {
      this.canvas.dispose();
      this.canvas = null;
    }
  }

  // Export functionality
  public exportAsDataURL(format: string = 'image/png', quality: number = 1): string {
    if (!this.canvas) throw new Error('Canvas not initialized');
    return this.canvas.toDataURL({
      format,
      quality,
      multiplier: 1,
    });
  }

  public exportSelection(rect: fabric.Rect, originalImage: fabric.Image): string {
    if (!this.canvas) throw new Error('Canvas not initialized');

    const coords = this.getSelectionCoordinates(rect);
    const zoom = this.canvas.getZoom();
    
    // Calculate actual coordinates on the original image
    const actualCoords = {
      x: coords.x / zoom,
      y: coords.y / zoom,
      width: coords.width / zoom,
      height: coords.height / zoom,
    };

    // Create temporary canvas for cropping
    const tempCanvas = document.createElement('canvas');
    const tempCtx = tempCanvas.getContext('2d');
    
    if (!tempCtx) throw new Error('Could not get canvas context');

    tempCanvas.width = actualCoords.width;
    tempCanvas.height = actualCoords.height;

    // Draw cropped portion
    const img = originalImage.getElement() as HTMLImageElement;
    tempCtx.drawImage(
      img,
      actualCoords.x, actualCoords.y, actualCoords.width, actualCoords.height,
      0, 0, actualCoords.width, actualCoords.height
    );

    return tempCanvas.toDataURL('image/png');
  }
}

export default FabricCanvasManager; 