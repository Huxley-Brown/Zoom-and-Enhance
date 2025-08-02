import { FaceDetection, Results } from '@mediapipe/face_detection';

export interface FaceDetectionResult {
  facesDetected: boolean;
  faces: Array<{
    bbox: {
      originX: number;
      originY: number;
      width: number;
      height: number;
    };
    landmarks: Array<{ x: number; y: number }>;
    confidence: number;
  }>;
}

export interface FaceDetectionConfig {
  model?: 'short' | 'full';
  minDetectionConfidence?: number;
  maxNumFaces?: number;
}

export interface FaceRegion {
  x: number;
  y: number;
  width: number;
  height: number;
  imageData: ImageData;
}

export class FaceDetectionService {
  private faceDetection: FaceDetection | null = null;
  private isInitialized = false;
  private config: FaceDetectionConfig;

  constructor(config: FaceDetectionConfig = {}) {
    this.config = {
      model: 'short',
      minDetectionConfidence: 0.5,
      maxNumFaces: 10,
      ...config,
    };
    this.initializeFaceDetection();
  }

  public async initialize(): Promise<void> {
    if (this.isInitialized) return;
    await this.initializeFaceDetection();
  }

  private async initializeFaceDetection(): Promise<void> {
    try {
      console.log('🔍 Initializing MediaPipe face detection...');
      
      this.faceDetection = new FaceDetection({
        locateFile: (file) => {
          // Use unpkg CDN which is more compatible with newer browsers
          let fileName = file;
          
          // Replace SIMD files with regular versions to avoid WASM compatibility issues
          if (file.includes('_simd_wasm_bin')) {
            fileName = file.replace('_simd_wasm_bin', '_wasm_bin');
            console.log('🔄 Using non-SIMD version for compatibility:', fileName);
          }
          
          const url = `https://unpkg.com/@mediapipe/face_detection@0.4/${fileName}`;
          console.log('📦 Loading MediaPipe file:', url);
          return url;
        }
      });

      console.log('⚙️ Setting MediaPipe options...');
      this.faceDetection.setOptions({
        model: this.config.model || 'short',
        minDetectionConfidence: this.config.minDetectionConfidence || 0.5,
      });

      if (this.faceDetection.onResults) {
        this.faceDetection.onResults((_results: Results) => {
          // Results will be handled in detectFaces method
        });
      }

      console.log('🚀 Initializing MediaPipe...');
      await this.faceDetection.initialize();
      
      // Add a longer delay to ensure MediaPipe WASM is fully ready
      await new Promise(resolve => setTimeout(resolve, 1000));
      
      console.log('✅ MediaPipe face detection initialized successfully!');
      this.isInitialized = true;
    } catch (error) {
      console.error('❌ Failed to initialize face detection:', error);
      console.error('Error details:', {
        message: error instanceof Error ? error.message : 'Unknown error',
        stack: error instanceof Error ? error.stack : undefined
      });
      
      // For WASM compatibility issues, provide helpful message
      if (error instanceof Error && error.message.includes('Module.arguments')) {
        console.warn('⚠️ MediaPipe WASM compatibility issue detected. This is a known issue with some browser versions.');
        console.warn('💡 Suggestion: Try refreshing the page or using a different browser (Chrome/Firefox recommended).');
      }
      
      this.isInitialized = false;
      throw error; // Re-throw to let the hook handle it
    }
  }

  public async detectFaces(imageElement: HTMLImageElement): Promise<FaceDetectionResult> {
    if (!this.isInitialized || !this.faceDetection) {
      console.warn('Face detection not initialized');
      return {
        facesDetected: false,
        faces: [],
      };
    }

    return new Promise((resolve) => {
      const detectedFaces: FaceDetectionResult['faces'] = [];

      // Set up results handler for this detection
      if (this.faceDetection?.onResults) {
        this.faceDetection.onResults((results: Results) => {
          if (results.detections && results.detections.length > 0) {
            results.detections.forEach((detection: any) => {
              if (detection.boundingBox && detection.landmarks) {
                const bbox = {
                  originX: (detection.boundingBox.xCenter - detection.boundingBox.width / 2) * imageElement.width,
                  originY: (detection.boundingBox.yCenter - detection.boundingBox.height / 2) * imageElement.height,
                  width: detection.boundingBox.width * imageElement.width,
                  height: detection.boundingBox.height * imageElement.height,
                };

                const landmarks = detection.landmarks.map((landmark: any) => ({
                  x: landmark.x * imageElement.width,
                  y: landmark.y * imageElement.height,
                }));

                const confidence = detection.score || 0;

                detectedFaces.push({
                  bbox,
                  landmarks,
                  confidence,
                });
              }
            });
          }

          resolve({
            facesDetected: detectedFaces.length > 0,
            faces: detectedFaces,
          });
        });
      }

      // Send image for processing
      if (this.faceDetection?.send) {
        this.faceDetection.send({ image: imageElement });
      } else {
        resolve({
          facesDetected: false,
          faces: [],
        });
      }
    });
  }

  public async detectFacesFromFile(file: File): Promise<FaceDetectionResult> {
    return new Promise((resolve, reject) => {
      const img = new Image();
      img.onload = async () => {
        try {
          const result = await this.detectFaces(img);
          resolve(result);
        } catch (error) {
          reject(error);
        }
      };
      img.onerror = () => reject(new Error('Failed to load image'));
      img.src = URL.createObjectURL(file);
    });
  }

  public async detectFacesFromCanvas(canvas: HTMLCanvasElement): Promise<FaceDetectionResult> {
    return new Promise((resolve, reject) => {
      const img = new Image();
      img.onload = async () => {
        try {
          const result = await this.detectFaces(img);
          resolve(result);
        } catch (error) {
          reject(error);
        }
      };
      img.onerror = () => reject(new Error('Failed to load canvas data'));
      img.src = canvas.toDataURL();
    });
  }

  public analyzeFaceContent(
    faceResult: FaceDetectionResult,
    imageWidth: number,
    imageHeight: number
  ): {
    hasFaces: boolean;
    faceCount: number;
    totalFaceArea: number;
    faceAreaPercentage: number;
    averageConfidence: number;
  } {
    if (!faceResult.facesDetected || faceResult.faces.length === 0) {
      return {
        hasFaces: false,
        faceCount: 0,
        totalFaceArea: 0,
        faceAreaPercentage: 0,
        averageConfidence: 0,
      };
    }

    const totalImageArea = imageWidth * imageHeight;
    let totalFaceArea = 0;
    let totalConfidence = 0;

    faceResult.faces.forEach(face => {
      totalFaceArea += face.bbox.width * face.bbox.height;
      totalConfidence += face.confidence;
    });

    return {
      hasFaces: true,
      faceCount: faceResult.faces.length,
      totalFaceArea,
      faceAreaPercentage: (totalFaceArea / totalImageArea) * 100,
      averageConfidence: totalConfidence / faceResult.faces.length,
    };
  }

  public extractFaceRegions(
    imageElement: HTMLImageElement,
    faceResult: FaceDetectionResult,
    paddingPercent: number = 0.1
  ): FaceRegion[] {
    if (!faceResult.facesDetected) return [];

    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d');
    if (!ctx) return [];

    canvas.width = imageElement.width;
    canvas.height = imageElement.height;
    ctx.drawImage(imageElement, 0, 0);

    return faceResult.faces.map(face => {
      const padding = Math.min(face.bbox.width, face.bbox.height) * paddingPercent;
      const x = Math.max(0, face.bbox.originX - padding);
      const y = Math.max(0, face.bbox.originY - padding);
      const width = Math.min(canvas.width - x, face.bbox.width + padding * 2);
      const height = Math.min(canvas.height - y, face.bbox.height + padding * 2);

      const imageData = ctx.getImageData(x, y, width, height);
      
      return {
        x,
        y,
        width,
        height,
        imageData,
      };
    });
  }

  public updateConfig(config: Partial<FaceDetectionConfig>): void {
    this.config = { ...this.config, ...config };
    
    if (this.faceDetection) {
      this.faceDetection.setOptions({
        model: this.config.model || 'short',
        minDetectionConfidence: this.config.minDetectionConfidence || 0.5,
      });
    }
  }

  public isReady(): boolean {
    return this.isInitialized;
  }

  public dispose(): void {
    if (this.faceDetection) {
      this.faceDetection.close();
      this.faceDetection = null;
    }
    this.isInitialized = false;
  }

  public destroy(): void {
    this.dispose();
  }
}

export const faceDetectionService = new FaceDetectionService(); 