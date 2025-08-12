import Replicate from 'replicate';
import fs from 'fs';
import { env } from '../config/env';

export interface AIModelConfig {
  name: string;
  version: string;
  provider: 'replicate' | 'stability' | 'openai';
  type: 'super-resolution' | 'face-enhancement' | 'general-enhancement';
  maxInputSize: number; // in pixels
  supportedFormats: string[];
  estimatedTime: number; // in seconds
  description: string;
}

export interface EnhancementRequest {
  imageUrl?: string;
  imageFilePath?: string; // local file path to read and send as Buffer
  imageBuffer?: Buffer;   // direct Buffer (preferred)
  model: string;
  options?: {
    scale?: number;
    face_enhance?: boolean;
    codeformer_fidelity?: number;
    background_enhance?: boolean;
    only_center_face?: boolean;
    aligned?: boolean;
  };
}

export interface EnhancementResult {
  success: boolean;
  outputUrl?: string;
  error?: string;
  processingTime?: number;
  model: string;
  inputUrl: string;
  predictionId?: string;
  logs?: string[];
}

export interface PredictionStatus {
  id: string;
  status: 'starting' | 'processing' | 'succeeded' | 'failed' | 'canceled';
  input: any;
  output: any;
  error?: string;
  logs?: string[];
  created_at: string;
  started_at?: string;
  completed_at?: string;
  urls?: {
    get: string;
    cancel: string;
  };
}

class AIService {
  private replicate: Replicate | null = null;
  private models: Map<string, AIModelConfig> = new Map();
  // files API not required when using Buffer input

  constructor() {
    if (!env.REPLICATE_API_KEY) {
      console.warn('REPLICATE_API_KEY not found. AI services will be disabled.');
      return;
    }

    this.replicate = new Replicate({
      auth: env.REPLICATE_API_KEY,
    });

    this.initializeModels();
  }

  private initializeModels(): void {
    // Real-ESRGAN for general super-resolution
    this.models.set('real-esrgan', {
      name: 'Real-ESRGAN',
      version: 'nightmareai/real-esrgan:42fed1c4974146d4d2414e2be2c5277c7fcf05fcc3a73abf41610695738c1d7b',
      provider: 'replicate',
      type: 'super-resolution',
      maxInputSize: 2048 * 2048,
      supportedFormats: ['jpeg', 'jpg', 'png', 'webp'],
      estimatedTime: 30,
      description: 'High-quality image super-resolution for general images',
    });

    // CodeFormer for face restoration
    this.models.set('codeformer', {
      name: 'CodeFormer',
      version: 'sczhou/codeformer:7de2ea26c616d5bf2245ad0d5e24f0ff9a6204578a5c876db53142edd9d2cd56',
      provider: 'replicate',
      type: 'face-enhancement',
      maxInputSize: 1024 * 1024,
      supportedFormats: ['jpeg', 'jpg', 'png'],
      estimatedTime: 45,
      description: 'AI-powered face restoration and enhancement',
    });

    // GFPGAN for face enhancement (alternative)
    this.models.set('gfpgan', {
      name: 'GFPGAN',
      version: 'tencentarc/gfpgan:9283608cc6b7be6b65a8e44983db012355fde4132009bf99d976b2f0896856a3',
      provider: 'replicate',
      type: 'face-enhancement',
      maxInputSize: 1024 * 1024,
      supportedFormats: ['jpeg', 'jpg', 'png'],
      estimatedTime: 35,
      description: 'Generative Facial Prior GAN for face restoration',
    });
  }

  // Check if AI services are available
  public isAvailable(): boolean {
    return !!this.replicate && !!env.REPLICATE_API_KEY;
  }

  // Get available models
  public getAvailableModels(): AIModelConfig[] {
    return Array.from(this.models.values());
  }

  // Get specific model configuration
  public getModel(modelName: string): AIModelConfig | null {
    return this.models.get(modelName) || null;
  }

  // Start enhancement prediction
  public async startEnhancement(request: EnhancementRequest): Promise<PredictionStatus> {
    if (!this.isAvailable() || !this.replicate) {
      throw new Error('AI services are not available. Please check API key configuration.');
    }

    const modelConfig = this.getModel(request.model);
    if (!modelConfig) {
      throw new Error(`Model '${request.model}' not found`);
    }

    try {
      console.log(`Starting ${request.model} enhancement for: ${request.imageUrl}`);
      
      // Determine image input. Prefer Buffer read from local path; fall back to provided URL.
      let imageBuffer: Buffer | undefined = request.imageBuffer;
      if (!imageBuffer && request.imageFilePath) {
        try {
          imageBuffer = await fs.promises.readFile(request.imageFilePath);
        } catch (readErr) {
          console.error('Failed to read image file for enhancement:', readErr);
          // proceed with URL if available
        }
      }

      if (!imageBuffer && !request.imageUrl) {
        throw new Error('No image provided for enhancement');
      }

      const input = this.prepareModelInput({ ...request, imageBuffer });
      
      const prediction = await this.replicate.predictions.create({
        version: modelConfig.version,
        input,
      });

      console.log(`Prediction created: ${prediction.id}`);
      
      return {
        id: prediction.id,
        status: prediction.status as any,
        input: prediction.input,
        output: prediction.output,
        error: prediction.error ? String(prediction.error) : undefined,
        logs: Array.isArray(prediction.logs) ? prediction.logs : undefined,
        created_at: prediction.created_at,
        started_at: prediction.started_at,
        completed_at: prediction.completed_at,
        urls: prediction.urls,
      };
    } catch (error) {
      console.error('Error starting enhancement:', error);
      throw new Error(`Failed to start enhancement: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  }

  // Get prediction status
  public async getPredictionStatus(predictionId: string): Promise<PredictionStatus> {
    if (!this.isAvailable() || !this.replicate) {
      throw new Error('AI services are not available');
    }

    try {
      const prediction = await this.replicate.predictions.get(predictionId);
      
      return {
        id: prediction.id,
        status: prediction.status as any,
        input: prediction.input,
        output: prediction.output,
        error: prediction.error ? String(prediction.error) : undefined,
        logs: Array.isArray(prediction.logs) ? prediction.logs : undefined,
        created_at: prediction.created_at,
        started_at: prediction.started_at,
        completed_at: prediction.completed_at,
        urls: prediction.urls,
      };
    } catch (error) {
      console.error('Error getting prediction status:', error);
      throw new Error(`Failed to get prediction status: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  }

  // Cancel prediction
  public async cancelPrediction(predictionId: string): Promise<void> {
    if (!this.isAvailable() || !this.replicate) {
      throw new Error('AI services are not available');
    }

    try {
      await this.replicate.predictions.cancel(predictionId);
      console.log(`Prediction canceled: ${predictionId}`);
    } catch (error) {
      console.error('Error canceling prediction:', error);
      throw new Error(`Failed to cancel prediction: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  }

  // Poll prediction until completion
  public async pollPredictionUntilComplete(
    predictionId: string,
    onProgress?: (status: PredictionStatus) => void,
    timeout: number = 300000, // 5 minutes
    interval: number = 2000 // 2 seconds
  ): Promise<EnhancementResult> {
    const startTime = Date.now();
    
    while (Date.now() - startTime < timeout) {
      try {
        const status = await this.getPredictionStatus(predictionId);
        
        onProgress?.(status);
        
        if (status.status === 'succeeded') {
          return {
            success: true,
            outputUrl: Array.isArray(status.output) ? status.output[0] : status.output,
            processingTime: Math.round((Date.now() - startTime) / 1000),
            model: this.getModelNameFromInput(status.input),
            inputUrl: status.input?.image || 'unknown',
            predictionId: status.id,
            logs: status.logs || [],
          };
        }
        
        if (status.status === 'failed') {
          return {
            success: false,
            error: status.error || 'Prediction failed',
            processingTime: Math.round((Date.now() - startTime) / 1000),
            model: this.getModelNameFromInput(status.input),
            inputUrl: status.input?.image || 'unknown',
            predictionId: status.id,
            logs: status.logs || [],
          };
        }
        
        if (status.status === 'canceled') {
          return {
            success: false,
            error: 'Prediction was canceled',
            processingTime: Math.round((Date.now() - startTime) / 1000),
            model: this.getModelNameFromInput(status.input),
            inputUrl: status.input?.image || 'unknown',
            predictionId: status.id,
            logs: status.logs || [],
          };
        }
        
        // Wait before next poll
        await new Promise(resolve => setTimeout(resolve, interval));
        
      } catch (error) {
        console.error('Error polling prediction:', error);
        return {
          success: false,
          error: `Polling error: ${error instanceof Error ? error.message : 'Unknown error'}`,
          processingTime: Math.round((Date.now() - startTime) / 1000),
          model: 'unknown',
          inputUrl: 'unknown',
          predictionId,
        };
      }
    }
    
    // Timeout
    return {
      success: false,
      error: 'Prediction timed out',
      processingTime: Math.round((Date.now() - startTime) / 1000),
      model: 'unknown',
      inputUrl: 'unknown',
      predictionId,
    };
  }

  // Enhance image with automatic model selection
  public async enhanceImage(
    imageUrl: string,
    enhancementType: 'super-resolution' | 'face-enhancement' | 'hybrid',
    options: {
      scale?: number;
      fidelity?: number;
      quality?: 'low' | 'medium' | 'high';
    } = {}
  ): Promise<EnhancementResult> {
    let modelName: string;
    
    switch (enhancementType) {
      case 'super-resolution':
        modelName = 'real-esrgan';
        break;
      case 'face-enhancement':
        modelName = 'codeformer';
        break;
      case 'hybrid':
        // For hybrid, we'll use Real-ESRGAN with face enhancement enabled
        modelName = 'real-esrgan';
        break;
      default:
        throw new Error(`Unsupported enhancement type: ${enhancementType}`);
    }

    const request: EnhancementRequest = {
      imageUrl,
      model: modelName,
      options: {
        scale: options.scale || 2,
        face_enhance: enhancementType === 'hybrid' || enhancementType === 'face-enhancement',
        codeformer_fidelity: options.fidelity || 0.5,
        background_enhance: enhancementType === 'hybrid' || enhancementType === 'super-resolution',
      },
    };

    const prediction = await this.startEnhancement(request);
    return this.pollPredictionUntilComplete(prediction.id);
  }

  // Batch enhancement for multiple images
  public async enhanceMultipleImages(
    imageUrls: string[],
    enhancementType: 'super-resolution' | 'face-enhancement' | 'hybrid',
    options: {
      scale?: number;
      fidelity?: number;
      quality?: 'low' | 'medium' | 'high';
    } = {},
    onProgress?: (completed: number, total: number, result: EnhancementResult) => void
  ): Promise<EnhancementResult[]> {
    const results: EnhancementResult[] = [];
    
    for (let i = 0; i < imageUrls.length; i++) {
      try {
        const result = await this.enhanceImage(imageUrls[i], enhancementType, options);
        results.push(result);
        onProgress?.(i + 1, imageUrls.length, result);
      } catch (error) {
        const errorResult: EnhancementResult = {
          success: false,
          error: error instanceof Error ? error.message : 'Unknown error',
          model: 'unknown',
          inputUrl: imageUrls[i],
        };
        results.push(errorResult);
        onProgress?.(i + 1, imageUrls.length, errorResult);
      }
    }
    
    return results;
  }

  // Validate image URL accessibility
  public async validateImageUrl(imageUrl: string): Promise<boolean> {
    try {
      const response = await fetch(imageUrl, { method: 'HEAD' });
      return response.ok && response.headers.get('content-type')?.startsWith('image/') || false;
    } catch {
      return false;
    }
  }

  // Get service health status
  public async getHealthStatus(): Promise<{
    available: boolean;
    apiKey: boolean;
    modelsLoaded: number;
    lastCheck: Date;
  }> {
    const status = {
      available: this.isAvailable(),
      apiKey: !!env.REPLICATE_API_KEY,
      modelsLoaded: this.models.size,
      lastCheck: new Date(),
    };

    return status;
  }

  // Private helper methods
  private prepareModelInput(request: EnhancementRequest): any {
    const baseInput = {
      image: (request as any).imageBuffer ?? request.imageUrl,
    };

    // Model-specific input preparation
    switch (request.model) {
      case 'real-esrgan':
        return {
          ...baseInput,
          scale: request.options?.scale || 2,
          face_enhance: request.options?.face_enhance || false,
        };
        
      case 'codeformer':
        return {
          ...baseInput,
          codeformer_fidelity: request.options?.codeformer_fidelity || 0.5,
          background_enhance: request.options?.background_enhance || true,
          only_center_face: request.options?.only_center_face || false,
          aligned: request.options?.aligned || false,
        };
        
      case 'gfpgan':
        return {
          ...baseInput,
          version: '1.4',
          scale: request.options?.scale || 2,
        };
        
      default:
        return baseInput;
    }
  }

  private getModelNameFromInput(input: any): string {
    // Try to determine model name from input parameters
    if (input?.codeformer_fidelity !== undefined) return 'codeformer';
    if (input?.face_enhance !== undefined) return 'real-esrgan';
    if (input?.version !== undefined) return 'gfpgan';
    return 'unknown';
  }

}

// Create singleton instance
export const aiService = new AIService();

export default aiService; 