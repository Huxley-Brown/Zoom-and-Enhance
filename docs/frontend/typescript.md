# TypeScript Documentation

## Overview

TypeScript is a superset of JavaScript that compiles to clean JavaScript output. It adds static type definitions to JavaScript, enabling better development tooling, error detection at compile time, and enhanced code maintainability. This documentation covers TypeScript concepts essential for the Zoom and Enhance application.

## Core TypeScript Concepts

### Type Annotations

TypeScript allows you to explicitly specify types for variables, function parameters, and return values.

```typescript
// Basic type annotations
let imageCount: number = 0;
let filename: string = "image.jpg";
let isUploaded: boolean = false;

// Array types
let supportedFormats: string[] = ["jpg", "png", "webp"];
let coordinates: number[] = [100, 200, 300, 400];

// Function types
function processImage(url: string, quality: number): Promise<string> {
  // Implementation
  return Promise.resolve("processed-image.jpg");
}
```

### Interfaces

Interfaces define the structure of objects, providing contracts for data shapes.

```typescript
// Image upload interface
interface ImageUpload {
  id: string;
  filename: string;
  fileSize: number;
  dimensions: {
    width: number;
    height: number;
  };
  format: 'jpeg' | 'png' | 'webp';
  uploadedAt: Date;
}

// Region selection interface
interface CropRegion {
  x: number;
  y: number;
  width: number;
  height: number;
}

// AI enhancement options
interface EnhancementOptions {
  model: string;
  scale: number;
  quality: 'low' | 'medium' | 'high';
  enhanceFaces?: boolean;
  denoiseLevel?: number;
}
```

### Generic Types

Generics allow you to create reusable components that work with multiple types.

```typescript
// Generic API response interface
interface ApiResponse<T> {
  success: boolean;
  data: T;
  error?: string;
  timestamp: string;
}

// Usage with specific types
type ImageUploadResponse = ApiResponse<ImageUpload>;
type EnhancementResponse = ApiResponse<{
  jobId: string;
  status: 'processing' | 'completed' | 'failed';
  result?: string;
}>;

// Generic function for API calls
async function apiCall<T>(
  endpoint: string, 
  data?: any
): Promise<ApiResponse<T>> {
  const response = await fetch(endpoint, {
    method: data ? 'POST' : 'GET',
    headers: { 'Content-Type': 'application/json' },
    body: data ? JSON.stringify(data) : undefined
  });
  
  return response.json();
}

// Usage
const uploadResult = await apiCall<ImageUpload>('/api/upload', formData);
const enhanceResult = await apiCall<{ jobId: string }>('/api/enhance', {
  imageId: 'abc123',
  region: { x: 0, y: 0, width: 100, height: 100 }
});
```

## Advanced TypeScript for Image Processing

### Union Types

Union types allow a value to be one of several types.

```typescript
// Status types
type UploadStatus = 'idle' | 'uploading' | 'success' | 'error';
type ProcessingStatus = 'queued' | 'processing' | 'completed' | 'failed';

// Enhanced union types with discriminated unions
interface IdleState {
  status: 'idle';
}

interface UploadingState {
  status: 'uploading';
  progress: number;
}

interface SuccessState {
  status: 'success';
  imageData: ImageUpload;
}

interface ErrorState {
  status: 'error';
  error: string;
}

type UploadState = IdleState | UploadingState | SuccessState | ErrorState;

// Type guard functions
function isUploadingState(state: UploadState): state is UploadingState {
  return state.status === 'uploading';
}

function isSuccessState(state: UploadState): state is SuccessState {
  return state.status === 'success';
}

// Usage with type narrowing
function handleUploadState(state: UploadState) {
  switch (state.status) {
    case 'idle':
      // TypeScript knows this is IdleState
      break;
    case 'uploading':
      // TypeScript knows this is UploadingState
      console.log(`Upload progress: ${state.progress}%`);
      break;
    case 'success':
      // TypeScript knows this is SuccessState
      console.log(`Uploaded: ${state.imageData.filename}`);
      break;
    case 'error':
      // TypeScript knows this is ErrorState
      console.error(`Upload failed: ${state.error}`);
      break;
  }
}
```

### Utility Types

TypeScript provides built-in utility types for common transformations.

```typescript
// Original interface
interface ImageProcessor {
  id: string;
  name: string;
  processImage: (data: ArrayBuffer) => Promise<ArrayBuffer>;
  enhanceRegion: (region: CropRegion, options: EnhancementOptions) => Promise<string>;
  isAvailable: boolean;
  lastUsed?: Date;
}

// Partial - makes all properties optional
type PartialImageProcessor = Partial<ImageProcessor>;

// Pick - selects specific properties
type ImageProcessorInfo = Pick<ImageProcessor, 'id' | 'name' | 'isAvailable'>;

// Omit - excludes specific properties
type ImageProcessorWithoutMethods = Omit<ImageProcessor, 'processImage' | 'enhanceRegion'>;

// Required - makes all properties required
type RequiredImageProcessor = Required<ImageProcessor>;

// Record - creates an object type with specific key-value types
type ProcessorRegistry = Record<string, ImageProcessor>;

// Example usage
const processors: ProcessorRegistry = {
  'replicate': {
    id: 'replicate',
    name: 'Replicate AI',
    processImage: async (data) => data,
    enhanceRegion: async (region, options) => 'enhanced-url',
    isAvailable: true,
    lastUsed: new Date()
  }
};

// Function that accepts partial updates
function updateProcessor(
  id: string, 
  updates: PartialImageProcessor
): ImageProcessor {
  const existing = processors[id];
  return { ...existing, ...updates };
}
```

### Conditional Types

Advanced type manipulation based on conditions.

```typescript
// Conditional type for API responses
type ApiResult<T> = T extends string 
  ? { url: T; type: 'url' }
  : T extends ArrayBuffer
  ? { data: T; type: 'buffer' }
  : { value: T; type: 'unknown' };

// Mapped types with conditions
type OptionalExcept<T, K extends keyof T> = Partial<T> & Pick<T, K>;

// Usage: Make all properties optional except 'id'
type PartialImageUpload = OptionalExcept<ImageUpload, 'id'>;

// Extract function parameters
type Parameters<T> = T extends (...args: infer P) => any ? P : never;
type ProcessImageParams = Parameters<ImageProcessor['processImage']>;

// Extract return type
type ReturnType<T> = T extends (...args: any[]) => infer R ? R : any;
type ProcessImageReturn = ReturnType<ImageProcessor['processImage']>;
```

## TypeScript with React Components

### Typed React Props

```typescript
import React from 'react';

// Component props interface
interface ImageViewerProps {
  imageUrl: string;
  width?: number;
  height?: number;
  onRegionSelect?: (region: CropRegion) => void;
  onZoomChange?: (zoom: number) => void;
  allowSelection?: boolean;
  initialZoom?: number;
}

// Functional component with typed props
const ImageViewer: React.FC<ImageViewerProps> = ({
  imageUrl,
  width = 800,
  height = 600,
  onRegionSelect,
  onZoomChange,
  allowSelection = true,
  initialZoom = 1
}) => {
  const [zoom, setZoom] = React.useState<number>(initialZoom);
  const [selection, setSelection] = React.useState<CropRegion | null>(null);

  const handleZoomChange = (newZoom: number) => {
    setZoom(newZoom);
    onZoomChange?.(newZoom);
  };

  const handleRegionSelect = (region: CropRegion) => {
    setSelection(region);
    onRegionSelect?.(region);
  };

  return (
    <div style={{ width, height }}>
      <img 
        src={imageUrl} 
        alt="Image for processing"
        style={{ 
          transform: `scale(${zoom})`,
          cursor: allowSelection ? 'crosshair' : 'default'
        }}
      />
      {/* Region selection UI */}
    </div>
  );
};

// Usage
<ImageViewer
  imageUrl="/api/images/123"
  onRegionSelect={(region) => console.log('Selected:', region)}
  onZoomChange={(zoom) => console.log('Zoom:', zoom)}
/>
```

### Custom Hooks with TypeScript

```typescript
import React from 'react';

// Hook state interface
interface UseImageUploadState {
  isUploading: boolean;
  progress: number;
  error: string | null;
  uploadedImage: ImageUpload | null;
}

// Hook return type
interface UseImageUploadReturn extends UseImageUploadState {
  uploadImage: (file: File) => Promise<ImageUpload>;
  reset: () => void;
}

// Custom hook with TypeScript
function useImageUpload(): UseImageUploadReturn {
  const [state, setState] = React.useState<UseImageUploadState>({
    isUploading: false,
    progress: 0,
    error: null,
    uploadedImage: null
  });

  const uploadImage = React.useCallback(async (file: File): Promise<ImageUpload> => {
    setState(prev => ({ ...prev, isUploading: true, error: null }));

    try {
      const formData = new FormData();
      formData.append('image', file);

      const response = await fetch('/api/upload', {
        method: 'POST',
        body: formData
      });

      if (!response.ok) {
        throw new Error(`Upload failed: ${response.statusText}`);
      }

      const result: ApiResponse<ImageUpload> = await response.json();
      
      if (!result.success) {
        throw new Error(result.error || 'Upload failed');
      }

      setState(prev => ({
        ...prev,
        isUploading: false,
        uploadedImage: result.data
      }));

      return result.data;
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      setState(prev => ({
        ...prev,
        isUploading: false,
        error: errorMessage
      }));
      throw error;
    }
  }, []);

  const reset = React.useCallback(() => {
    setState({
      isUploading: false,
      progress: 0,
      error: null,
      uploadedImage: null
    });
  }, []);

  return {
    ...state,
    uploadImage,
    reset
  };
}

// Usage in component
function UploadComponent() {
  const { isUploading, error, uploadedImage, uploadImage } = useImageUpload();

  const handleFileSelect = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (file) {
      try {
        await uploadImage(file);
      } catch (error) {
        console.error('Upload failed:', error);
      }
    }
  };

  return (
    <div>
      <input type="file" onChange={handleFileSelect} disabled={isUploading} />
      {error && <div className="error">{error}</div>}
      {uploadedImage && <div>Uploaded: {uploadedImage.filename}</div>}
    </div>
  );
}
```

## API Integration Types

### HTTP Client Types

```typescript
// HTTP method types
type HttpMethod = 'GET' | 'POST' | 'PUT' | 'DELETE' | 'PATCH';

// Request configuration
interface RequestConfig {
  method?: HttpMethod;
  headers?: Record<string, string>;
  body?: any;
  timeout?: number;
}

// Generic API client
class ApiClient {
  private baseUrl: string;
  private defaultHeaders: Record<string, string>;

  constructor(baseUrl: string, defaultHeaders: Record<string, string> = {}) {
    this.baseUrl = baseUrl;
    this.defaultHeaders = defaultHeaders;
  }

  async request<T>(
    endpoint: string, 
    config: RequestConfig = {}
  ): Promise<ApiResponse<T>> {
    const url = `${this.baseUrl}${endpoint}`;
    const response = await fetch(url, {
      ...config,
      headers: {
        ...this.defaultHeaders,
        ...config.headers
      },
      body: config.body ? JSON.stringify(config.body) : undefined
    });

    if (!response.ok) {
      throw new Error(`HTTP ${response.status}: ${response.statusText}`);
    }

    return response.json();
  }

  // Specific methods
  async get<T>(endpoint: string): Promise<ApiResponse<T>> {
    return this.request<T>(endpoint, { method: 'GET' });
  }

  async post<T>(endpoint: string, data: any): Promise<ApiResponse<T>> {
    return this.request<T>(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: data
    });
  }
}

// Usage
const apiClient = new ApiClient('/api');

// Type-safe API calls
const imageData = await apiClient.get<ImageUpload>('/images/123');
const enhanceResult = await apiClient.post<{ jobId: string }>('/enhance', {
  imageId: '123',
  options: { scale: 2, quality: 'high' }
});
```

### AI Service Integration Types

```typescript
// AI Provider interface
interface AIProvider {
  name: string;
  models: string[];
  enhance(request: EnhanceRequest): Promise<EnhanceResponse>;
  getJobStatus(jobId: string): Promise<JobStatus>;
  cancelJob(jobId: string): Promise<boolean>;
}

// Enhancement request
interface EnhanceRequest {
  imageData: string | ArrayBuffer;
  model: string;
  options: EnhancementOptions;
}

// Enhancement response
interface EnhanceResponse {
  jobId: string;
  status: ProcessingStatus;
  estimatedTime?: number;
  result?: {
    imageUrl: string;
    metadata: Record<string, any>;
  };
}

// Job status
interface JobStatus {
  jobId: string;
  status: ProcessingStatus;
  progress: number;
  error?: string;
  result?: {
    imageUrl: string;
    processingTime: number;
    metadata: Record<string, any>;
  };
}

// Replicate provider implementation
class ReplicateProvider implements AIProvider {
  name = 'Replicate';
  models = ['real-esrgan', 'gfpgan', 'swinir'];
  
  private apiKey: string;
  private baseUrl = 'https://api.replicate.com/v1';

  constructor(apiKey: string) {
    this.apiKey = apiKey;
  }

  async enhance(request: EnhanceRequest): Promise<EnhanceResponse> {
    const response = await fetch(`${this.baseUrl}/predictions`, {
      method: 'POST',
      headers: {
        'Authorization': `Token ${this.apiKey}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        version: this.getModelVersion(request.model),
        input: {
          image: request.imageData,
          scale: request.options.scale
        }
      })
    });

    if (!response.ok) {
      throw new Error(`Replicate API error: ${response.statusText}`);
    }

    const data = await response.json();
    
    return {
      jobId: data.id,
      status: this.mapStatus(data.status),
      estimatedTime: 30
    };
  }

  async getJobStatus(jobId: string): Promise<JobStatus> {
    const response = await fetch(`${this.baseUrl}/predictions/${jobId}`, {
      headers: {
        'Authorization': `Token ${this.apiKey}`
      }
    });

    const data = await response.json();
    
    return {
      jobId,
      status: this.mapStatus(data.status),
      progress: this.calculateProgress(data.status),
      result: data.output ? {
        imageUrl: data.output,
        processingTime: data.metrics?.total_time || 0,
        metadata: data.metrics || {}
      } : undefined
    };
  }

  async cancelJob(jobId: string): Promise<boolean> {
    const response = await fetch(`${this.baseUrl}/predictions/${jobId}/cancel`, {
      method: 'POST',
      headers: {
        'Authorization': `Token ${this.apiKey}`
      }
    });

    return response.ok;
  }

  private getModelVersion(model: string): string {
    const versions: Record<string, string> = {
      'real-esrgan': 'version-id-1',
      'gfpgan': 'version-id-2',
      'swinir': 'version-id-3'
    };
    return versions[model] || versions['real-esrgan'];
  }

  private mapStatus(replicateStatus: string): ProcessingStatus {
    const statusMap: Record<string, ProcessingStatus> = {
      'starting': 'queued',
      'processing': 'processing',
      'succeeded': 'completed',
      'failed': 'failed',
      'canceled': 'failed'
    };
    return statusMap[replicateStatus] || 'queued';
  }

  private calculateProgress(status: string): number {
    const progressMap: Record<string, number> = {
      'starting': 10,
      'processing': 50,
      'succeeded': 100,
      'failed': 0,
      'canceled': 0
    };
    return progressMap[status] || 0;
  }
}
```

## Error Handling with TypeScript

### Custom Error Classes

```typescript
// Base error class
abstract class AppError extends Error {
  abstract readonly code: string;
  abstract readonly statusCode: number;
  
  constructor(message: string, public readonly context?: Record<string, any>) {
    super(message);
    this.name = this.constructor.name;
  }
}

// Specific error types
class ValidationError extends AppError {
  readonly code = 'VALIDATION_ERROR';
  readonly statusCode = 400;
}

class UploadError extends AppError {
  readonly code = 'UPLOAD_ERROR';
  readonly statusCode = 400;
}

class ProcessingError extends AppError {
  readonly code = 'PROCESSING_ERROR';
  readonly statusCode = 500;
}

class AIServiceError extends AppError {
  readonly code = 'AI_SERVICE_ERROR';
  readonly statusCode = 502;
}

// Error handling utility
type ErrorHandler<T> = (error: AppError) => T;

class ErrorHandlerRegistry {
  private handlers = new Map<string, ErrorHandler<any>>();

  register<T>(errorCode: string, handler: ErrorHandler<T>) {
    this.handlers.set(errorCode, handler);
  }

  handle<T>(error: AppError): T {
    const handler = this.handlers.get(error.code);
    if (handler) {
      return handler(error);
    }
    throw error; // Re-throw if no handler found
  }
}

// Usage
const errorHandler = new ErrorHandlerRegistry();

errorHandler.register('UPLOAD_ERROR', (error) => ({
  message: 'Upload failed. Please try again.',
  canRetry: true
}));

errorHandler.register('AI_SERVICE_ERROR', (error) => ({
  message: 'Enhancement service is currently unavailable.',
  canRetry: true,
  retryAfter: 30000
}));

// Result type for operations that can fail
type Result<T, E = AppError> = 
  | { success: true; data: T }
  | { success: false; error: E };

// Utility function to create results
function createSuccess<T>(data: T): Result<T> {
  return { success: true, data };
}

function createFailure<E>(error: E): Result<never, E> {
  return { success: false, error };
}

// Safe API wrapper
async function safeApiCall<T>(
  operation: () => Promise<T>
): Promise<Result<T>> {
  try {
    const data = await operation();
    return createSuccess(data);
  } catch (error) {
    if (error instanceof AppError) {
      return createFailure(error);
    }
    return createFailure(new ProcessingError(
      error instanceof Error ? error.message : 'Unknown error'
    ));
  }
}

// Usage
const uploadResult = await safeApiCall(() => 
  apiClient.post<ImageUpload>('/upload', formData)
);

if (uploadResult.success) {
  console.log('Upload successful:', uploadResult.data);
} else {
  console.error('Upload failed:', uploadResult.error.message);
}
```

## Configuration and Environment Types

```typescript
// Environment configuration
interface AppConfig {
  port: number;
  nodeEnv: 'development' | 'production' | 'test';
  cors: {
    origin: string;
    credentials: boolean;
  };
  upload: {
    maxFileSize: number;
    allowedFormats: string[];
    tempDir: string;
  };
  ai: {
    providers: {
      replicate?: {
        apiKey: string;
        enabled: boolean;
      };
      stability?: {
        apiKey: string;
        enabled: boolean;
      };
    };
    defaultProvider: string;
    timeout: number;
  };
}

// Configuration loader with validation
function loadConfig(): AppConfig {
  const config: AppConfig = {
    port: parseInt(process.env.PORT || '3001'),
    nodeEnv: (process.env.NODE_ENV as AppConfig['nodeEnv']) || 'development',
    cors: {
      origin: process.env.CORS_ORIGIN || 'http://localhost:3000',
      credentials: true
    },
    upload: {
      maxFileSize: parseInt(process.env.MAX_FILE_SIZE || '10485760'),
      allowedFormats: ['image/jpeg', 'image/png', 'image/webp'],
      tempDir: process.env.TEMP_DIR || './temp'
    },
    ai: {
      providers: {
        replicate: process.env.REPLICATE_API_KEY ? {
          apiKey: process.env.REPLICATE_API_KEY,
          enabled: true
        } : undefined,
        stability: process.env.STABILITY_API_KEY ? {
          apiKey: process.env.STABILITY_API_KEY,
          enabled: true
        } : undefined
      },
      defaultProvider: process.env.DEFAULT_AI_PROVIDER || 'replicate',
      timeout: parseInt(process.env.AI_TIMEOUT || '30000')
    }
  };

  // Validation
  if (!config.ai.providers.replicate && !config.ai.providers.stability) {
    throw new ValidationError('At least one AI provider must be configured');
  }

  return config;
}
```

## Best Practices for TypeScript in Image Processing

### 1. Type Safety for File Operations

```typescript
// File validation types
type SupportedImageFormat = 'image/jpeg' | 'image/png' | 'image/webp';

interface FileValidationResult {
  isValid: boolean;
  error?: string;
  metadata?: {
    format: SupportedImageFormat;
    dimensions: { width: number; height: number };
    fileSize: number;
  };
}

function validateImageFile(file: File): FileValidationResult {
  if (!file.type.startsWith('image/')) {
    return { isValid: false, error: 'File must be an image' };
  }

  if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
    return { isValid: false, error: 'Unsupported image format' };
  }

  if (file.size > 10 * 1024 * 1024) {
    return { isValid: false, error: 'File size exceeds 10MB limit' };
  }

  return { isValid: true };
}
```

### 2. Type-Safe State Management

```typescript
// Redux-style action types
interface SetImageAction {
  type: 'SET_IMAGE';
  payload: ImageUpload;
}

interface SetCropRegionAction {
  type: 'SET_CROP_REGION';
  payload: CropRegion;
}

interface StartEnhancementAction {
  type: 'START_ENHANCEMENT';
  payload: { jobId: string };
}

interface CompleteEnhancementAction {
  type: 'COMPLETE_ENHANCEMENT';
  payload: { jobId: string; result: string };
}

type AppAction = 
  | SetImageAction 
  | SetCropRegionAction 
  | StartEnhancementAction 
  | CompleteEnhancementAction;

interface AppState {
  selectedImage: ImageUpload | null;
  cropRegion: CropRegion | null;
  enhancements: Record<string, {
    status: ProcessingStatus;
    result?: string;
  }>;
}

function appReducer(state: AppState, action: AppAction): AppState {
  switch (action.type) {
    case 'SET_IMAGE':
      return {
        ...state,
        selectedImage: action.payload,
        cropRegion: null // Reset crop when new image is selected
      };
    case 'SET_CROP_REGION':
      return {
        ...state,
        cropRegion: action.payload
      };
    case 'START_ENHANCEMENT':
      return {
        ...state,
        enhancements: {
          ...state.enhancements,
          [action.payload.jobId]: { status: 'processing' }
        }
      };
    case 'COMPLETE_ENHANCEMENT':
      return {
        ...state,
        enhancements: {
          ...state.enhancements,
          [action.payload.jobId]: {
            status: 'completed',
            result: action.payload.result
          }
        }
      };
    default:
      return state;
  }
}
```

### 3. Type Guards and Assertions

```typescript
// Type guards for runtime type checking
function isImageUpload(value: any): value is ImageUpload {
  return (
    typeof value === 'object' &&
    value !== null &&
    typeof value.id === 'string' &&
    typeof value.filename === 'string' &&
    typeof value.fileSize === 'number' &&
    typeof value.dimensions === 'object' &&
    typeof value.dimensions.width === 'number' &&
    typeof value.dimensions.height === 'number'
  );
}

function isCropRegion(value: any): value is CropRegion {
  return (
    typeof value === 'object' &&
    value !== null &&
    typeof value.x === 'number' &&
    typeof value.y === 'number' &&
    typeof value.width === 'number' &&
    typeof value.height === 'number'
  );
}

// Usage with type narrowing
function processApiResponse(response: any) {
  if (isImageUpload(response.data)) {
    // TypeScript knows response.data is ImageUpload
    console.log(`Image: ${response.data.filename}`);
  }
}
```

## Key Takeaways for Zoom and Enhance Application

1. **Use interfaces for data contracts**: Define clear interfaces for API responses, component props, and state shapes
2. **Leverage union types**: Use discriminated unions for state management and status tracking
3. **Generic functions**: Create reusable, type-safe functions for API calls and data processing
4. **Error handling**: Use custom error classes and Result types for robust error handling
5. **Type guards**: Implement runtime type checking for external data
6. **Utility types**: Use Partial, Pick, Omit for flexible data transformations
7. **Configuration types**: Type your environment configuration for better development experience

TypeScript will provide excellent developer experience, catch errors early, and make the codebase more maintainable as the Zoom and Enhance application grows in complexity. 