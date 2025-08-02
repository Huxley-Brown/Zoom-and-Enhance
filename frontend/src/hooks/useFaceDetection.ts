import { useState, useEffect, useCallback, useRef } from 'react';
import { FaceDetectionService, FaceDetectionResult, FaceDetectionConfig } from '../utils/faceDetection';

interface UseFaceDetectionOptions {
  config?: Partial<FaceDetectionConfig>;
  autoInitialize?: boolean;
}

export const useFaceDetection = (options: UseFaceDetectionOptions = {}) => {
  const [isInitialized, setIsInitialized] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [lastResult, setLastResult] = useState<FaceDetectionResult | null>(null);
  
  const faceDetectionService = useRef<FaceDetectionService | null>(null);

  // Initialize face detection service
  useEffect(() => {
    if (options.autoInitialize !== false) {
      initializeFaceDetection();
    }

    return () => {
      if (faceDetectionService.current) {
        faceDetectionService.current.dispose();
      }
    };
  }, [options.autoInitialize]);

  const initializeFaceDetection = useCallback(async () => {
    if (isInitialized) return;

    setIsLoading(true);
    setError(null);

    try {
      faceDetectionService.current = new FaceDetectionService(options.config);
      await faceDetectionService.current.initialize();
      setIsInitialized(true);
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'Failed to initialize face detection';
      setError(errorMessage);
      console.error('Face detection initialization error:', err);
    } finally {
      setIsLoading(false);
    }
  }, [isInitialized, options.config]);

  const detectFaces = useCallback(async (
    imageElement: HTMLImageElement | HTMLCanvasElement
  ): Promise<FaceDetectionResult | null> => {
    if (!faceDetectionService.current || !isInitialized) {
      setError('Face detection not initialized');
      return null;
    }

    setIsLoading(true);
    setError(null);

    try {
      const result = await faceDetectionService.current.detectFaces(imageElement);
      setLastResult(result);
      return result;
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'Face detection failed';
      setError(errorMessage);
      console.error('Face detection error:', err);
      return null;
    } finally {
      setIsLoading(false);
    }
  }, [isInitialized]);

  const detectFacesFromFile = useCallback(async (file: File): Promise<FaceDetectionResult | null> => {
    if (!faceDetectionService.current || !isInitialized) {
      setError('Face detection not initialized');
      return null;
    }

    setIsLoading(true);
    setError(null);

    try {
      const result = await faceDetectionService.current.detectFacesFromFile(file);
      setLastResult(result);
      return result;
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'Face detection from file failed';
      setError(errorMessage);
      console.error('Face detection from file error:', err);
      return null;
    } finally {
      setIsLoading(false);
    }
  }, [isInitialized]);

  const detectFacesFromCanvas = useCallback(async (
    canvas: HTMLCanvasElement
  ): Promise<FaceDetectionResult | null> => {
    if (!faceDetectionService.current || !isInitialized) {
      setError('Face detection not initialized');
      return null;
    }

    setIsLoading(true);
    setError(null);

    try {
      const result = await faceDetectionService.current.detectFacesFromCanvas(canvas);
      setLastResult(result);
      return result;
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'Face detection from canvas failed';
      setError(errorMessage);
      console.error('Face detection from canvas error:', err);
      return null;
    } finally {
      setIsLoading(false);
    }
  }, [isInitialized]);

  const analyzeFaceContent = useCallback((
    faceResult: FaceDetectionResult,
    imageWidth: number,
    imageHeight: number
  ) => {
    if (!faceDetectionService.current) {
      return null;
    }
    
    return faceDetectionService.current.analyzeFaceContent(faceResult, imageWidth, imageHeight);
  }, []);

  const extractFaceRegions = useCallback((
    imageElement: HTMLImageElement | HTMLCanvasElement,
    faceResult: FaceDetectionResult,
    paddingPercent?: number
  ): ImageData[] => {
    if (!faceDetectionService.current) {
      throw new Error('Face detection not initialized');
    }
    
    return faceDetectionService.current.extractFaceRegions(imageElement, faceResult, paddingPercent);
  }, []);

  const updateConfig = useCallback((config: Partial<FaceDetectionConfig>) => {
    if (faceDetectionService.current) {
      faceDetectionService.current.updateConfig(config);
    }
  }, []);

  const retry = useCallback(() => {
    setError(null);
    if (!isInitialized) {
      initializeFaceDetection();
    }
  }, [isInitialized, initializeFaceDetection]);

  const reset = useCallback(() => {
    setLastResult(null);
    setError(null);
  }, []);

  return {
    // State
    isInitialized,
    isLoading,
    error,
    lastResult,
    
    // Actions
    initializeFaceDetection,
    detectFaces,
    detectFacesFromFile,
    detectFacesFromCanvas,
    analyzeFaceContent,
    extractFaceRegions,
    updateConfig,
    retry,
    reset,
    
    // Utilities
    isReady: isInitialized && !isLoading && !error,
    hasError: !!error,
    hasResult: !!lastResult,
    faceCount: lastResult?.faces.length || 0,
    facesDetected: lastResult?.facesDetected || false,
  };
};

export default useFaceDetection; 