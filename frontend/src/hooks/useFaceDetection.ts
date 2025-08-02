import { useState, useEffect, useCallback, useRef } from 'react';
import { FaceDetectionService, FaceDetectionResult, FaceDetectionConfig } from '../utils/faceDetection';

interface UseFaceDetectionOptions {
  config?: Partial<FaceDetectionConfig>;
  autoInitialize?: boolean;
}

interface UseFaceDetectionReturn {
  isInitialized: boolean;
  isLoading: boolean;
  error: string | null;
  lastResult: FaceDetectionResult | null;
  detectFaces: (imageElement: HTMLImageElement) => Promise<FaceDetectionResult>;
  detectFacesFromFile: (file: File) => Promise<FaceDetectionResult>;
  detectFacesFromCanvas: (canvas: HTMLCanvasElement) => Promise<FaceDetectionResult>;
  analyzeFaceContent: (faceResult: FaceDetectionResult, imageWidth: number, imageHeight: number) => any;
  extractFaceRegions: (imageElement: HTMLImageElement, faceResult: FaceDetectionResult, paddingPercent?: number) => any[];
  updateConfig: (config: Partial<FaceDetectionConfig>) => void;
}

export const useFaceDetection = (
  options: UseFaceDetectionOptions = { autoInitialize: true }
): UseFaceDetectionReturn => {
  const [isInitialized, setIsInitialized] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [lastResult, setLastResult] = useState<FaceDetectionResult | null>(null);
  
  const faceDetectionService = useRef<FaceDetectionService | null>(null);

  // Initialize face detection service
  useEffect(() => {
    if (!options.autoInitialize) {
      console.log('🚫 Face detection auto-initialization disabled');
      return;
    }

    console.log('🔄 Starting face detection service initialization...');

    const initializeService = async () => {
      setIsLoading(true);
      setError(null);
      setIsInitialized(false);

      try {
        console.log('🏗️ Creating FaceDetectionService instance...');
        faceDetectionService.current = new FaceDetectionService(options.config);
        
        console.log('⏳ Calling initialize...');
        await faceDetectionService.current.initialize();
        
        console.log('✅ Face detection service initialized successfully!');
        setIsInitialized(true);
        setIsLoading(false);
      } catch (err) {
        let errorMessage = 'Failed to initialize face detection';
        
        if (err instanceof Error) {
          if (err.message.includes('Module.arguments')) {
            errorMessage = 'MediaPipe WASM compatibility issue. Try refreshing or use Chrome/Firefox.';
          } else {
            errorMessage = err.message;
          }
        }
        
        console.error('❌ Face detection initialization failed:', errorMessage);
        console.error('Full error:', err);
        setError(errorMessage);
        setIsInitialized(false);
        setIsLoading(false);
      }
    };

    initializeService();

    return () => {
      console.log('🧹 Cleaning up face detection service...');
      if (faceDetectionService.current) {
        faceDetectionService.current.dispose();
      }
    };
  }, [options.autoInitialize, options.config]);

  const detectFaces = useCallback(async (imageElement: HTMLImageElement): Promise<FaceDetectionResult> => {
    if (!faceDetectionService.current || !isInitialized) {
      throw new Error('Face detection service not initialized');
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
      throw err;
    } finally {
      setIsLoading(false);
    }
  }, [isInitialized]);

  const detectFacesFromFile = useCallback(async (file: File): Promise<FaceDetectionResult> => {
    if (!faceDetectionService.current || !isInitialized) {
      throw new Error('Face detection service not initialized');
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
      throw err;
    } finally {
      setIsLoading(false);
    }
  }, [isInitialized]);

  const detectFacesFromCanvas = useCallback(async (canvas: HTMLCanvasElement): Promise<FaceDetectionResult> => {
    if (!faceDetectionService.current || !isInitialized) {
      throw new Error('Face detection service not initialized');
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
      throw err;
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
      throw new Error('Face detection service not initialized');
    }
    
    return faceDetectionService.current.analyzeFaceContent(faceResult, imageWidth, imageHeight);
  }, []);

  const extractFaceRegions = useCallback((
    imageElement: HTMLImageElement,
    faceResult: FaceDetectionResult,
    paddingPercent: number = 0.1
  ) => {
    if (!faceDetectionService.current) {
      throw new Error('Face detection service not initialized');
    }
    
    return faceDetectionService.current.extractFaceRegions(imageElement, faceResult, paddingPercent);
  }, []);

  const updateConfig = useCallback((config: Partial<FaceDetectionConfig>) => {
    if (faceDetectionService.current) {
      faceDetectionService.current.updateConfig(config);
    }
  }, []);

  return {
    isInitialized,
    isLoading,
    error,
    lastResult,
    detectFaces,
    detectFacesFromFile,
    detectFacesFromCanvas,
    analyzeFaceContent,
    extractFaceRegions,
    updateConfig,
  };
};

export default useFaceDetection; 