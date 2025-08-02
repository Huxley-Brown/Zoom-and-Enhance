# Express.js Documentation

## Overview

Express.js is a fast, unopinionated, minimalist web framework for Node.js. It provides a robust set of features for building web applications and APIs, making it the perfect choice for our Zoom and Enhance application's backend server.

## Getting Started

### Installation

```bash
# Install Express.js
npm install express

# Install Express Generator (optional)
npm install -g express-generator@4
```

### Basic Express Server

```javascript
import express from 'express'

const app = express()

app.get('/', (req, res) => {
  res.send('Hello World')
})

app.listen(3000, () => {
  console.log('Server running on port 3000')
})
```

### HTTP and HTTPS Server Setup

For production deployments, you might need both HTTP and HTTPS:

```javascript
const express = require('express');
const http = require('http');
const https = require('https');
const fs = require('fs');

const app = express();

// HTTP server
http.createServer(app).listen(80);

// HTTPS server with SSL certificates
const httpsOptions = {
  key: fs.readFileSync('path/to/private-key.pem'),
  cert: fs.readFileSync('path/to/certificate.pem')
};
https.createServer(httpsOptions, app).listen(443);
```

## Core Concepts for Image Processing API

### Routing

Express provides powerful routing capabilities for handling different HTTP methods and paths.

```javascript
const express = require('express');
const app = express();

// Basic route handlers
app.get('/api/images', (req, res) => {
  // Get list of images
  res.json({ images: [] });
});

app.post('/api/upload', (req, res) => {
  // Handle image upload
  res.json({ success: true, imageId: 'uuid-123' });
});

app.get('/api/images/:imageId', (req, res) => {
  const { imageId } = req.params;
  // Return specific image
  res.json({ imageId, url: `/uploads/${imageId}` });
});

// Route with multiple parameters
app.post('/api/enhance/:imageId/:region', (req, res) => {
  const { imageId, region } = req.params;
  const options = req.body;
  // Process enhancement request
  res.json({ jobId: 'job-456', status: 'processing' });
});
```

### Advanced Routing with app.route()

Chain multiple HTTP methods for the same path:

```javascript
app.route('/api/images/:imageId')
  .get((req, res) => {
    // GET /api/images/:imageId
    res.json({ image: 'data' });
  })
  .put((req, res) => {
    // PUT /api/images/:imageId
    res.json({ updated: true });
  })
  .delete((req, res) => {
    // DELETE /api/images/:imageId
    res.json({ deleted: true });
  });
```

## Middleware

Middleware functions execute during the request-response cycle and can modify request/response objects.

### Built-in Middleware

```javascript
// Parse JSON bodies
app.use(express.json({ limit: '10mb' }));

// Parse URL-encoded bodies
app.use(express.urlencoded({ extended: true, limit: '10mb' }));

// Serve static files
app.use('/uploads', express.static('uploads'));
app.use('/public', express.static('public'));
```

### Custom Middleware for Image Processing

```javascript
// Request logging middleware
const requestLogger = (req, res, next) => {
  const timestamp = new Date().toISOString();
  console.log(`${timestamp} - ${req.method} ${req.path}`);
  next();
};

// CORS middleware for localhost development
const corsMiddleware = (req, res, next) => {
  res.header('Access-Control-Allow-Origin', 'http://localhost:3000');
  res.header('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS');
  res.header('Access-Control-Allow-Headers', 'Content-Type, Authorization');
  
  if (req.method === 'OPTIONS') {
    res.sendStatus(200);
  } else {
    next();
  }
};

// File upload validation middleware
const validateImageUpload = (req, res, next) => {
  if (!req.file) {
    return res.status(400).json({ 
      error: 'No file uploaded' 
    });
  }

  const allowedTypes = ['image/jpeg', 'image/png', 'image/webp'];
  if (!allowedTypes.includes(req.file.mimetype)) {
    return res.status(400).json({ 
      error: 'Invalid file type. Only JPEG, PNG, and WebP are allowed.' 
    });
  }

  const maxSize = 10 * 1024 * 1024; // 10MB
  if (req.file.size > maxSize) {
    return res.status(400).json({ 
      error: 'File too large. Maximum size is 10MB.' 
    });
  }

  next();
};

// Apply middleware
app.use(requestLogger);
app.use(corsMiddleware);
app.post('/api/upload', validateImageUpload, uploadHandler);
```

### Error Handling Middleware

```javascript
// Custom error class for the application
class AppError extends Error {
  constructor(message, statusCode) {
    super(message);
    this.statusCode = statusCode;
    this.isOperational = true;
  }
}

// Global error handling middleware (must be last)
const errorHandler = (err, req, res, next) => {
  console.error('Error:', err);

  // Default error values
  let statusCode = err.statusCode || 500;
  let message = err.message || 'Internal Server Error';

  // Handle specific error types
  if (err.code === 'ENOENT') {
    statusCode = 404;
    message = 'File not found';
  } else if (err.name === 'ValidationError') {
    statusCode = 400;
    message = 'Validation failed';
  } else if (err.code === 'LIMIT_FILE_SIZE') {
    statusCode = 413;
    message = 'File too large';
  }

  res.status(statusCode).json({
    success: false,
    error: {
      message,
      ...(process.env.NODE_ENV === 'development' && { stack: err.stack })
    }
  });
};

app.use(errorHandler);
```

## Request and Response Objects

### Request Object (req)

Essential properties and methods for image processing:

```javascript
app.post('/api/process', (req, res) => {
  // Request properties
  console.log(req.method);        // 'POST'
  console.log(req.path);          // '/api/process'
  console.log(req.protocol);      // 'http' or 'https'
  console.log(req.hostname);      // 'localhost'
  console.log(req.ip);           // Client IP address
  
  // Parameters
  console.log(req.params);        // Route parameters
  console.log(req.query);         // Query string parameters
  console.log(req.body);          // Request body (with body parser)
  
  // Headers
  console.log(req.get('Content-Type'));
  console.log(req.get('Authorization'));
  
  // Content negotiation
  console.log(req.accepts('json'));
  console.log(req.accepts(['json', 'xml']));
  
  // Check content type
  console.log(req.is('json'));
  console.log(req.is('multipart/form-data'));
  
  res.json({ received: true });
});
```

### Response Object (res)

Methods for sending responses:

```javascript
app.get('/api/images/:id', (req, res) => {
  // Set response headers
  res.set('Content-Type', 'application/json');
  res.set('Cache-Control', 'no-cache');
  
  // Send different types of responses
  res.json({ imageId: req.params.id });           // JSON response
  res.send('Plain text response');                 // Text response
  res.sendFile('/path/to/image.jpg');             // File response
  res.redirect('/api/images');                     // Redirect
  res.status(404).json({ error: 'Not found' });  // Status with JSON
  
  // Send file with proper headers
  res.download('/path/to/image.jpg', 'enhanced-image.jpg');
  
  // JSONP support for cross-origin requests
  res.jsonp({ data: 'some data' });
});
```

## File Upload Handling

### Using Multer for Image Uploads

```javascript
const multer = require('multer');
const path = require('path');

// Configure storage
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, 'uploads/');
  },
  filename: (req, file, cb) => {
    const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
    cb(null, file.fieldname + '-' + uniqueSuffix + path.extname(file.originalname));
  }
});

// Configure multer
const upload = multer({
  storage: storage,
  limits: {
    fileSize: 10 * 1024 * 1024, // 10MB limit
    files: 1                      // Single file upload
  },
  fileFilter: (req, file, cb) => {
    const allowedTypes = ['image/jpeg', 'image/png', 'image/webp'];
    if (allowedTypes.includes(file.mimetype)) {
      cb(null, true);
    } else {
      cb(new Error('Invalid file type'), false);
    }
  }
});

// Upload endpoint
app.post('/api/upload', upload.single('image'), (req, res) => {
  if (!req.file) {
    return res.status(400).json({ error: 'No file uploaded' });
  }

  res.json({
    success: true,
    imageId: req.file.filename,
    originalName: req.file.originalname,
    size: req.file.size,
    path: req.file.path
  });
});
```

### Memory Storage for Processing

```javascript
const memoryStorage = multer.memoryStorage();
const uploadToMemory = multer({
  storage: memoryStorage,
  limits: { fileSize: 10 * 1024 * 1024 }
});

app.post('/api/process-image', uploadToMemory.single('image'), async (req, res) => {
  try {
    const imageBuffer = req.file.buffer;
    
    // Process image with Sharp or other library
    const processedImage = await processImageBuffer(imageBuffer);
    
    res.set('Content-Type', req.file.mimetype);
    res.send(processedImage);
  } catch (error) {
    res.status(500).json({ error: 'Image processing failed' });
  }
});
```

## Router Module Organization

For larger applications, organize routes into separate modules:

```javascript
// routes/images.js
const express = require('express');
const router = express.Router();

// Middleware specific to this router
router.use((req, res, next) => {
  console.log('Images router middleware');
  next();
});

// Routes
router.get('/', (req, res) => {
  res.json({ message: 'Images list' });
});

router.post('/', (req, res) => {
  res.json({ message: 'Image created' });
});

router.get('/:id', (req, res) => {
  res.json({ imageId: req.params.id });
});

module.exports = router;

// app.js
const imageRoutes = require('./routes/images');
app.use('/api/images', imageRoutes);
```

### Enhancement API Routes

```javascript
// routes/enhancement.js
const express = require('express');
const router = express.Router();

// Start enhancement job
router.post('/enhance', async (req, res) => {
  try {
    const { imageId, region, options } = req.body;
    
    // Validate request
    if (!imageId || !region) {
      return res.status(400).json({ 
        error: 'imageId and region are required' 
      });
    }

    // Create enhancement job
    const jobId = generateJobId();
    const job = await createEnhancementJob(imageId, region, options);
    
    res.json({
      success: true,
      jobId,
      status: 'queued',
      estimatedTime: 30
    });
  } catch (error) {
    res.status(500).json({ error: 'Failed to start enhancement' });
  }
});

// Check job status
router.get('/jobs/:jobId', async (req, res) => {
  try {
    const { jobId } = req.params;
    const job = await getJobStatus(jobId);
    
    if (!job) {
      return res.status(404).json({ error: 'Job not found' });
    }

    res.json({
      jobId,
      status: job.status,
      progress: job.progress,
      result: job.result
    });
  } catch (error) {
    res.status(500).json({ error: 'Failed to get job status' });
  }
});

// Cancel job
router.delete('/jobs/:jobId', async (req, res) => {
  try {
    const { jobId } = req.params;
    await cancelJob(jobId);
    
    res.json({ success: true, message: 'Job cancelled' });
  } catch (error) {
    res.status(500).json({ error: 'Failed to cancel job' });
  }
});

module.exports = router;
```

## Configuration and Environment

### Environment-Based Configuration

```javascript
const express = require('express');
const app = express();

// Set environment
const env = process.env.NODE_ENV || 'development';

// Environment-specific configuration
if (env === 'development') {
  // Development settings
  app.use(express.static('public'));
  app.set('json spaces', 2); // Pretty print JSON
}

if (env === 'production') {
  // Production settings
  app.set('trust proxy', 1); // Trust proxy headers
  app.use(compression());     // Enable compression
}

// Configuration object
const config = {
  port: process.env.PORT || 3001,
  corsOrigin: process.env.CORS_ORIGIN || 'http://localhost:3000',
  uploadDir: process.env.UPLOAD_DIR || './uploads',
  maxFileSize: parseInt(process.env.MAX_FILE_SIZE || '10485760'),
  ai: {
    replicateApiKey: process.env.REPLICATE_API_KEY,
    stabilityApiKey: process.env.STABILITY_API_KEY,
    defaultProvider: process.env.DEFAULT_AI_PROVIDER || 'replicate'
  }
};

app.locals.config = config;
```

### JSON Configuration with Eson

```javascript
const eson = require('eson');

// Environment-based configuration file
const configFile = __dirname + '/config/' + app.get('env') + '.json';

// Load configuration with environment variable and CLI argument support
const config = eson()
  .use(eson.env('MYAPP_'))  // Environment variables with MYAPP_ prefix
  .use(eson.args())         // Command line arguments
  .read(configFile);

app.locals.config = config;
```

## Session Management

For applications requiring sessions:

```javascript
const session = require('express-session');

app.use(session({
  secret: process.env.SESSION_SECRET || 'your-secret-key',
  resave: false,
  saveUninitialized: false,
  cookie: {
    secure: process.env.NODE_ENV === 'production', // HTTPS only in production
    maxAge: 24 * 60 * 60 * 1000 // 24 hours
  }
}));

// Use sessions to track image processing
app.post('/api/upload', (req, res) => {
  const imageId = generateImageId();
  
  // Store in session
  if (!req.session.images) {
    req.session.images = [];
  }
  req.session.images.push({
    id: imageId,
    filename: req.file.originalname,
    uploadedAt: new Date()
  });

  res.json({ imageId });
});
```

## API Response Patterns

### Consistent Response Format

```javascript
// Success response helper
const sendSuccess = (res, data, statusCode = 200) => {
  res.status(statusCode).json({
    success: true,
    data,
    timestamp: new Date().toISOString()
  });
};

// Error response helper
const sendError = (res, message, statusCode = 500, details = null) => {
  res.status(statusCode).json({
    success: false,
    error: {
      message,
      details
    },
    timestamp: new Date().toISOString()
  });
};

// Usage in routes
app.get('/api/images', async (req, res) => {
  try {
    const images = await getImages();
    sendSuccess(res, images);
  } catch (error) {
    sendError(res, 'Failed to fetch images', 500, error.message);
  }
});
```

### Pagination Support

```javascript
app.get('/api/images', async (req, res) => {
  try {
    const page = parseInt(req.query.page) || 1;
    const limit = parseInt(req.query.limit) || 10;
    const offset = (page - 1) * limit;

    const { images, total } = await getImagesWithPagination(offset, limit);

    sendSuccess(res, {
      images,
      pagination: {
        page,
        limit,
        total,
        pages: Math.ceil(total / limit),
        hasNext: page * limit < total,
        hasPrev: page > 1
      }
    });
  } catch (error) {
    sendError(res, 'Failed to fetch images');
  }
});
```

## Testing Express Applications

### Basic Test Setup

```javascript
const request = require('supertest');
const app = require('../app');

describe('Image Upload API', () => {
  it('should upload an image successfully', async () => {
    const response = await request(app)
      .post('/api/upload')
      .attach('image', 'test/fixtures/test-image.jpg')
      .expect(200);

    expect(response.body.success).toBe(true);
    expect(response.body.imageId).toBeDefined();
  });

  it('should reject invalid file types', async () => {
    const response = await request(app)
      .post('/api/upload')
      .attach('image', 'test/fixtures/test-document.pdf')
      .expect(400);

    expect(response.body.success).toBe(false);
    expect(response.body.error).toContain('Invalid file type');
  });
});
```

## Performance Optimization

### Compression Middleware

```javascript
const compression = require('compression');

app.use(compression({
  level: 6,          // Compression level (1-9)
  threshold: 1024,   // Only compress files larger than 1KB
  filter: (req, res) => {
    // Don't compress already compressed files
    return !res.getHeader('Content-Encoding') && compression.filter(req, res);
  }
}));
```

### Rate Limiting

```javascript
const rateLimit = require('express-rate-limit');

// General rate limiting
const generalLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 100,                  // Limit each IP to 100 requests per windowMs
  message: 'Too many requests from this IP'
});

// Strict rate limiting for upload endpoints
const uploadLimiter = rateLimit({
  windowMs: 60 * 1000, // 1 minute
  max: 5,              // Limit each IP to 5 uploads per minute
  message: 'Too many uploads from this IP'
});

app.use('/api/', generalLimiter);
app.use('/api/upload', uploadLimiter);
```

## Best Practices for Image Processing API

### 1. Structured Application Layout

```
project-root/
├── app.js                 # Main application file
├── routes/
│   ├── images.js         # Image-related routes
│   ├── enhancement.js    # Enhancement routes
│   └── health.js         # Health check routes
├── middleware/
│   ├── auth.js          # Authentication middleware
│   ├── validation.js    # Request validation
│   └── error.js         # Error handling
├── services/
│   ├── imageService.js  # Image processing logic
│   ├── aiService.js     # AI integration
│   └── storageService.js # File storage handling
├── utils/
│   ├── responses.js     # Response helpers
│   └── validators.js    # Input validation
└── config/
    ├── development.json
    ├── production.json
    └── test.json
```

### 2. Async/Await Error Handling

```javascript
// Async wrapper for error handling
const asyncHandler = (fn) => (req, res, next) => {
  Promise.resolve(fn(req, res, next)).catch(next);
};

// Usage
app.get('/api/images/:id', asyncHandler(async (req, res) => {
  const image = await getImageById(req.params.id);
  if (!image) {
    throw new AppError('Image not found', 404);
  }
  sendSuccess(res, image);
}));
```

### 3. Input Validation

```javascript
const { body, param, validationResult } = require('express-validator');

// Validation middleware
const validateEnhancementRequest = [
  body('imageId').isUUID().withMessage('Invalid image ID'),
  body('region.x').isInt({ min: 0 }).withMessage('Invalid region x coordinate'),
  body('region.y').isInt({ min: 0 }).withMessage('Invalid region y coordinate'),
  body('region.width').isInt({ min: 1 }).withMessage('Invalid region width'),
  body('region.height').isInt({ min: 1 }).withMessage('Invalid region height'),
  body('options.scale').optional().isInt({ min: 1, max: 8 }).withMessage('Scale must be 1-8'),
  
  (req, res, next) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return sendError(res, 'Validation failed', 400, errors.array());
    }
    next();
  }
];

app.post('/api/enhance', validateEnhancementRequest, enhancementHandler);
```

### 4. Security Headers

```javascript
const helmet = require('helmet');

app.use(helmet({
  contentSecurityPolicy: {
    directives: {
      defaultSrc: ["'self'"],
      styleSrc: ["'self'", "'unsafe-inline'"],
      scriptSrc: ["'self'"],
      imgSrc: ["'self'", "data:", "https:"],
    },
  },
  crossOriginEmbedderPolicy: false // For file uploads
}));
```

## Key Takeaways for Zoom and Enhance Application

1. **Use Express Router** for organizing API routes into logical modules
2. **Implement proper middleware** for CORS, validation, and error handling
3. **Handle file uploads** efficiently with Multer and proper validation
4. **Use async/await** with proper error handling for all asynchronous operations
5. **Implement consistent API responses** with standard success/error formats
6. **Add security measures** like rate limiting and input validation
7. **Use environment-based configuration** for different deployment scenarios
8. **Organize code structure** with separate files for routes, middleware, and services

Express.js provides the robust foundation needed for our image processing API, with excellent support for file handling, middleware composition, and scalable application architecture. 