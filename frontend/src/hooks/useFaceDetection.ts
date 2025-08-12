import { useState, useEffect, useCallback, useRef } from 'react';
import { FaceDetectionService, FaceDetectionResult, FaceDetectionConfig } from '../utils/faceDetection';
import { initializeTfDetector, detectFacesFromImageElement as tfDetectFromImg, detectFacesFromCanvas as tfDetectFromCanvas } from '../utils/tfFaceDetection';

interface UseFaceDetectionOptions {
  config?: Partial<FaceDetectionConfig>;
  autoInitialize?: boolean;
  backend?: 'auto' | 'mediapipe' | 'tensorflow';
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
  const activeBackendRef = useRef<'mediapipe' | 'tensorflow' | 'none'>('none');

  // Global, module-scoped guards to avoid repeated init/teardown across mounts
  // Note: kept minimal to prevent re-initialization loops under StrictMode/dev
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const globalAny = globalThis as any;
  if (globalAny.__FACE_DETECTION_GLOBALS__ === undefined) {
    globalAny.__FACE_DETECTION_GLOBALS__ = {
      initialized: false as boolean,
      backend: 'none' as 'mediapipe' | 'tensorflow' | 'none',
      service: null as FaceDetectionService | null,
    };
  }
  const GLOBALS = globalAny.__FACE_DETECTION_GLOBALS__ as {
    initialized: boolean;
    backend: 'mediapipe' | 'tensorflow' | 'none';
    service: FaceDetectionService | null;
  };

  // Initialize face detection service (runs once per backend)
  const hasInitializedRef = useRef(false);
  useEffect(() => {
    if (!options.autoInitialize) {
      console.log('🚫 Face detection auto-initialization disabled');
      return;
    }
    // Resume from global state if already initialized elsewhere
    if (GLOBALS.initialized) {
      activeBackendRef.current = GLOBALS.backend;
      faceDetectionService.current = GLOBALS.service;
      setIsInitialized(true);
      setIsLoading(false);
      hasInitializedRef.current = true;
      return;
    }
    if (hasInitializedRef.current) {
      return;
    }

    console.log('🔄 Starting face detection service initialization...');

    const initializeService = async () => {
      setIsLoading(true);
      setError(null);
      setIsInitialized(false);

      try {
        // Temporary Firefox compatibility guard for MediaPipe WASM
        const ua = (typeof navigator !== 'undefined' && navigator.userAgent) || '';
        const isFirefox = /Firefox\/\d+/.test(ua);
        const preferTf = options.backend === 'tensorflow' || (options.backend !== 'mediapipe' && isFirefox);

        if (preferTf) {
          console.log('🧠 Initializing TensorFlow.js face detector...');
          await initializeTfDetector();
          activeBackendRef.current = 'tensorflow';
          setIsInitialized(true);
          setIsLoading(false);
          GLOBALS.initialized = true;
          GLOBALS.backend = 'tensorflow';
          GLOBALS.service = null;
          hasInitializedRef.current = true;
          return;
        }

        try {
          console.log('🏗️ Creating MediaPipe FaceDetectionService instance...');
          faceDetectionService.current = new FaceDetectionService(options.config);
          console.log('⏳ Calling initialize...');
          await faceDetectionService.current.initialize();
          activeBackendRef.current = 'mediapipe';
          console.log('✅ Face detection service initialized successfully!');
          setIsInitialized(true);
          setIsLoading(false);
          GLOBALS.initialized = true;
          GLOBALS.backend = 'mediapipe';
          GLOBALS.service = faceDetectionService.current;
          hasInitializedRef.current = true;
        } catch (e) {
          console.warn('MediaPipe init failed, falling back to TensorFlow.js', e);
          await initializeTfDetector();
          activeBackendRef.current = 'tensorflow';
          setIsInitialized(true);
          setIsLoading(false);
          GLOBALS.initialized = true;
          GLOBALS.backend = 'tensorflow';
          GLOBALS.service = null;
          hasInitializedRef.current = true;
        }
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
      // Keep global instance alive to avoid re-initialization loops
      console.log('🧹 Cleaning up face detection hook (service kept alive)');
    };
  // Important: do NOT depend on options.config to avoid re-inits on each render
  }, [options.autoInitialize, options.backend]);

  const detectFaces = useCallback(async (imageElement: HTMLImageElement): Promise<FaceDetectionResult> => {
    if (!isInitialized) throw new Error('Face detection not initialized');
    setIsLoading(true);
    setError(null);
    try {
      let result: FaceDetectionResult;
      if (activeBackendRef.current === 'tensorflow') {
        const tfRes = await tfDetectFromImg(imageElement);
        result = { facesDetected: tfRes.facesDetected, faces: tfRes.faces } as any;
      } else {
        if (!faceDetectionService.current) throw new Error('Service not ready');
        result = await faceDetectionService.current.detectFaces(imageElement);
        // Hybrid: if MediaPipe finds few faces, augment with TFJS and merge
        if (!result.facesDetected || result.faces.length < 3) {
          try {
            const tfRes = await tfDetectFromImg(imageElement);
            if (tfRes.facesDetected) {
              const merged = mergeDetections(result.faces, tfRes.faces);
              result = { facesDetected: merged.length > 0, faces: merged } as any;
            }
          } catch {
            // ignore tf fallback errors
          }
        }
      }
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

  function mergeDetections(a: Array<any>, b: Array<any>, iouThresh: number = 0.4): Array<any> {
    const all = [...a, ...b];
    // Non-maximum suppression by confidence
    const sorted = all.sort((x, y) => (y.confidence || 0) - (x.confidence || 0));
    const kept: any[] = [];
    const overlaps = (f1: any, f2: any) => {
      const x1 = Math.max(f1.bbox.originX, f2.bbox.originX);
      const y1 = Math.max(f1.bbox.originY, f2.bbox.originY);
      const x2 = Math.min(f1.bbox.originX + f1.bbox.width, f2.bbox.originX + f2.bbox.width);
      const y2 = Math.min(f1.bbox.originY + f1.bbox.height, f2.bbox.originY + f2.bbox.height);
      const inter = Math.max(0, x2 - x1) * Math.max(0, y2 - y1);
      const areaA = f1.bbox.width * f1.bbox.height;
      const areaB = f2.bbox.width * f2.bbox.height;
      const union = areaA + areaB - inter;
      return union > 0 ? inter / union : 0;
    };
    while (sorted.length) {
      const cur = sorted.shift()!;
      let keep = true;
      for (const k of kept) {
        if (overlaps(cur, k) > iouThresh) { keep = false; break; }
      }
      if (keep) kept.push(cur);
    }
    return kept;
  }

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
    if (!isInitialized) throw new Error('Face detection not initialized');
    setIsLoading(true);
    setError(null);
    try {
      let result: FaceDetectionResult;
      if (activeBackendRef.current === 'tensorflow') {
        const tfRes = await tfDetectFromCanvas(canvas);
        result = { facesDetected: tfRes.facesDetected, faces: tfRes.faces } as any;
      } else {
        if (!faceDetectionService.current) throw new Error('Service not ready');
        result = await faceDetectionService.current.detectFacesFromCanvas(canvas);
      }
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
    // If TFJS backend is active or service not available, compute locally
    const computeLocal = () => {
      if (!faceResult || !faceResult.facesDetected || faceResult.faces.length === 0) {
        return { hasFaces: false, faceCount: 0, totalFaceArea: 0, faceAreaPercentage: 0, averageConfidence: 0 };
      }
      const totalImageArea = Math.max(1, imageWidth * imageHeight);
      let totalFaceArea = 0;
      let totalConf = 0;
      faceResult.faces.forEach(f => {
        totalFaceArea += f.bbox.width * f.bbox.height;
        totalConf += f.confidence || 0;
      });
      return {
        hasFaces: true,
        faceCount: faceResult.faces.length,
        totalFaceArea,
        faceAreaPercentage: (totalFaceArea / totalImageArea) * 100,
        averageConfidence: totalConf / faceResult.faces.length,
      };
    };

    if (activeBackendRef.current === 'tensorflow' || !faceDetectionService.current) {
      return computeLocal();
    }
    try {
      return faceDetectionService.current.analyzeFaceContent(faceResult, imageWidth, imageHeight);
    } catch {
      return computeLocal();
    }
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