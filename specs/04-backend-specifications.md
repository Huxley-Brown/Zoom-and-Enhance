# Backend Specifications: Zoom and Enhance Application

## API Design

### Base Configuration
- **Base URL**: `http://localhost:3001/api`
- **Content-Type**: `application/json` (except file uploads)
- **CORS**: Enabled for localhost:3000 (frontend)
- **Rate Limiting**: 100 requests per minute per IP

### Authentication
- Session-based for localhost usage
- No complex auth required for initial version
- Optional API key for AI services

## API Endpoints

### 1. File Upload Endpoints

#### POST `/api/upload`
**Purpose**: Upload image file for processing

**Request**:
```
Content-Type: multipart/form-data
Body: {
  file: <image file>,
  sessionId?: string
}
```

**Response**:
```json
{
  "success": true,
  "data": {
    "imageId": "uuid-v4",
    "sessionId": "uuid-v4",
    "filename": "original_name.jpg",
    "dimensions": {
      "width": 1920,
      "height": 1080
    },
    "fileSize": 2048576,
    "format": "jpeg",
    "url": "/api/images/uuid-v4"
  }
}
```

**Error Response**:
```json
{
  "success": false,
  "error": {
    "code": "FILE_TOO_LARGE",
    "message": "File size exceeds 10MB limit",
    "details": {
      "maxSize": 10485760,
      "receivedSize": 15728640
    }
  }
}
```

#### GET `/api/images/:imageId`
**Purpose**: Retrieve uploaded image

**Response**: Binary image data with appropriate headers

### 2. Image Processing Endpoints

#### POST `/api/crop`
**Purpose**: Crop selected region from uploaded image

**Request**:
```json
{
  "imageId": "uuid-v4",
  "selection": {
    "x": 100,
    "y": 150,
    "width": 256,
    "height": 256
  },
  "format": "png"
}
```

**Response**:
```json
{
  "success": true,
  "data": {
    "croppedImageId": "uuid-v4",
    "url": "/api/images/uuid-v4",
    "dimensions": {
      "width": 256,
      "height": 256
    }
  }
}
```

### 3. AI Enhancement Endpoints

#### POST `/api/enhance`
**Purpose**: Send cropped image to AI service for enhancement

**Request**:
```json
{
  "imageId": "uuid-v4",
  "enhancementType": "super-resolution",
  "model": "esrgan-v1",
  "options": {
    "scale": 2,
    "quality": "high"
  }
}
```

**Response**:
```json
{
  "success": true,
  "data": {
    "jobId": "uuid-v4",
    "status": "processing",
    "estimatedTime": 30
  }
}
```

#### GET `/api/enhance/:jobId/status`
**Purpose**: Check enhancement job status

**Response**:
```json
{
  "success": true,
  "data": {
    "jobId": "uuid-v4",
    "status": "completed",
    "progress": 100,
    "result": {
      "enhancedImageId": "uuid-v4",
      "url": "/api/images/uuid-v4",
      "processingTime": 25.3,
      "model": "esrgan-v1"
    }
  }
}
```

### 4. Session Management Endpoints

#### GET `/api/session/:sessionId`
**Purpose**: Retrieve session information and image history

**Response**:
```json
{
  "success": true,
  "data": {
    "sessionId": "uuid-v4",
    "createdAt": "2024-01-01T00:00:00Z",
    "images": [
      {
        "imageId": "uuid-v4",
        "filename": "image.jpg",
        "uploadedAt": "2024-01-01T00:00:00Z",
        "enhancements": [
          {
            "jobId": "uuid-v4",
            "type": "super-resolution",
            "status": "completed"
          }
        ]
      }
    ]
  }
}
```

## Image Processing Service

### File Storage Structure
```
uploads/
├── sessions/
│   └── [sessionId]/
│       ├── original/
│       │   └── [imageId].jpg
│       ├── cropped/
│       │   └── [croppedId].png
│       └── enhanced/
│           └── [enhancedId].png
└── temp/
    └── [processing files]
```

### Image Processing Pipeline

#### 1. Upload Processing
- File validation (type, size, format)
- Image metadata extraction
- Thumbnail generation (optional)
- Virus scanning (optional)
- Store in session directory

#### 2. Crop Processing
- Validate crop coordinates
- Extract region using Sharp.js
- Convert to optimal format
- Cache cropped result

#### 3. Enhancement Processing
- Queue job for AI processing
- Send to configured AI service
- Monitor processing status
- Handle retries and errors
- Store enhanced result

### Image Processing Utils

#### Sharp.js Operations
```typescript
interface ImageProcessor {
  crop(input: Buffer, selection: CropSelection): Promise<Buffer>;
  resize(input: Buffer, dimensions: Dimensions): Promise<Buffer>;
  compress(input: Buffer, quality: number): Promise<Buffer>;
  getMetadata(input: Buffer): Promise<ImageMetadata>;
  convertFormat(input: Buffer, format: string): Promise<Buffer>;
}
```

#### Format Support
- **Input**: JPEG, PNG, WebP, TIFF, BMP
- **Processing**: PNG (lossless), JPEG (lossy)
- **Output**: PNG (default), JPEG (optional)

## AI Integration Service

### Provider Interface
```typescript
interface AIProvider {
  name: string;
  models: string[];
  enhance(imageBuffer: Buffer, options: EnhanceOptions): Promise<EnhanceResult>;
  checkStatus(jobId: string): Promise<JobStatus>;
  cancelJob(jobId: string): Promise<void>;
}
```

### Supported Providers

#### 1. Replicate.com
- Models: Real-ESRGAN, GFPGAN, Stable Diffusion
- API-based processing
- Webhook support for status updates

#### 2. Stability AI
- Models: Stable Diffusion variants
- REST API integration
- Credit-based billing

#### 3. RunPod (Future)
- Custom model hosting
- Serverless GPU processing
- Cost-effective scaling

### Job Queue System
- In-memory queue for localhost
- Redis-based queue for production
- Job priorities and retries
- Progress tracking
- Timeout handling

## Session Management

### Session Lifecycle
1. **Creation**: On first image upload
2. **Active**: During user interaction
3. **Idle**: No activity for 1 hour
4. **Cleanup**: Remove files after 24 hours

### Session Storage
```typescript
interface Session {
  id: string;
  createdAt: Date;
  lastActivity: Date;
  images: UploadedImage[];
  jobs: EnhancementJob[];
  settings: UserSettings;
}
```

### Cleanup Service
- Automatic file cleanup after expiration
- Configurable retention periods
- Safe deletion with logging
- Storage usage monitoring

## Error Handling

### Error Categories
1. **Validation Errors**: Invalid input data
2. **Processing Errors**: Image manipulation failures
3. **AI Service Errors**: External API failures
4. **System Errors**: Server/storage issues

### Error Response Format
```typescript
interface ErrorResponse {
  success: false;
  error: {
    code: string;
    message: string;
    details?: any;
    timestamp: string;
    requestId: string;
  };
}
```

### Retry Logic
- Exponential backoff for AI service calls
- Circuit breaker pattern for failing services
- Graceful degradation options
- User notification for persistent failures

## Security Measures

### File Upload Security
- File type validation (magic number check)
- Size limits (10MB default)
- Filename sanitization
- Virus scanning integration point
- Memory usage limits

### API Security
- Input validation and sanitization
- Rate limiting per endpoint
- CORS configuration
- Request size limits
- Timeout controls

### Data Protection
- Temporary file storage only
- Automatic cleanup schedules
- No persistent user data
- Secure file permissions
- Path traversal prevention

## Performance Optimization

### Image Processing
- Stream-based operations for large files
- Memory-efficient Sharp.js usage
- Background processing for AI jobs
- Progressive image loading
- Compression optimization

### Caching Strategy
- Image metadata caching
- Processed result caching
- AI provider response caching
- ETags for client caching

### Resource Management
- Memory usage monitoring
- CPU usage limits
- Concurrent job limits
- Disk space monitoring
- Process cleanup

## Configuration Management

### Environment Variables
```bash
# Server Configuration
PORT=3001
NODE_ENV=development
CORS_ORIGIN=http://localhost:3000

# Storage Configuration
UPLOAD_DIR=./uploads
MAX_FILE_SIZE=10485760
SESSION_TIMEOUT=86400000

# AI Service Configuration
REPLICATE_API_KEY=your_api_key
STABILITY_API_KEY=your_api_key
DEFAULT_AI_PROVIDER=replicate

# Performance Settings
MAX_CONCURRENT_JOBS=3
IMAGE_QUALITY=85
CLEANUP_INTERVAL=3600000
```

### Runtime Configuration
- Model selection per enhancement type
- Quality vs speed trade-offs
- Provider failover options
- Processing timeouts
- Resource limits

## Monitoring and Logging

### Metrics to Track
- Upload success/failure rates
- Processing times per operation
- AI service response times
- Memory and CPU usage
- Error rates by category

### Logging Strategy
- Structured JSON logging
- Request/response logging
- Error stack traces
- Performance metrics
- User activity tracking

### Health Checks
- `/api/health` endpoint
- AI service connectivity
- Storage availability
- Memory usage status
- Queue processing status 