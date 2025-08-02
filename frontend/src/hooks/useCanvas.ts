import { useRef, useEffect, useState, useCallback } from 'react';
import { FabricCanvasManager, CanvasConfig } from '../utils/fabricCanvas';
import { fabric } from 'fabric';

interface UseCanvasOptions extends CanvasConfig {
  onImageLoad?: (image: fabric.Image) => void;
  onSelectionChange?: (selection: fabric.Rect | null) => void;
}

export const useCanvas = (options: UseCanvasOptions) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [canvasManager, setCanvasManager] = useState<FabricCanvasManager | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [currentImage, setCurrentImage] = useState<fabric.Image | null>(null);
  const [currentSelection, setCurrentSelection] = useState<fabric.Rect | null>(null);
  const [zoom, setZoom] = useState(1);

  // Initialize canvas
  useEffect(() => {
    if (!canvasRef.current) return;

    const manager = new FabricCanvasManager(canvasRef.current, options);
    setCanvasManager(manager);

    // Setup zoom change listener
    const canvas = manager.getCanvas();
    if (canvas) {
      canvas.on('after:render', () => {
        setZoom(canvas.getZoom());
      });
    }

    return () => {
      manager.dispose();
    };
  }, [options]);

  // Load image
  const loadImage = useCallback(async (imageUrl: string) => {
    if (!canvasManager) return;

    setIsLoading(true);
    try {
      const image = await canvasManager.loadImage(imageUrl);
      setCurrentImage(image);
      options.onImageLoad?.(image);
    } catch (error) {
      console.error('Failed to load image:', error);
    } finally {
      setIsLoading(false);
    }
  }, [canvasManager, options]);

  // Load image from file
  const loadImageFromFile = useCallback((file: File) => {
    const reader = new FileReader();
    reader.onload = (e) => {
      if (e.target?.result) {
        loadImage(e.target.result as string);
      }
    };
    reader.readAsDataURL(file);
  }, [loadImage]);

  // Zoom controls
  const zoomIn = useCallback(() => {
    canvasManager?.zoomIn();
  }, [canvasManager]);

  const zoomOut = useCallback(() => {
    canvasManager?.zoomOut();
  }, [canvasManager]);

  const zoomToFit = useCallback(() => {
    canvasManager?.zoomToFit();
  }, [canvasManager]);

  const resetZoom = useCallback(() => {
    canvasManager?.resetZoom();
  }, [canvasManager]);

  // Selection controls
  const enableSelection = useCallback(() => {
    if (!canvasManager) return;
    
    const rect = canvasManager.enableRectangleSelection();
    setCurrentSelection(rect);
    options.onSelectionChange?.(rect);
  }, [canvasManager, options]);

  const clearSelection = useCallback(() => {
    if (!canvasManager || !currentSelection) return;
    
    const canvas = canvasManager.getCanvas();
    canvas?.remove(currentSelection);
    setCurrentSelection(null);
    options.onSelectionChange?.(null);
  }, [canvasManager, currentSelection, options]);

  const getSelectionCoordinates = useCallback(() => {
    if (!canvasManager || !currentSelection) return null;
    return canvasManager.getSelectionCoordinates(currentSelection);
  }, [canvasManager, currentSelection]);

  const exportSelection = useCallback(() => {
    if (!canvasManager || !currentSelection || !currentImage) return null;
    return canvasManager.exportSelection(currentSelection, currentImage);
  }, [canvasManager, currentSelection, currentImage]);

  // Canvas utilities
  const clear = useCallback(() => {
    canvasManager?.clear();
    setCurrentImage(null);
    setCurrentSelection(null);
  }, [canvasManager]);

  const exportCanvas = useCallback((format: string = 'image/png', quality: number = 1) => {
    if (!canvasManager) return null;
    return canvasManager.exportAsDataURL(format, quality);
  }, [canvasManager]);

  const resize = useCallback((width: number, height: number) => {
    canvasManager?.resize(width, height);
  }, [canvasManager]);

  return {
    canvasRef,
    canvasManager,
    isLoading,
    currentImage,
    currentSelection,
    zoom,
    
    // Image operations
    loadImage,
    loadImageFromFile,
    
    // Zoom operations
    zoomIn,
    zoomOut,
    zoomToFit,
    resetZoom,
    
    // Selection operations
    enableSelection,
    clearSelection,
    getSelectionCoordinates,
    exportSelection,
    
    // Canvas operations
    clear,
    exportCanvas,
    resize,
  };
};

export default useCanvas; 