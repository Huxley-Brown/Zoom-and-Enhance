import axios, { AxiosInstance, AxiosRequestConfig, AxiosResponse, AxiosError } from 'axios';

// API Configuration
const API_BASE_URL = process.env.REACT_APP_API_BASE_URL || 'http://localhost:3001/api';
const TIMEOUT = 30000; // 30 seconds

export interface ApiResponse<T = any> {
  success: boolean;
  data?: T;
  error?: {
    code: string;
    message: string;
    details?: any;
  };
}

export interface UploadProgressCallback {
  (progressEvent: ProgressEvent): void;
}

class ApiClient {
  private client: AxiosInstance;
  private metadataCache: Map<string, { expiresAt: number; response: ApiResponse<any> }> = new Map();
  private metadataInFlight: Map<string, Promise<ApiResponse<any>>> = new Map();
  private readonly METADATA_TTL_MS = 5000; // 5s cache

  constructor() {
    this.client = axios.create({
      baseURL: API_BASE_URL,
      timeout: TIMEOUT,
      headers: {
        'Content-Type': 'application/json',
      },
    });

    this.setupInterceptors();
  }

  private setupInterceptors(): void {
    // Request interceptor
    this.client.interceptors.request.use(
      (config) => {
        // Add timestamp to prevent caching
        if (config.method === 'get') {
          config.params = {
            ...config.params,
            _t: Date.now(),
          };
        }

        // Log requests in development
        if (process.env.NODE_ENV === 'development') {
          console.log(`API Request: ${config.method?.toUpperCase()} ${config.url}`);
        }

        return config;
      },
      (error) => {
        console.error('Request interceptor error:', error);
        return Promise.reject(error);
      }
    );

    // Response interceptor
    this.client.interceptors.response.use(
      (response: AxiosResponse) => {
        // Log responses in development
        if (process.env.NODE_ENV === 'development') {
          console.log(`API Response: ${response.status} ${response.config.url}`);
        }

        return response;
      },
      (error: AxiosError) => {
        // Handle common errors
        const errorMessage = this.handleApiError(error);
        console.error('API Error:', errorMessage);

        return Promise.reject(error);
      }
    );
  }

  private handleApiError(error: AxiosError): string {
    if (error.response) {
      // Server responded with error status
      const status = error.response.status;
      const data = error.response.data as any;

      switch (status) {
        case 400:
          return data?.error?.message || 'Bad request';
        case 401:
          return 'Unauthorized access';
        case 403:
          return 'Access forbidden';
        case 404:
          return 'Resource not found';
        case 413:
          return 'File too large';
        case 429:
          return 'Too many requests. Please try again later.';
        case 500:
          return data?.error?.message || 'Internal server error';
        default:
          return data?.error?.message || `Server error (${status})`;
      }
    } else if (error.request) {
      // Request made but no response received
      return 'Network error. Please check your connection.';
    } else {
      // Request setup error
      return error.message || 'Request failed';
    }
  }

  // Generic request method
  private async request<T>(config: AxiosRequestConfig): Promise<ApiResponse<T>> {
    try {
      const response = await this.client.request(config);
      return {
        success: true,
        data: response.data,
      };
    } catch (error) {
      const axiosError = error as AxiosError;
      return {
        success: false,
        error: {
          code: axiosError.code || 'UNKNOWN_ERROR',
          message: this.handleApiError(axiosError),
          details: axiosError.response?.data,
        },
      };
    }
  }

  // GET request
  public async get<T>(url: string, params?: any): Promise<ApiResponse<T>> {
    return this.request<T>({
      method: 'GET',
      url,
      params,
    });
  }

  // POST request
  public async post<T>(url: string, data?: any): Promise<ApiResponse<T>> {
    return this.request<T>({
      method: 'POST',
      url,
      data,
    });
  }

  // PUT request
  public async put<T>(url: string, data?: any): Promise<ApiResponse<T>> {
    return this.request<T>({
      method: 'PUT',
      url,
      data,
    });
  }

  // DELETE request
  public async delete<T>(url: string): Promise<ApiResponse<T>> {
    return this.request<T>({
      method: 'DELETE',
      url,
    });
  }

  // File upload with progress
  public async uploadFile<T>(
    url: string,
    file: File,
    fieldName: string = 'file',
    additionalData?: Record<string, any>,
    onProgress?: UploadProgressCallback
  ): Promise<ApiResponse<T>> {
    const formData = new FormData();
    formData.append(fieldName, file);

    // Add additional data to form
    if (additionalData) {
      Object.keys(additionalData).forEach(key => {
        formData.append(key, additionalData[key]);
      });
    }

    return this.request<T>({
      method: 'POST',
      url,
      data: formData,
      headers: {
        'Content-Type': 'multipart/form-data',
      },
      onUploadProgress: onProgress as any, // Type assertion to fix strict type checking
    });
  }

  // Download file
  public async downloadFile(url: string, filename?: string): Promise<void> {
    try {
      const response = await this.client.get(url, {
        responseType: 'blob',
      });

      // Create download link
      const blob = new Blob([response.data]);
      const downloadUrl = window.URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = downloadUrl;
      link.download = filename || 'download';
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      window.URL.revokeObjectURL(downloadUrl);
    } catch (error) {
      console.error('Download failed:', error);
      throw error;
    }
  }

  // Health check
  public async healthCheck(): Promise<boolean> {
    try {
      const response = await this.get('/health');
      return response.success;
    } catch {
      return false;
    }
  }

  // Update base URL (useful for switching environments)
  public updateBaseURL(newBaseURL: string): void {
    this.client.defaults.baseURL = newBaseURL;
  }

  // Set authentication token
  public setAuthToken(token: string): void {
    this.client.defaults.headers.common['Authorization'] = `Bearer ${token}`;
  }

  // Remove authentication token
  public removeAuthToken(): void {
    delete this.client.defaults.headers.common['Authorization'];
  }

  // Cancel request (returns cancel token)
  public getCancelToken() {
    return axios.CancelToken.source();
  }

  // === BACKEND API METHODS ===

  // File Upload APIs
  public async uploadSingleFile(file: File, onProgress?: UploadProgressCallback): Promise<ApiResponse<any>> {
    return this.uploadFile('/upload/file', file, 'file', undefined, onProgress);
  }

  public async uploadMultipleFiles(files: File[], onProgress?: UploadProgressCallback): Promise<ApiResponse<any>> {
    const formData = new FormData();
    files.forEach(file => {
      formData.append('files', file);
    });

    return this.request({
      method: 'POST',
      url: '/upload/files',
      data: formData,
      headers: {
        'Content-Type': 'multipart/form-data',
      },
      onUploadProgress: onProgress as any,
    });
  }

  // File Management APIs
  public async getFile(fileId: string): Promise<string> {
    // Returns the file URL directly for use in img src
    return `${this.client.defaults.baseURL}/files/${fileId}`;
  }

  public async getFileThumbnail(fileId: string, size: number = 300): Promise<string> {
    return `${this.client.defaults.baseURL}/files/${fileId}/thumbnail?size=${size}`;
  }

  public async getFileMetadata(fileId: string): Promise<ApiResponse<any>> {
    // Serve from cache if fresh
    const cached = this.metadataCache.get(fileId);
    const now = Date.now();
    if (cached && cached.expiresAt > now) {
      return Promise.resolve(cached.response);
    }

    // Deduplicate in-flight requests
    const inFlight = this.metadataInFlight.get(fileId);
    if (inFlight) {
      return inFlight;
    }

    const requestPromise = this.get(`/files/${fileId}/metadata`).then((resp) => {
      // Cache successful responses briefly
      this.metadataCache.set(fileId, { expiresAt: Date.now() + this.METADATA_TTL_MS, response: resp });
      this.metadataInFlight.delete(fileId);
      return resp;
    }).catch((err) => {
      this.metadataInFlight.delete(fileId);
      throw err;
    });

    this.metadataInFlight.set(fileId, requestPromise);
    return requestPromise;
  }

  public async downloadFileById(fileId: string, filename?: string): Promise<void> {
    return this.downloadFile(`/files/${fileId}/download`, filename);
  }

  public async deleteFile(fileId: string): Promise<ApiResponse<any>> {
    return this.delete(`/files/${fileId}`);
  }

  // AI Enhancement APIs
  public async getAvailableModels(): Promise<ApiResponse<any>> {
    return this.get('/enhance/models');
  }

  public async startEnhancement(params: {
    imageId: string;
    enhancementType: 'super-resolution' | 'face-enhancement' | 'hybrid';
    model?: string;
    options?: {
      scale?: number;
      fidelity?: number;
      quality?: 'low' | 'medium' | 'high';
    };
    faceBoxes?: Array<{ x: number; y: number; width: number; height: number }>;
  }): Promise<ApiResponse<any>> {
    return this.post('/enhance/enhance', params);
  }

  public async getEnhancementStatus(jobId: string, imageId?: string): Promise<ApiResponse<any>> {
    const params = imageId ? { imageId } : undefined;
    return this.get(`/enhance/${jobId}/status`, params);
  }

  public async cancelEnhancement(jobId: string): Promise<ApiResponse<any>> {
    return this.delete(`/enhance/${jobId}/cancel`);
  }

  public async cropImage(params: {
    imageId: string;
    selection: {
      x: number;
      y: number;
      width: number;
      height: number;
    };
  }): Promise<ApiResponse<any>> {
    return this.post('/enhance/crop', params);
  }

  public async batchEnhancement(params: {
    imageIds: string[];
    enhancementType: 'super-resolution' | 'face-enhancement' | 'hybrid';
    options?: {
      scale?: number;
      fidelity?: number;
      quality?: 'low' | 'medium' | 'high';
    };
  }): Promise<ApiResponse<any>> {
    return this.post('/enhance/batch', params);
  }

  // Health Check (already exists but moved here for organization)
  public async getSystemHealth(): Promise<ApiResponse<any>> {
    return this.get('/health');
  }

  // Utility method for polling enhancement status
  public async pollEnhancementStatus(
    jobId: string,
    onProgress?: (status: any) => void,
    timeout: number = 300000, // 5 minutes
    interval: number = 2000 // 2 seconds
  ): Promise<any> {
    const startTime = Date.now();
    
    while (Date.now() - startTime < timeout) {
      const response = await this.getEnhancementStatus(jobId);
      
      if (!response.success) {
        throw new Error(response.error?.message || 'Failed to get status');
      }

      const status = response.data;
      onProgress?.(status);

      // Check if job is complete
      if (status.status === 'completed' || status.status === 'failed' || status.status === 'cancelled') {
        return status;
      }

      // Wait before next poll
      await new Promise(resolve => setTimeout(resolve, interval));
    }

    throw new Error('Enhancement job timed out');
  }
}

// Create singleton instance
export const apiClient = new ApiClient();

// Export types and instance
export default apiClient; 