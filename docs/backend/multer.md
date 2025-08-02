# Multer File Upload Documentation

## Overview

Multer is a Node.js middleware for handling `multipart/form-data`, primarily used for uploading files. In our zoom-and-enhance application, Multer handles image uploads with comprehensive validation, security features, and optimization for large image files.

## Installation and Setup

### Basic Installation
```bash
npm install multer
npm install multer-s3 aws-sdk  # For cloud storage (optional)
npm install sharp  # For image processing
```

### Dependencies
```json
{
  "multer": "^1.4.5",
  "sharp": "^0.32.0",
  "mime-types": "^2.1.35",
  "path": "^0.12.7",
  "crypto": "^1.0.1"
}
```

## Basic Configuration

### Simple File Upload Setup
```javascript
// config/multer.js
const multer = require('multer');
const path = require('path');
const crypto = require('crypto');

// Memory storage for processing
const memoryStorage = multer.memoryStorage();

// Disk storage for local development
const diskStorage = multer.diskStorage({
    destination: function (req, file, cb) {
        const uploadPath = process.env.NODE_ENV === 'production' 
            ? '/var/uploads/images' 
            : './uploads/images';
        cb(null, uploadPath);
    },
    filename: function (req, file, cb) {
        // Generate unique filename
        const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
        const fileExtension = path.extname(file.originalname);
        cb(null, `image-${uniqueSuffix}${fileExtension}`);
    }
});

// File filter for images only
const imageFilter = (req, file, cb) => {
    const allowedMimes = [
        'image/jpeg',
        'image/jpg', 
        'image/png',
        'image/webp',
        'image/tiff'
    ];
    
    if (allowedMimes.includes(file.mimetype)) {
        cb(null, true);
    } else {
        cb(new Error('Only image files are allowed!'), false);
    }
};

// Basic upload configuration
const upload = multer({
    storage: process.env.NODE_ENV === 'production' ? memoryStorage : diskStorage,
    fileFilter: imageFilter,
    limits: {
        fileSize: 50 * 1024 * 1024, // 50MB limit
        files: 1 // Single file upload
    }
});

module.exports = upload;
```

## Advanced Configuration for Image Enhancement

### Enhanced Upload Middleware
```javascript
// middleware/imageUpload.js
const multer = require('multer');
const sharp = require('sharp');
const path = require('path');
const fs = require('fs').promises;

class ImageUploadHandler {
    constructor() {
        this.upload = this.createUploadMiddleware();
    }

    createUploadMiddleware() {
        const storage = multer.memoryStorage();
        
        return multer({
            storage: storage,
            fileFilter: this.advancedImageFilter,
            limits: {
                fileSize: 100 * 1024 * 1024, // 100MB for high-res images
                files: 5, // Allow multiple files for batch processing
                fieldSize: 2 * 1024 * 1024 // 2MB for form fields
            }
        });
    }

    advancedImageFilter(req, file, cb) {
        // Comprehensive image validation
        const allowedMimes = [
            'image/jpeg', 'image/jpg', 'image/png', 
            'image/webp', 'image/tiff', 'image/bmp'
        ];
        
        // Check MIME type
        if (!allowedMimes.includes(file.mimetype)) {
            return cb(new Error(`Invalid file type: ${file.mimetype}. Only images allowed.`), false);
        }
        
        // Check file extension
        const allowedExtensions = ['.jpg', '.jpeg', '.png', '.webp', '.tiff', '.bmp'];
        const fileExtension = path.extname(file.originalname).toLowerCase();
        
        if (!allowedExtensions.includes(fileExtension)) {
            return cb(new Error(`Invalid file extension: ${fileExtension}`), false);
        }
        
        // Validate filename
        if (file.originalname.includes('..') || file.originalname.includes('/')) {
            return cb(new Error('Invalid filename detected'), false);
        }
        
        cb(null, true);
    }

    async processAndSaveImage(file, options = {}) {
        const {
            maxWidth = 4096,
            maxHeight = 4096,
            quality = 90,
            format = 'jpeg',
            generateThumbnail = true,
            preserveMetadata = false
        } = options;

        try {
            // Generate unique filename
            const timestamp = Date.now();
            const randomString = crypto.randomBytes(8).toString('hex');
            const filename = `img_${timestamp}_${randomString}`;
            
            // Process main image
            let sharpInstance = sharp(file.buffer);
            
            // Get image metadata
            const metadata = await sharpInstance.metadata();
            
            // Validate image dimensions and properties
            await this.validateImageContent(metadata);
            
            // Resize if necessary (preserve aspect ratio)
            if (metadata.width > maxWidth || metadata.height > maxHeight) {
                sharpInstance = sharpInstance.resize(maxWidth, maxHeight, {
                    fit: 'inside',
                    withoutEnlargement: true
                });
            }
            
            // Convert and optimize
            const processedBuffer = await sharpInstance
                .toFormat(format, { 
                    quality: quality,
                    progressive: true,
                    mozjpeg: true // Better JPEG compression
                })
                .toBuffer();
            
            // Save main image
            const mainImagePath = path.join(
                process.env.UPLOAD_DIR || './uploads',
                `${filename}.${format}`
            );
            await fs.writeFile(mainImagePath, processedBuffer);
            
            // Generate thumbnail if requested
            let thumbnailPath = null;
            if (generateThumbnail) {
                const thumbnailBuffer = await sharp(file.buffer)
                    .resize(300, 300, { 
                        fit: 'inside',
                        withoutEnlargement: true 
                    })
                    .toFormat('jpeg', { quality: 80 })
                    .toBuffer();
                
                thumbnailPath = path.join(
                    process.env.UPLOAD_DIR || './uploads',
                    `${filename}_thumb.jpeg`
                );
                await fs.writeFile(thumbnailPath, thumbnailBuffer);
            }
            
            return {
                originalName: file.originalname,
                filename: `${filename}.${format}`,
                path: mainImagePath,
                thumbnailPath: thumbnailPath,
                size: processedBuffer.length,
                originalSize: file.size,
                metadata: {
                    width: metadata.width,
                    height: metadata.height,
                    channels: metadata.channels,
                    format: metadata.format,
                    space: metadata.space,
                    hasAlpha: metadata.hasAlpha
                },
                compression: ((file.size - processedBuffer.length) / file.size * 100).toFixed(2)
            };
            
        } catch (error) {
            console.error('Image processing error:', error);
            throw new Error(`Image processing failed: ${error.message}`);
        }
    }

    async validateImageContent(metadata) {
        // Validate image is not corrupted
        if (!metadata.width || !metadata.height) {
            throw new Error('Invalid image: Missing dimensions');
        }
        
        // Check for reasonable dimensions
        if (metadata.width > 10000 || metadata.height > 10000) {
            throw new Error('Image dimensions too large');
        }
        
        if (metadata.width < 10 || metadata.height < 10) {
            throw new Error('Image dimensions too small');
        }
        
        // Validate channels (RGB or RGBA)
        if (metadata.channels < 1 || metadata.channels > 4) {
            throw new Error('Invalid image channels');
        }
        
        return true;
    }
}

module.exports = new ImageUploadHandler();
```

## Express.js Route Implementation

### Single Image Upload Route
```javascript
// routes/upload.js
const express = require('express');
const imageUploadHandler = require('../middleware/imageUpload');
const { body, validationResult } = require('express-validator');
const rateLimit = require('express-rate-limit');

const router = express.Router();

// Rate limiting for uploads
const uploadLimiter = rateLimit({
    windowMs: 15 * 60 * 1000, // 15 minutes
    max: 10, // limit each IP to 10 uploads per windowMs
    message: 'Too many uploads, please try again later.',
    standardHeaders: true,
    legacyHeaders: false,
});

// Validation middleware
const uploadValidation = [
    body('description').optional().isLength({ max: 500 }).escape(),
    body('enhance_type').optional().isIn(['general', 'faces', 'hybrid']),
    body('target_resolution').optional().isInt({ min: 256, max: 4096 })
];

// Single image upload endpoint
router.post('/image', 
    uploadLimiter,
    imageUploadHandler.upload.single('image'),
    uploadValidation,
    async (req, res) => {
        try {
            // Check for validation errors
            const errors = validationResult(req);
            if (!errors.isEmpty()) {
                return res.status(400).json({
                    success: false,
                    errors: errors.array()
                });
            }

            // Check if file was uploaded
            if (!req.file) {
                return res.status(400).json({
                    success: false,
                    error: 'No image file provided'
                });
            }

            // Process and save image
            const processedImage = await imageUploadHandler.processAndSaveImage(req.file, {
                maxWidth: parseInt(req.body.target_resolution) || 4096,
                quality: 90,
                format: 'jpeg',
                generateThumbnail: true
            });

            // Store upload info in database (pseudo-code)
            const uploadRecord = {
                id: generateUniqueId(),
                originalName: processedImage.originalName,
                filename: processedImage.filename,
                path: processedImage.path,
                size: processedImage.size,
                metadata: processedImage.metadata,
                uploadedAt: new Date(),
                status: 'ready_for_enhancement',
                description: req.body.description || null,
                enhanceType: req.body.enhance_type || 'hybrid'
            };

            // Save to database
            // await db.uploads.create(uploadRecord);

            res.json({
                success: true,
                data: {
                    id: uploadRecord.id,
                    filename: processedImage.filename,
                    originalName: processedImage.originalName,
                    size: processedImage.size,
                    originalSize: processedImage.originalSize,
                    compression: processedImage.compression,
                    dimensions: {
                        width: processedImage.metadata.width,
                        height: processedImage.metadata.height
                    },
                    thumbnailUrl: `/uploads/${processedImage.filename.replace(/\.[^/.]+$/, '_thumb.jpeg')}`,
                    imageUrl: `/uploads/${processedImage.filename}`,
                    status: 'uploaded',
                    readyForEnhancement: true
                },
                message: 'Image uploaded and processed successfully'
            });

        } catch (error) {
            console.error('Upload error:', error);
            
            // Clean up any partial files
            if (req.file) {
                // Cleanup logic here
            }
            
            res.status(500).json({
                success: false,
                error: error.message || 'Upload processing failed'
            });
        }
    }
);

module.exports = router;
```

### Multiple Image Upload (Batch Processing)
```javascript
// Batch upload endpoint
router.post('/batch',
    uploadLimiter,
    imageUploadHandler.upload.array('images', 5), // Max 5 images
    async (req, res) => {
        try {
            if (!req.files || req.files.length === 0) {
                return res.status(400).json({
                    success: false,
                    error: 'No image files provided'
                });
            }

            const results = [];
            const errors = [];

            // Process each image
            for (let i = 0; i < req.files.length; i++) {
                const file = req.files[i];
                
                try {
                    const processedImage = await imageUploadHandler.processAndSaveImage(file);
                    results.push({
                        index: i,
                        success: true,
                        filename: processedImage.filename,
                        originalName: processedImage.originalName,
                        size: processedImage.size,
                        imageUrl: `/uploads/${processedImage.filename}`
                    });
                } catch (error) {
                    errors.push({
                        index: i,
                        filename: file.originalname,
                        error: error.message
                    });
                }
            }

            res.json({
                success: true,
                data: {
                    processed: results,
                    errors: errors,
                    total: req.files.length,
                    successful: results.length,
                    failed: errors.length
                },
                message: `Processed ${results.length}/${req.files.length} images successfully`
            });

        } catch (error) {
            res.status(500).json({
                success: false,
                error: error.message
            });
        }
    }
);
```

## React Integration

### Upload Component with Progress
```typescript
// components/ImageUpload.tsx
import React, { useState, useCallback } from 'react';
import { useDropzone } from 'react-dropzone';

interface UploadResult {
    id: string;
    filename: string;
    originalName: string;
    size: number;
    imageUrl: string;
    thumbnailUrl: string;
    dimensions: {
        width: number;
        height: number;
    };
}

export const ImageUpload: React.FC = () => {
    const [uploading, setUploading] = useState(false);
    const [uploadProgress, setUploadProgress] = useState(0);
    const [uploadResult, setUploadResult] = useState<UploadResult | null>(null);
    const [error, setError] = useState<string | null>(null);

    const uploadImage = async (file: File): Promise<UploadResult> => {
        const formData = new FormData();
        formData.append('image', file);
        formData.append('description', 'Uploaded via web interface');
        formData.append('enhance_type', 'hybrid');

        return new Promise((resolve, reject) => {
            const xhr = new XMLHttpRequest();

            // Track upload progress
            xhr.upload.onprogress = (event) => {
                if (event.lengthComputable) {
                    const progress = (event.loaded / event.total) * 100;
                    setUploadProgress(progress);
                }
            };

            xhr.onload = () => {
                if (xhr.status === 200) {
                    const response = JSON.parse(xhr.responseText);
                    if (response.success) {
                        resolve(response.data);
                    } else {
                        reject(new Error(response.error));
                    }
                } else {
                    reject(new Error(`Upload failed with status: ${xhr.status}`));
                }
            };

            xhr.onerror = () => {
                reject(new Error('Upload failed due to network error'));
            };

            xhr.open('POST', '/api/upload/image');
            xhr.send(formData);
        });
    };

    const onDrop = useCallback(async (acceptedFiles: File[]) => {
        if (acceptedFiles.length === 0) return;

        const file = acceptedFiles[0];
        setUploading(true);
        setError(null);
        setUploadProgress(0);

        try {
            const result = await uploadImage(file);
            setUploadResult(result);
        } catch (err) {
            setError(err instanceof Error ? err.message : 'Upload failed');
        } finally {
            setUploading(false);
            setUploadProgress(0);
        }
    }, []);

    const { getRootProps, getInputProps, isDragActive } = useDropzone({
        onDrop,
        accept: {
            'image/*': ['.jpeg', '.jpg', '.png', '.webp', '.tiff']
        },
        maxFiles: 1,
        maxSize: 100 * 1024 * 1024, // 100MB
        disabled: uploading
    });

    return (
        <div className="w-full max-w-2xl mx-auto">
            {/* Dropzone */}
            <div
                {...getRootProps()}
                className={`
                    border-2 border-dashed rounded-lg p-8 text-center cursor-pointer
                    transition-colors duration-200
                    ${isDragActive ? 'border-blue-500 bg-blue-50' : 'border-gray-300'}
                    ${uploading ? 'pointer-events-none opacity-50' : 'hover:border-blue-400'}
                `}
            >
                <input {...getInputProps()} />
                
                {uploading ? (
                    <div className="space-y-4">
                        <div className="animate-spin w-8 h-8 border-4 border-blue-500 border-t-transparent rounded-full mx-auto" />
                        <div>
                            <p className="text-gray-600">Uploading and processing...</p>
                            <div className="w-full bg-gray-200 rounded-full h-2 mt-2">
                                <div 
                                    className="bg-blue-500 h-2 rounded-full transition-all duration-300"
                                    style={{ width: `${uploadProgress}%` }}
                                />
                            </div>
                            <p className="text-sm text-gray-500 mt-1">{Math.round(uploadProgress)}%</p>
                        </div>
                    </div>
                ) : (
                    <div>
                        <svg className="w-12 h-12 text-gray-400 mx-auto mb-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 16a4 4 0 01-.88-7.903A5 5 0 1115.9 6L16 6a5 5 0 011 9.9M15 13l-3-3m0 0l-3 3m3-3v12" />
                        </svg>
                        <p className="text-lg font-medium text-gray-700">
                            {isDragActive ? 'Drop the image here' : 'Drag & drop an image here'}
                        </p>
                        <p className="text-sm text-gray-500 mt-2">
                            or click to select a file
                        </p>
                        <p className="text-xs text-gray-400 mt-2">
                            Supports: JPEG, PNG, WebP, TIFF (up to 100MB)
                        </p>
                    </div>
                )}
            </div>

            {/* Error Display */}
            {error && (
                <div className="mt-4 p-4 bg-red-50 border border-red-200 rounded-lg">
                    <p className="text-red-700">Upload failed: {error}</p>
                </div>
            )}

            {/* Success Display */}
            {uploadResult && (
                <div className="mt-4 p-4 bg-green-50 border border-green-200 rounded-lg">
                    <h3 className="text-lg font-medium text-green-800 mb-2">Upload Successful!</h3>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <div>
                            <img 
                                src={uploadResult.thumbnailUrl} 
                                alt="Uploaded" 
                                className="w-full h-32 object-cover rounded"
                            />
                        </div>
                        <div className="space-y-2 text-sm">
                            <p><strong>File:</strong> {uploadResult.originalName}</p>
                            <p><strong>Size:</strong> {(uploadResult.size / 1024 / 1024).toFixed(2)} MB</p>
                            <p><strong>Dimensions:</strong> {uploadResult.dimensions.width} × {uploadResult.dimensions.height}</p>
                            <p><strong>Status:</strong> Ready for enhancement</p>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
};
```

## Cloud Storage Integration

### AWS S3 Integration
```javascript
// config/s3Upload.js
const multer = require('multer');
const multerS3 = require('multer-s3');
const AWS = require('aws-sdk');

// Configure AWS
AWS.config.update({
    accessKeyId: process.env.AWS_ACCESS_KEY_ID,
    secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY,
    region: process.env.AWS_REGION
});

const s3 = new AWS.S3();

const s3Upload = multer({
    storage: multerS3({
        s3: s3,
        bucket: process.env.S3_BUCKET_NAME,
        acl: 'private', // Private access, serve via signed URLs
        metadata: function (req, file, cb) {
            cb(null, {
                fieldName: file.fieldname,
                originalName: file.originalname,
                uploadedBy: req.user?.id || 'anonymous',
                uploadedAt: new Date().toISOString()
            });
        },
        key: function (req, file, cb) {
            const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
            const folder = process.env.NODE_ENV === 'production' ? 'prod' : 'dev';
            cb(null, `${folder}/uploads/${uniqueSuffix}-${file.originalname}`);
        }
    }),
    fileFilter: (req, file, cb) => {
        const allowedMimes = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp'];
        cb(null, allowedMimes.includes(file.mimetype));
    },
    limits: {
        fileSize: 50 * 1024 * 1024 // 50MB
    }
});

// Generate signed URL for private access
const generateSignedUrl = (key, expiresIn = 3600) => {
    return s3.getSignedUrl('getObject', {
        Bucket: process.env.S3_BUCKET_NAME,
        Key: key,
        Expires: expiresIn
    });
};

module.exports = { s3Upload, generateSignedUrl };
```

## Security Best Practices

### Security Middleware
```javascript
// middleware/uploadSecurity.js
const rateLimit = require('express-rate-limit');
const helmet = require('helmet');
const validator = require('validator');

// Rate limiting specifically for uploads
const uploadRateLimit = rateLimit({
    windowMs: 15 * 60 * 1000, // 15 minutes
    max: 10, // 10 uploads per IP per window
    message: {
        error: 'Too many upload attempts, please try again later',
        retryAfter: '15 minutes'
    },
    standardHeaders: true,
    legacyHeaders: false,
    handler: (req, res) => {
        res.status(429).json({
            success: false,
            error: 'Rate limit exceeded for uploads'
        });
    }
});

// File validation middleware
const securityValidator = (req, res, next) => {
    // Validate request headers
    const contentType = req.get('Content-Type');
    if (!contentType || !contentType.includes('multipart/form-data')) {
        return res.status(400).json({
            success: false,
            error: 'Invalid content type for file upload'
        });
    }

    // Validate Origin header (CSRF protection)
    const origin = req.get('Origin');
    const allowedOrigins = process.env.ALLOWED_ORIGINS?.split(',') || ['http://localhost:3000'];
    
    if (origin && !allowedOrigins.includes(origin)) {
        return res.status(403).json({
            success: false,
            error: 'Origin not allowed'
        });
    }

    // Sanitize form fields
    if (req.body) {
        Object.keys(req.body).forEach(key => {
            if (typeof req.body[key] === 'string') {
                req.body[key] = validator.escape(req.body[key]);
            }
        });
    }

    next();
};

// Virus scanning (pseudo-implementation)
const virusScanner = async (req, res, next) => {
    if (req.file || req.files) {
        // Implement virus scanning here
        // This could integrate with ClamAV or similar
        console.log('Virus scan would be performed here');
    }
    next();
};

module.exports = {
    uploadRateLimit,
    securityValidator,
    virusScanner
};
```

## Error Handling and Monitoring

### Comprehensive Error Handler
```javascript
// middleware/uploadErrorHandler.js
const fs = require('fs').promises;

const uploadErrorHandler = (error, req, res, next) => {
    console.error('Upload error:', error);

    // Clean up any uploaded files on error
    const cleanup = async () => {
        if (req.file && req.file.path) {
            try {
                await fs.unlink(req.file.path);
            } catch (cleanupError) {
                console.error('Cleanup error:', cleanupError);
            }
        }
        
        if (req.files && Array.isArray(req.files)) {
            for (const file of req.files) {
                if (file.path) {
                    try {
                        await fs.unlink(file.path);
                    } catch (cleanupError) {
                        console.error('Cleanup error:', cleanupError);
                    }
                }
            }
        }
    };

    // Handle specific Multer errors
    if (error instanceof multer.MulterError) {
        cleanup();
        
        switch (error.code) {
            case 'LIMIT_FILE_SIZE':
                return res.status(400).json({
                    success: false,
                    error: 'File too large. Maximum size is 100MB.',
                    code: 'FILE_TOO_LARGE'
                });
            
            case 'LIMIT_FILE_COUNT':
                return res.status(400).json({
                    success: false,
                    error: 'Too many files. Maximum is 5 files.',
                    code: 'TOO_MANY_FILES'
                });
            
            case 'LIMIT_UNEXPECTED_FILE':
                return res.status(400).json({
                    success: false,
                    error: 'Unexpected field name. Use "image" or "images".',
                    code: 'UNEXPECTED_FIELD'
                });
            
            default:
                return res.status(400).json({
                    success: false,
                    error: `Upload error: ${error.message}`,
                    code: 'MULTER_ERROR'
                });
        }
    }

    // Handle custom validation errors
    if (error.message.includes('Only image files')) {
        cleanup();
        return res.status(400).json({
            success: false,
            error: 'Invalid file type. Only image files are allowed.',
            code: 'INVALID_FILE_TYPE'
        });
    }

    // Handle image processing errors
    if (error.message.includes('Image processing failed')) {
        cleanup();
        return res.status(422).json({
            success: false,
            error: 'Image could not be processed. Please check the file format.',
            code: 'PROCESSING_ERROR'
        });
    }

    // Generic error handler
    cleanup();
    res.status(500).json({
        success: false,
        error: 'Upload processing failed. Please try again.',
        code: 'INTERNAL_ERROR'
    });
};

module.exports = uploadErrorHandler;
```

## Testing

### Unit Tests
```javascript
// tests/upload.test.js
const request = require('supertest');
const app = require('../app');
const path = require('path');

describe('Image Upload', () => {
    const testImagePath = path.join(__dirname, 'fixtures', 'test-image.jpg');
    
    test('should upload valid image successfully', async () => {
        const response = await request(app)
            .post('/api/upload/image')
            .attach('image', testImagePath)
            .field('description', 'Test upload')
            .expect(200);
        
        expect(response.body.success).toBe(true);
        expect(response.body.data).toHaveProperty('filename');
        expect(response.body.data).toHaveProperty('imageUrl');
    });
    
    test('should reject non-image files', async () => {
        const textFilePath = path.join(__dirname, 'fixtures', 'test.txt');
        
        const response = await request(app)
            .post('/api/upload/image')
            .attach('image', textFilePath)
            .expect(400);
        
        expect(response.body.success).toBe(false);
        expect(response.body.error).toMatch(/only image files/i);
    });
    
    test('should handle file size limits', async () => {
        // Test with oversized file (mock)
        const response = await request(app)
            .post('/api/upload/image')
            .attach('image', Buffer.alloc(200 * 1024 * 1024), 'huge-image.jpg') // 200MB
            .expect(400);
        
        expect(response.body.code).toBe('FILE_TOO_LARGE');
    });
});
```

## Performance Optimization

### Streaming and Chunked Uploads
```javascript
// middleware/streamingUpload.js
const busboy = require('busboy');
const { Writable } = require('stream');

class StreamingUploadHandler {
    static handleChunkedUpload(req, res, next) {
        if (req.get('content-type')?.includes('multipart/form-data')) {
            const bb = busboy({ headers: req.headers });
            const chunks = [];
            let fileInfo = {};

            bb.on('file', (name, file, info) => {
                fileInfo = info;
                
                file.on('data', (data) => {
                    chunks.push(data);
                });
                
                file.on('end', () => {
                    req.fileBuffer = Buffer.concat(chunks);
                    req.fileInfo = fileInfo;
                });
            });

            bb.on('finish', () => {
                next();
            });

            req.pipe(bb);
        } else {
            next();
        }
    }
}

module.exports = StreamingUploadHandler;
```

## Integration with Project Architecture

This Multer integration provides:

1. **Secure File Upload**: Comprehensive validation and security measures
2. **Image Processing**: Automatic optimization and thumbnail generation  
3. **Multiple Storage Options**: Local disk, memory, and cloud storage support
4. **Error Handling**: Robust error management with cleanup
5. **Progress Tracking**: Real-time upload progress for better UX
6. **Batch Processing**: Support for multiple image uploads
7. **Integration Ready**: Works seamlessly with image enhancement pipeline

The upload system integrates with:
- **Sharp.js**: For image processing and optimization
- **MediaPipe**: For immediate face detection on uploaded images  
- **AI Services**: Prepared images ready for enhancement processing
- **React Frontend**: Progress tracking and error handling
- **Database**: Metadata storage and file tracking

For complete implementation examples, see the Express.js backend documentation and image processing pipeline guides. 