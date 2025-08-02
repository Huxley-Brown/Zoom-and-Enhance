import { useEffect, useState, useRef, useCallback } from 'react';
import { FabricCanvasManager, CanvasConfig } from '../utils/fabricCanvas';

interface UseCanvasOptions {
  config?: CanvasConfig;
  autoResize?: boolean;
}

interface UseCanvasReturn {
  canvasManager: FabricCanvasManager | null;
  isReady: boolean;
  loadImage: (imageUrl: string) => Promise<void>;
  setZoom: (level: number, point?: { x: number; y: number }) => void;
  getZoom: () => number;
  addSelection: () => void;
  getSelection: () => { x: number; y: number; width: number; height: number } | null;
  exportSelection: () => string | null;
}

export const useCanvas = (
  canvasRef: React.RefObject<HTMLCanvasElement>,
  containerRef?: React.RefObject<HTMLElement>,
  options: UseCanvasOptions = {}
): UseCanvasReturn => {
  const [canvasManager, setCanvasManager] = useState<FabricCanvasManager | null>(null);
  const [isReady, setIsReady] = useState(false);
  const managerRef = useRef<FabricCanvasManager | null>(null);

  useEffect(() => {
    if (!canvasRef.current) return;

    const manager = new FabricCanvasManager();
    const container = containerRef?.current || canvasRef.current.parentElement;
    
    if (container) {
      manager.initializeCanvas(canvasRef.current, container, options.config);
      setCanvasManager(manager);
      managerRef.current = manager;
      setIsReady(true);
    }

    return () => {
      if (managerRef.current) {
        managerRef.current.destroy();
        managerRef.current = null;
      }
      setCanvasManager(null);
      setIsReady(false);
    };
  }, [canvasRef, containerRef, options.config]);

  const loadImage = useCallback(async (imageUrl: string) => {
    if (!managerRef.current) {
      throw new Error('Canvas not ready');
    }
    await managerRef.current.loadImage(imageUrl);
  }, []);

  const setZoom = useCallback((level: number, point?: { x: number; y: number }) => {
    managerRef.current?.setZoom(level, point);
  }, []);

  const getZoom = useCallback(() => {
    return managerRef.current?.getZoom() || 1;
  }, []);

  const addSelection = useCallback(() => {
    managerRef.current?.addRectangleSelection();
  }, []);

  const getSelection = useCallback(() => {
    return managerRef.current?.getSelectedArea() || null;
  }, []);

  const exportSelection = useCallback(() => {
    return managerRef.current?.exportSelection() || null;
  }, []);

  return {
    canvasManager,
    isReady,
    loadImage,
    setZoom,
    getZoom,
    addSelection,
    getSelection,
    exportSelection,
  };
}; 