import apiClient, { ApiResponse, UploadProgressCallback } from './apiClient';

// Types for image operations
export interface ImageUploadResponse {
  imageId: string;
  sessionId: string;
  filename: string;
  dimensions: {
    width: number;
    height: number;
  };
  fileSize: number;
  format: string;
  url: string;
}

export interface CropRequest {
  imageId: string;
  selection: {
    x: number;
    y: number;
    width: number;
    height: number;
  };
  format?: string;
}

export interface CropResponse {
  croppedImageId: string;
  url: string;
  dimensions: {
    width: number;
    height: number;
  };
}

export interface EnhanceRequest {
  imageId: string;
  enhancementType: 'super-resolution' | 'face-enhancement' | 'hybrid';
  model?: string;
  options?: {
    scale?: number;
    quality?: 'low' | 'medium' | 'high';
    fidelity?: number;
  };
}

export interface EnhanceResponse {
  jobId: string;
  status: 'processing' | 'completed' | 'failed';
  estimatedTime?: number;
  result?: {
    enhancedImageId: string;
    url: string;
    processingTime: number;
    model: string;
  };
}

export interface SessionResponse {
  sessionId: string;
  createdAt: string;
  images: Array<{
    imageId: string;
    filename: string;
    uploadedAt: string;
    enhancements: Array<{
      jobId: string;
      type: string;
      status: string;
    }>;
  }>;
}

class ImageService {
  // Upload image
  public async uploadImage(
    file: File,
    sessionId?: string,
    onProgress?: UploadProgressCallback
  ): Promise<ApiResponse<ImageUploadResponse>> {
    const additionalData = sessionId ? { sessionId } : undefined;
    
    return apiClient.uploadFile<ImageUploadResponse>(
      '/upload',
      file,
      'file',
      additionalData,
      onProgress
    );
  }

  // Get image by ID
  public async getImage(imageId: string): Promise<string> {
    return `${apiClient['client'].defaults.baseURL}/images/${imageId}`;
  }

  // Crop image
  public async cropImage(cropRequest: CropRequest): Promise<ApiResponse<CropResponse>> {
    return apiClient.post<CropResponse>('/crop', cropRequest);
  }

  // Start enhancement
  public async enhanceImage(enhanceRequest: EnhanceRequest): Promise<ApiResponse<EnhanceResponse>> {
    return apiClient.post<EnhanceResponse>('/enhance', enhanceRequest);
  }

  // Check enhancement status
  public async getEnhancementStatus(jobId: string): Promise<ApiResponse<EnhanceResponse>> {
    return apiClient.get<EnhanceResponse>(`/enhance/${jobId}/status`);
  }

  // Poll enhancement status until completion
  public async pollEnhancementStatus(
    jobId: string,
    onProgress?: (status: EnhanceResponse) => void,
    interval: number = 2000,
    maxAttempts: number = 150 // 5 minutes max
  ): Promise<ApiResponse<EnhanceResponse>> {
    let attempts = 0;

    return new Promise((resolve) => {
      const poll = async () => {
        attempts++;
        
        if (attempts > maxAttempts) {
          resolve({
            success: false,
            error: {
              code: 'TIMEOUT',
              message: 'Enhancement polling timed out',
            },
          });
          return;
        }

        const response = await this.getEnhancementStatus(jobId);
        
        if (!response.success) {
          resolve(response);
          return;
        }

        const status = response.data!;
        onProgress?.(status);

        if (status.status === 'completed' || status.status === 'failed') {
          resolve(response);
          return;
        }

        // Continue polling
        setTimeout(poll, interval);
      };

      poll();
    });
  }

  // Get session information
  public async getSession(sessionId: string): Promise<ApiResponse<SessionResponse>> {
    return apiClient.get<SessionResponse>(`/session/${sessionId}`);
  }

  // Download enhanced image
  public async downloadImage(imageId: string, filename?: string): Promise<void> {
    const imageUrl = `/images/${imageId}`;
    return apiClient.downloadFile(imageUrl, filename);
  }

  // Batch upload multiple images
  public async uploadMultipleImages(
    files: File[],
    sessionId?: string,
    onProgress?: (fileIndex: number, progress: ProgressEvent) => void
  ): Promise<ApiResponse<ImageUploadResponse>[]> {
    const uploadPromises = files.map((file, index) => {
      const progressCallback = onProgress 
        ? (progress: ProgressEvent) => onProgress(index, progress)
        : undefined;
      
      return this.uploadImage(file, sessionId, progressCallback);
    });

    return Promise.all(uploadPromises);
  }

  // Get image metadata
  public async getImageMetadata(imageId: string): Promise<ApiResponse<any>> {
    return apiClient.get(`/images/${imageId}/metadata`);
  }

  // Delete image
  public async deleteImage(imageId: string): Promise<ApiResponse<void>> {
    return apiClient.delete(`/images/${imageId}`);
  }

  // Cancel enhancement job
  public async cancelEnhancement(jobId: string): Promise<ApiResponse<void>> {
    return apiClient.delete(`/enhance/${jobId}`);
  }

  // Get supported enhancement models
  public async getSupportedModels(): Promise<ApiResponse<any>> {
    return apiClient.get('/models');
  }

  // Health check for image service
  public async healthCheck(): Promise<boolean> {
    return apiClient.healthCheck();
  }
}

// Create singleton instance
export const imageService = new ImageService();

export default imageService; 