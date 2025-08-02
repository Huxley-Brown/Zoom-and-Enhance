# Replicate.com API Documentation

## Overview

Replicate is a cloud platform for running machine learning models. It provides an easy-to-use API for executing various AI models, including image enhancement, super-resolution, and restoration models that are perfect for our Zoom and Enhance application.

## Getting Started

### Installation

```bash
npm install replicate
```

### Authentication

You can authenticate using an API token either by setting it as an environment variable or passing it directly to the constructor:

```javascript
// Using environment variable (recommended)
// Set REPLICATE_API_TOKEN in your environment
const Replicate = require("replicate");
const replicate = new Replicate();

// Or pass the token directly
const replicate = new Replicate({
  auth: "your-api-token-here"
});
```

### Basic Usage

```javascript
import Replicate from 'replicate';

const replicate = new Replicate({
  auth: process.env.REPLICATE_API_TOKEN
});

// Run a model and get the result
const model = "stability-ai/sdxl:8beff3369e81422112d93b89ca01426147de542cd4684c244b673b105188fe5f";
const input = { 
  prompt: "a 19th century portrait of a raccoon gentleman wearing a suit" 
};
const output = await replicate.run(model, { input });
console.log(output);
```

## Core API Methods for Image Enhancement

### 1. replicate.run() - Run Model and Wait for Result

The most common method for running models synchronously:

```javascript
const output = await replicate.run(identifier, options, progress);
```

**Parameters:**
- `identifier` (string): Model version identifier in format `{owner}/{name}:{version}`
- `options` (object):
  - `input` (object, required): Model input parameters
  - `wait` (object): Options for waiting for completion
    - `mode`: "poll" | "block" (default: "block")
    - `interval`: Polling interval in ms (default: 500)
    - `timeout`: Timeout for block mode in seconds (default: 60)
  - `webhook` (string): HTTPS URL for webhooks
  - `webhook_events_filter` (array): Events to trigger webhooks
  - `signal` (AbortSignal): For cancelling requests
- `progress` (function): Callback for real-time updates

**Example for Image Enhancement:**
```javascript
const model = "nightmareai/real-esrgan:42fed1c4974146d4d2414e2be2c5277c7fcf05fcc3a73abf41610695738c1d7b";
const input = {
  image: await fs.readFile("path/to/image.png"),
  scale: 2
};

// With progress callback
const onProgress = (prediction) => {
  console.log(`Status: ${prediction.status}`);
  if (prediction.logs) {
    const lastLog = prediction.logs.split("\n").pop();
    console.log(`Log: ${lastLog}`);
  }
};

const [output] = await replicate.run(model, { input }, onProgress);
console.log(output.url()); // Enhanced image URL
```

### 2. Background Processing with Predictions

For long-running tasks, you can create predictions that run in the background:

```javascript
// Create a prediction
let prediction = await replicate.predictions.create({
  version: "27b93a2413e7f36cd83da926f3656280b2931564ff050bf9575f1fdf9bcd7478",
  input: {
    prompt: "painting of a cat by andy warhol",
  },
});

// Check status
prediction = await replicate.predictions.get(prediction.id);
console.log(prediction.status); // "starting", "processing", "succeeded", "failed"

// Wait for completion
prediction = await replicate.wait(prediction);
console.log(prediction.output);
```

### 3. Streaming Output for Real-time Updates

For models that produce incremental output:

```javascript
const model = "meta/llama-2-70b-chat";
const options = {
  input: {
    prompt: "Describe the process of image enhancement",
  },
};

for await (const { event, data } of replicate.stream(model, options)) {
  if (event === "output") {
    process.stdout.write(data);
  } else if (event === "error") {
    console.error("Error:", data);
  } else if (event === "done") {
    console.log("\nStream completed");
    break;
  }
}
```

## Image Enhancement Models

### Real-ESRGAN for Super-Resolution

Real-ESRGAN is excellent for upscaling and enhancing image quality:

```javascript
const enhanceWithRealESRGAN = async (imageBuffer, scale = 2) => {
  const model = "nightmareai/real-esrgan:42fed1c4974146d4d2414e2be2c5277c7fcf05fcc3a73abf41610695738c1d7b";
  
  const input = {
    image: imageBuffer, // Can be Buffer, File, or URL
    scale: scale,       // 2 or 4
    face_enhance: false // Set to true for face-specific enhancement
  };

  try {
    const [output] = await replicate.run(model, { input });
    return output; // FileOutput object with .url() and .blob() methods
  } catch (error) {
    console.error('Enhancement failed:', error);
    throw error;
  }
};

// Usage
const fs = require("node:fs/promises");
const imageBuffer = await fs.readFile("low-res-image.jpg");
const enhanced = await enhanceWithRealESRGAN(imageBuffer, 2);
console.log('Enhanced image URL:', enhanced.url());
```

### GFPGAN for Face Enhancement

GFPGAN specializes in face restoration and enhancement:

```javascript
const enhanceWithGFPGAN = async (imageBuffer, version = "v1.4") => {
  const model = "tencentarc/gfpgan:9283608cc6b7be6b65a8e44983db012355fde4132009bf99d976b2f0896856a3";
  
  const input = {
    img: imageBuffer,
    version: version,  // "v1.3" or "v1.4"
    scale: 2
  };

  const output = await replicate.run(model, { input });
  return output;
};
```

### CodeFormer for Face Restoration

CodeFormer provides controllable face restoration:

```javascript
const enhanceWithCodeFormer = async (imageBuffer, fidelity = 0.7) => {
  const model = "sczhou/codeformer:7de2ea26c616d5bf2245ad0d5e24f0ff9a6204578a5c876db53142edd9d2cd56";
  
  const input = {
    image: imageBuffer,
    codeformer_fidelity: fidelity, // 0.0 (more natural) to 1.0 (more faithful)
    background_enhance: true,
    face_upsample: true,
    upscale: 2
  };

  const output = await replicate.run(model, { input });
  return output;
};
```

## Advanced Image Processing Integration

### Complete Enhancement Pipeline

Here's a complete example integrating Replicate with our Express.js backend:

```javascript
const express = require('express');
const Replicate = require('replicate');
const multer = require('multer');
const sharp = require('sharp');

const app = express();
const replicate = new Replicate({
  auth: process.env.REPLICATE_API_TOKEN
});

// Configure multer for memory storage
const upload = multer({ storage: multer.memoryStorage() });

// Enhancement service class
class ImageEnhancementService {
  constructor() {
    this.models = {
      'real-esrgan': "nightmareai/real-esrgan:42fed1c4974146d4d2414e2be2c5277c7fcf05fcc3a73abf41610695738c1d7b",
      'gfpgan': "tencentarc/gfpgan:9283608cc6b7be6b65a8e44983db012355fde4132009bf99d976b2f0896856a3",
      'codeformer': "sczhou/codeformer:7de2ea26c616d5bf2245ad0d5e24f0ff9a6204578a5c876db53142edd9d2cd56"
    };
    this.activeJobs = new Map();
  }

  async enhanceImage(imageBuffer, region, options = {}) {
    const { model = 'real-esrgan', scale = 2, ...modelOptions } = options;
    
    // Crop the region if specified
    let processedBuffer = imageBuffer;
    if (region) {
      processedBuffer = await sharp(imageBuffer)
        .extract({
          left: Math.round(region.x),
          top: Math.round(region.y),
          width: Math.round(region.width),
          height: Math.round(region.height)
        })
        .toBuffer();
    }

    // Select model and prepare input
    const modelVersion = this.models[model];
    if (!modelVersion) {
      throw new Error(`Unknown model: ${model}`);
    }

    const input = this.prepareInput(model, processedBuffer, scale, modelOptions);
    
    // Create prediction with progress tracking
    const jobId = this.generateJobId();
    const prediction = await replicate.predictions.create({
      version: modelVersion,
      input,
      webhook: process.env.WEBHOOK_URL ? `${process.env.WEBHOOK_URL}/webhook/${jobId}` : undefined
    });

    // Store job information
    this.activeJobs.set(jobId, {
      predictionId: prediction.id,
      status: 'processing',
      createdAt: new Date(),
      model,
      region
    });

    return {
      jobId,
      predictionId: prediction.id,
      status: prediction.status,
      estimatedTime: this.getEstimatedTime(model)
    };
  }

  prepareInput(model, imageBuffer, scale, options) {
    const baseInput = { image: imageBuffer, scale };

    switch (model) {
      case 'real-esrgan':
        return {
          ...baseInput,
          face_enhance: options.enhanceFaces || false
        };
      
      case 'gfpgan':
        return {
          img: imageBuffer,
          version: options.version || "v1.4",
          scale
        };
      
      case 'codeformer':
        return {
          image: imageBuffer,
          codeformer_fidelity: options.fidelity || 0.7,
          background_enhance: options.backgroundEnhance !== false,
          face_upsample: options.faceUpsample !== false,
          upscale: scale
        };
      
      default:
        return baseInput;
    }
  }

  async getJobStatus(jobId) {
    const job = this.activeJobs.get(jobId);
    if (!job) {
      throw new Error('Job not found');
    }

    const prediction = await replicate.predictions.get(job.predictionId);
    
    // Update job status
    job.status = prediction.status;
    job.progress = this.calculateProgress(prediction.status);
    
    if (prediction.status === 'succeeded') {
      job.result = prediction.output;
      job.completedAt = new Date();
    } else if (prediction.status === 'failed') {
      job.error = prediction.error;
      job.completedAt = new Date();
    }

    return {
      jobId,
      status: job.status,
      progress: job.progress,
      result: job.result,
      error: job.error,
      processingTime: job.completedAt ? 
        (job.completedAt - job.createdAt) / 1000 : null
    };
  }

  async cancelJob(jobId) {
    const job = this.activeJobs.get(jobId);
    if (!job) {
      throw new Error('Job not found');
    }

    try {
      await replicate.predictions.cancel(job.predictionId);
      job.status = 'cancelled';
      return true;
    } catch (error) {
      console.error('Failed to cancel job:', error);
      return false;
    }
  }

  calculateProgress(status) {
    const progressMap = {
      'starting': 10,
      'processing': 50,
      'succeeded': 100,
      'failed': 0,
      'cancelled': 0
    };
    return progressMap[status] || 0;
  }

  getEstimatedTime(model) {
    const timeEstimates = {
      'real-esrgan': 20,
      'gfpgan': 25,
      'codeformer': 30
    };
    return timeEstimates[model] || 30;
  }

  generateJobId() {
    return `job_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  }
}

// Initialize service
const enhancementService = new ImageEnhancementService();

// API Routes
app.post('/api/enhance', upload.single('image'), async (req, res) => {
  try {
    const { region, model, scale, ...options } = req.body;
    
    if (!req.file) {
      return res.status(400).json({ error: 'No image provided' });
    }

    const parsedRegion = region ? JSON.parse(region) : null;
    const enhancementOptions = {
      model: model || 'real-esrgan',
      scale: parseInt(scale) || 2,
      ...options
    };

    const result = await enhancementService.enhanceImage(
      req.file.buffer, 
      parsedRegion, 
      enhancementOptions
    );

    res.json({
      success: true,
      data: result
    });
  } catch (error) {
    console.error('Enhancement error:', error);
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

app.get('/api/enhance/:jobId/status', async (req, res) => {
  try {
    const { jobId } = req.params;
    const status = await enhancementService.getJobStatus(jobId);
    
    res.json({
      success: true,
      data: status
    });
  } catch (error) {
    res.status(404).json({
      success: false,
      error: error.message
    });
  }
});

app.delete('/api/enhance/:jobId', async (req, res) => {
  try {
    const { jobId } = req.params;
    const cancelled = await enhancementService.cancelJob(jobId);
    
    res.json({
      success: cancelled,
      message: cancelled ? 'Job cancelled' : 'Failed to cancel job'
    });
  } catch (error) {
    res.status(404).json({
      success: false,
      error: error.message
    });
  }
});

// Webhook endpoint for status updates
app.post('/api/webhook/:jobId', express.json(), async (req, res) => {
  try {
    const { jobId } = req.params;
    const prediction = req.body;
    
    console.log(`Webhook received for job ${jobId}:`, prediction.status);
    
    // Update job status in real-time
    // You could emit WebSocket events here for real-time UI updates
    
    res.status(200).send('OK');
  } catch (error) {
    console.error('Webhook error:', error);
    res.status(500).send('Error');
  }
});
```

## File Handling

### Working with FileOutput Objects

Replicate returns `FileOutput` objects for models that produce files:

```javascript
const [output] = await replicate.run(model, { input });

// Get the URL
const imageUrl = output.url();
console.log('Image URL:', imageUrl);

// Get as Blob (browser/Node.js with File API support)
const blob = await output.blob();

// Download the file (Node.js)
const response = await fetch(output.url());
const buffer = await response.buffer();
fs.writeFileSync('enhanced-image.png', buffer);
```

### Uploading Files to Replicate

For temporary file storage on Replicate:

```javascript
// Upload a file
const file = await fs.readFile('image.png');
const uploadedFile = await replicate.files.create(file, {
  customer_reference_id: 'my-image-123'
});

console.log('File ID:', uploadedFile.id);
console.log('File URL:', uploadedFile.urls.get);

// Use the uploaded file in a model
const output = await replicate.run(model, {
  input: {
    image: uploadedFile.urls.get
  }
});

// Clean up (files expire after 24 hours automatically)
await replicate.files.delete(uploadedFile.id);
```

## Error Handling

### Comprehensive Error Handling

```javascript
class ReplicateError extends Error {
  constructor(message, prediction = null, originalError = null) {
    super(message);
    this.name = 'ReplicateError';
    this.prediction = prediction;
    this.originalError = originalError;
  }
}

const enhanceImageSafely = async (imageBuffer, options = {}) => {
  try {
    const model = "nightmareai/real-esrgan:42fed1c4974146d4d2414e2be2c5277c7fcf05fcc3a73abf41610695738c1d7b";
    
    const input = {
      image: imageBuffer,
      scale: options.scale || 2,
      face_enhance: options.enhanceFaces || false
    };

    const [output] = await replicate.run(model, { 
      input,
      wait: {
        timeout: 300 // 5 minutes timeout
      }
    });

    return {
      success: true,
      result: output,
      url: output.url()
    };

  } catch (error) {
    console.error('Enhancement failed:', error);

    // Handle different types of errors
    if (error.message.includes('timeout')) {
      throw new ReplicateError('Enhancement timed out. Please try again with a smaller image.', null, error);
    } else if (error.message.includes('input validation')) {
      throw new ReplicateError('Invalid input parameters. Please check your image and settings.', null, error);
    } else if (error.message.includes('quota')) {
      throw new ReplicateError('API quota exceeded. Please try again later.', null, error);
    } else {
      throw new ReplicateError('Enhancement failed due to an unknown error.', null, error);
    }
  }
};

// Usage with error handling
const handleEnhancement = async (imageBuffer) => {
  try {
    const result = await enhanceImageSafely(imageBuffer, { scale: 2 });
    console.log('Enhancement successful:', result.url);
    return result;
  } catch (error) {
    if (error instanceof ReplicateError) {
      console.error('Replicate error:', error.message);
      // Handle specific Replicate errors
    } else {
      console.error('Unexpected error:', error);
      // Handle other errors
    }
    throw error;
  }
};
```

## Model Discovery and Management

### Finding Available Models

```javascript
// List all public models
const models = await replicate.models.list();
console.log('Available models:', models.results.length);

// Search for specific models
const imageModels = await replicate.models.search('image enhancement');
console.log('Image enhancement models:', imageModels.results);

// Get model details
const modelInfo = await replicate.models.get('nightmareai', 'real-esrgan');
console.log('Model info:', modelInfo);
console.log('Latest version:', modelInfo.latest_version.id);

// Get model versions
const versions = await replicate.models.versions.list('nightmareai', 'real-esrgan');
console.log('Available versions:', versions.results);

// Get specific version details
const versionInfo = await replicate.models.versions.get(
  'nightmareai', 
  'real-esrgan', 
  '42fed1c4974146d4d2414e2be2c5277c7fcf05fcc3a73abf41610695738c1d7b'
);
console.log('Version schema:', versionInfo.openapi_schema);
```

### Hardware Information

```javascript
// List available hardware
const hardware = await replicate.hardware.list();
console.log('Available hardware:');
hardware.forEach(h => {
  console.log(`- ${h.name}: ${h.sku}`);
});
```

## TypeScript Support

Replicate provides excellent TypeScript support:

```typescript
import Replicate, { type Prediction } from 'replicate';

interface EnhancementOptions {
  model: 'real-esrgan' | 'gfpgan' | 'codeformer';
  scale: 2 | 4;
  enhanceFaces?: boolean;
  fidelity?: number;
}

interface EnhancementResult {
  jobId: string;
  predictionId: string;
  status: string;
  estimatedTime: number;
}

const replicate = new Replicate({
  auth: process.env.REPLICATE_API_TOKEN
});

const enhanceImage = async (
  imageBuffer: Buffer, 
  options: EnhancementOptions
): Promise<EnhancementResult> => {
  const model = "nightmareai/real-esrgan:42fed1c4974146d4d2414e2be2c5277c7fcf05fcc3a73abf41610695738c1d7b";
  
  const prediction: Prediction = await replicate.predictions.create({
    version: model,
    input: {
      image: imageBuffer,
      scale: options.scale,
      face_enhance: options.enhanceFaces || false
    }
  });

  return {
    jobId: `job_${Date.now()}`,
    predictionId: prediction.id,
    status: prediction.status,
    estimatedTime: 30
  };
};

// Progress callback with types
const onProgress = (prediction: Prediction): void => {
  console.log(`Status: ${prediction.status}`);
  if (prediction.logs) {
    const lastLog = prediction.logs.split('\n').pop();
    console.log(`Log: ${lastLog}`);
  }
};
```

## Best Practices for Image Enhancement

### 1. Image Preprocessing

```javascript
const preprocessImage = async (imageBuffer, maxDimension = 2048) => {
  const image = sharp(imageBuffer);
  const metadata = await image.metadata();
  
  // Resize if too large
  if (metadata.width > maxDimension || metadata.height > maxDimension) {
    const resized = await image
      .resize(maxDimension, maxDimension, { 
        fit: 'inside',
        withoutEnlargement: true 
      })
      .toBuffer();
    return resized;
  }
  
  return imageBuffer;
};
```

### 2. Model Selection Logic

```javascript
const selectOptimalModel = (imageBuffer, region, userPreferences = {}) => {
  const hasLargeFaces = detectLargeFaces(region); // Implement face detection
  const imageSize = imageBuffer.length;
  
  if (hasLargeFaces && userPreferences.prioritizeFaces) {
    return 'gfpgan';
  } else if (userPreferences.controlFidelity) {
    return 'codeformer';
  } else if (imageSize < 1024 * 1024) { // < 1MB, likely needs general enhancement
    return 'real-esrgan';
  } else {
    return 'real-esrgan'; // Default choice
  }
};
```

### 3. Retry Logic with Exponential Backoff

```javascript
const enhanceWithRetry = async (imageBuffer, options, maxRetries = 3) => {
  let lastError;
  
  for (let attempt = 1; attempt <= maxRetries; attempt++) {
    try {
      const result = await enhanceImage(imageBuffer, options);
      return result; // Success
    } catch (error) {
      lastError = error;
      
      if (attempt === maxRetries) {
        break; // Final attempt failed
      }
      
      // Wait with exponential backoff
      const delay = Math.min(1000 * Math.pow(2, attempt - 1), 10000);
      console.log(`Attempt ${attempt} failed, retrying in ${delay}ms...`);
      await new Promise(resolve => setTimeout(resolve, delay));
    }
  }
  
  throw new Error(`Enhancement failed after ${maxRetries} attempts: ${lastError.message}`);
};
```

### 4. Rate Limiting and Quota Management

```javascript
class RateLimitedReplicateService {
  constructor(apiToken, rateLimit = 10) {
    this.replicate = new Replicate({ auth: apiToken });
    this.requestQueue = [];
    this.activeRequests = 0;
    this.maxConcurrent = rateLimit;
    this.quotaUsed = 0;
    this.quotaLimit = 1000; // Set based on your plan
  }

  async enhanceImage(imageBuffer, options) {
    return new Promise((resolve, reject) => {
      this.requestQueue.push({ imageBuffer, options, resolve, reject });
      this.processQueue();
    });
  }

  async processQueue() {
    if (this.activeRequests >= this.maxConcurrent || this.requestQueue.length === 0) {
      return;
    }

    if (this.quotaUsed >= this.quotaLimit) {
      throw new Error('API quota exceeded');
    }

    const { imageBuffer, options, resolve, reject } = this.requestQueue.shift();
    this.activeRequests++;

    try {
      const result = await this._enhanceImage(imageBuffer, options);
      this.quotaUsed++;
      resolve(result);
    } catch (error) {
      reject(error);
    } finally {
      this.activeRequests--;
      setTimeout(() => this.processQueue(), 100); // Small delay between requests
    }
  }

  async _enhanceImage(imageBuffer, options) {
    // Actual enhancement implementation
    const model = "nightmareai/real-esrgan:42fed1c4974146d4d2414e2be2c5277c7fcf05fcc3a73abf41610695738c1d7b";
    const [output] = await this.replicate.run(model, {
      input: {
        image: imageBuffer,
        scale: options.scale || 2
      }
    });
    return output;
  }
}
```

## Key Takeaways for Zoom and Enhance Application

1. **Use `replicate.run()` for simple synchronous operations** - Best for small images and immediate results
2. **Use prediction API for background processing** - Better for larger images and long-running tasks
3. **Implement proper error handling** - Network issues and model failures are common
4. **Choose the right model for the task** - Real-ESRGAN for general enhancement, GFPGAN for faces
5. **Preprocess images appropriately** - Resize large images to prevent timeouts
6. **Use webhooks for real-time updates** - Better user experience for long-running enhancements
7. **Implement rate limiting** - Respect API quotas and avoid overwhelming the service
8. **Cache results when possible** - Avoid reprocessing the same images

Replicate provides a powerful and flexible platform for integrating AI image enhancement into our application, with excellent Node.js support and comprehensive documentation. 