import { FaceDetection, Results } from '@mediapipe/face_detection';
import { Camera } from '@mediapipe/camera_utils';

export interface FaceDetectionResult {
  facesDetected: boolean;
  faces: DetectedFace[];
  confidence: number[];
  processingTime: number;
}

export interface DetectedFace {
  bbox: {
    originX: number;
    originY: number;
    width: number;
    height: number;
  };
  landmarks: Array<{ x: number; y: number }>;
  confidence: number;
}

export interface FaceDetectionConfig {
  modelSelection: 0 | 1; // 0 for short-range, 1 for full-range
  minDetectionConfidence: number;
}

export class FaceDetectionService {
  private faceDetection: FaceDetection | null = null;
  private isInitialized = false;
  private config: FaceDetectionConfig = {
    modelSelection: 0,
    minDetectionConfidence: 0.5,
  };

  constructor(config?: Partial<FaceDetectionConfig>) {
    if (config) {
      this.config = { ...this.config, ...config };
    }
  }

  public async initialize(): Promise<void> {
    if (this.isInitialized) return;

    try {
      this.faceDetection = new FaceDetection({
        locateFile: (file) => {
          return `https://cdn.jsdelivr.net/npm/@mediapipe/face_detection/${file}`;
        },
      });

      this.faceDetection.setOptions({
        model: 'short',
        minDetectionConfidence: this.config.minDetectionConfidence,
      });

      await new Promise<void>((resolve, reject) => {
        if (!this.faceDetection) {
          reject(new Error('Face detection not initialized'));
          return;
        }

        this.faceDetection.onResults((results: Results) => {
          // Results will be handled in detectFaces method
        });

        // Wait for model to load
        setTimeout(() => {
          this.isInitialized = true;
          resolve();
        }, 1000);
      });
    } catch (error) {
      console.error('Failed to initialize MediaPipe Face Detection:', error);
      throw error;
    }
  }

  public async detectFaces(imageElement: HTMLImageElement | HTMLCanvasElement): Promise<FaceDetectionResult> {
    if (!this.isInitialized || !this.faceDetection) {
      throw new Error('Face detection not initialized. Call initialize() first.');
    }

    const startTime = performance.now();

    return new Promise((resolve, reject) => {
      if (!this.faceDetection) {
        reject(new Error('Face detection not available'));
        return;
      }

      // Set up results callback
      this.faceDetection.onResults((results: Results) => {
        const processingTime = performance.now() - startTime;
        
        const detectedFaces: DetectedFace[] = [];
        const confidences: number[] = [];

        if (results.detections) {
          for (const detection of results.detections) {
            if (detection.boundingBox && detection.landmarks) {
              const bbox = {
                originX: detection.boundingBox.originX * imageElement.width,
                originY: detection.boundingBox.originY * imageElement.height,
                width: detection.boundingBox.width * imageElement.width,
                height: detection.boundingBox.height * imageElement.height,
              };

              const landmarks = detection.landmarks.map(landmark => ({
                x: landmark.x * imageElement.width,
                y: landmark.y * imageElement.height,
              }));

              const confidence = detection.score?.[0] || 0;

              detectedFaces.push({
                bbox,
                landmarks,
                confidence,
              });

              confidences.push(confidence);
            }
          }
        }

        const result: FaceDetectionResult = {
          facesDetected: detectedFaces.length > 0,
          faces: detectedFaces,
          confidence: confidences,
          processingTime,
        };

        resolve(result);
      });

      // Send image for processing
      this.faceDetection.send({ image: imageElement });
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

      img.onerror = () => {
        reject(new Error('Failed to load image file'));
      };

      img.src = URL.createObjectURL(file);
    });
  }

  public async detectFacesFromCanvas(canvas: HTMLCanvasElement): Promise<FaceDetectionResult> {
    return this.detectFaces(canvas);
  }

  public analyzeFaceContent(faceResult: FaceDetectionResult, imageWidth: number, imageHeight: number) {
    if (!faceResult.facesDetected) {
      return {
        hasFaces: false,
        faceCount: 0,
        totalFaceArea: 0,
        faceAreaRatio: 0,
        largestFaceSize: 0,
        averageConfidence: 0,
        faces: [],
      };
    }

    const totalImageArea = imageWidth * imageHeight;
    let totalFaceArea = 0;
    let largestFaceSize = 0;
    let totalConfidence = 0;

    const processedFaces = faceResult.faces.map(face => {
      const faceArea = face.bbox.width * face.bbox.height;
      totalFaceArea += faceArea;
      largestFaceSize = Math.max(largestFaceSize, faceArea);
      totalConfidence += face.confidence;

      return {
        ...face,
        area: faceArea,
        areaRatio: faceArea / totalImageArea,
      };
    });

    return {
      hasFaces: true,
      faceCount: faceResult.faces.length,
      totalFaceArea,
      faceAreaRatio: totalFaceArea / totalImageArea,
      largestFaceSize,
      averageConfidence: totalConfidence / faceResult.faces.length,
      faces: processedFaces,
    };
  }

  public extractFaceRegions(
    imageElement: HTMLImageElement | HTMLCanvasElement,
    faceResult: FaceDetectionResult,
    paddingPercent: number = 0.2
  ): ImageData[] {
    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d');
    
    if (!ctx) {
      throw new Error('Could not get canvas context');
    }

    const regions: ImageData[] = [];

    for (const face of faceResult.faces) {
      const padding = Math.max(face.bbox.width, face.bbox.height) * paddingPercent;
      
      const x = Math.max(0, face.bbox.originX - padding);
      const y = Math.max(0, face.bbox.originY - padding);
      const width = Math.min(
        imageElement.width - x,
        face.bbox.width + (padding * 2)
      );
      const height = Math.min(
        imageElement.height - y,
        face.bbox.height + (padding * 2)
      );

      canvas.width = width;
      canvas.height = height;

      // Draw the face region with padding
      ctx.drawImage(
        imageElement,
        x, y, width, height,
        0, 0, width, height
      );

      regions.push(ctx.getImageData(0, 0, width, height));
    }

    return regions;
  }

  public updateConfig(config: Partial<FaceDetectionConfig>): void {
    this.config = { ...this.config, ...config };
    
    if (this.faceDetection && this.isInitialized) {
      this.faceDetection.setOptions({
        model: this.config.modelSelection === 0 ? 'short' : 'full',
        minDetectionConfidence: this.config.minDetectionConfidence,
      });
    }
  }

  public isReady(): boolean {
    return this.isInitialized && this.faceDetection !== null;
  }

  public dispose(): void {
    if (this.faceDetection) {
      this.faceDetection.close();
      this.faceDetection = null;
    }
    this.isInitialized = false;
  }
}

export default FaceDetectionService; 