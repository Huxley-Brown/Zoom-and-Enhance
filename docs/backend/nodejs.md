# Node.js: Server-Side JavaScript Runtime

> **Comprehensive guide to Node.js for the "Zoom and Enhance" application**
> 
> **Focus**: HTTP server development, file system operations, streams, and buffer handling

## 📚 Overview

Node.js is a JavaScript runtime built on Chrome's V8 JavaScript engine that enables server-side JavaScript development. For our "zoom and enhance" application, Node.js provides:

- **HTTP Server**: Handle image upload and processing requests
- **File System**: Manage uploaded images and temporary files
- **Streams**: Efficiently process large image files
- **Buffer Operations**: Handle binary image data
- **Asynchronous Processing**: Non-blocking I/O for better performance

## 🚀 Getting Started

### Basic HTTP Server
```javascript
const http = require('node:http');

const server = http.createServer((req, res) => {
  res.writeHead(200, { 'Content-Type': 'text/plain' });
  res.end('Hello, World!');
});

server.listen(3000, () => {
  console.log('Server running on port 3000');
});
```

### Modern ES Module Syntax
```javascript
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';

const server = createServer(async (req, res) => {
  try {
    const data = await readFile('index.html');
    res.writeHead(200, { 'Content-Type': 'text/html' });
    res.end(data);
  } catch (error) {
    res.writeHead(404);
    res.end('File not found');
  }
});
```

## 🌐 HTTP Server for Image Processing

### Basic Image Upload Server
```javascript
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const { pipeline } = require('node:stream');

const server = http.createServer((req, res) => {
  // Set CORS headers
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

  if (req.method === 'OPTIONS') {
    res.writeHead(200);
    res.end();
    return;
  }

  if (req.method === 'POST' && req.url === '/upload') {
    handleImageUpload(req, res);
  } else if (req.method === 'GET') {
    serveStaticFile(req, res);
  } else {
    res.writeHead(404);
    res.end('Not Found');
  }
});

function handleImageUpload(req, res) {
  const filename = `upload_${Date.now()}.jpg`;
  const filepath = path.join('uploads', filename);
  
  const writeStream = fs.createWriteStream(filepath);
  
  pipeline(req, writeStream, (err) => {
    if (err) {
      console.error('Upload failed:', err);
      res.writeHead(500);
      res.end('Upload failed');
      return;
    }
    
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ 
      success: true, 
      filename,
      message: 'File uploaded successfully' 
    }));
  });
}
```

### Handling JSON and Form Data
```javascript
function parseBody(req) {
  return new Promise((resolve, reject) => {
    let body = '';
    
    req.setEncoding('utf8');
    
    req.on('data', (chunk) => {
      body += chunk;
    });
    
    req.on('end', () => {
      try {
        const contentType = req.headers['content-type'];
        
        if (contentType && contentType.includes('application/json')) {
          resolve(JSON.parse(body));
        } else {
          resolve(body);
        }
      } catch (error) {
        reject(error);
      }
    });
    
    req.on('error', reject);
  });
}

// Usage in request handler
async function handleRequest(req, res) {
  try {
    const data = await parseBody(req);
    
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ received: data }));
    
  } catch (error) {
    res.writeHead(400);
    res.end('Bad Request');
  }
}
```

### Content Compression
```javascript
const zlib = require('node:zlib');
const { pipeline } = require('node:stream');

function createCompressionHandler() {
  return (req, res) => {
    const raw = fs.createReadStream('large-image.jpg');
    const acceptEncoding = req.headers['accept-encoding'] || '';

    res.setHeader('Vary', 'Accept-Encoding');

    const onError = (err) => {
      if (err) {
        res.end();
        console.error('Compression error:', err);
      }
    };

    if (/gzip/.test(acceptEncoding)) {
      res.writeHead(200, { 'Content-Encoding': 'gzip' });
      pipeline(raw, zlib.createGzip(), res, onError);
    } else if (/deflate/.test(acceptEncoding)) {
      res.writeHead(200, { 'Content-Encoding': 'deflate' });
      pipeline(raw, zlib.createDeflate(), res, onError);
    } else {
      res.writeHead(200, {});
      pipeline(raw, res, onError);
    }
  };
}
```

## 📁 File System Operations

### Reading Files
```javascript
const fs = require('node:fs');
const fsPromises = require('node:fs/promises');

// Synchronous (blocking)
try {
  const data = fs.readFileSync('image.jpg');
  console.log('File size:', data.length);
} catch (error) {
  console.error('Read error:', error);
}

// Asynchronous with callbacks
fs.readFile('image.jpg', (err, data) => {
  if (err) {
    console.error('Read error:', err);
    return;
  }
  console.log('File size:', data.length);
});

// Asynchronous with promises
async function readImageFile(filepath) {
  try {
    const data = await fsPromises.readFile(filepath);
    return data;
  } catch (error) {
    console.error('Read error:', error);
    throw error;
  }
}
```

### Writing Files
```javascript
// Write buffer to file
async function saveImageBuffer(buffer, filename) {
  try {
    await fsPromises.writeFile(filename, buffer);
    console.log('Image saved successfully');
  } catch (error) {
    console.error('Save error:', error);
    throw error;
  }
}

// Write with specific options
async function saveWithOptions(data, filename) {
  const options = {
    encoding: null, // For binary data
    mode: 0o644,   // File permissions
    flag: 'w'      // Write mode
  };
  
  await fsPromises.writeFile(filename, data, options);
}
```

### File Metadata and Statistics
```javascript
async function getFileInfo(filepath) {
  try {
    const stats = await fsPromises.stat(filepath);
    
    return {
      size: stats.size,
      isFile: stats.isFile(),
      isDirectory: stats.isDirectory(),
      created: stats.birthtime,
      modified: stats.mtime,
      permissions: stats.mode
    };
  } catch (error) {
    console.error('Stat error:', error);
    return null;
  }
}

// Check if file exists
async function fileExists(filepath) {
  try {
    await fsPromises.access(filepath, fs.constants.F_OK);
    return true;
  } catch {
    return false;
  }
}
```

### Directory Operations
```javascript
// Create directory structure
async function ensureDirectory(dirPath) {
  try {
    await fsPromises.mkdir(dirPath, { recursive: true });
  } catch (error) {
    if (error.code !== 'EEXIST') {
      throw error;
    }
  }
}

// List directory contents
async function listDirectory(dirPath) {
  try {
    const files = await fsPromises.readdir(dirPath);
    const fileInfo = await Promise.all(
      files.map(async (file) => {
        const filepath = path.join(dirPath, file);
        const stats = await fsPromises.stat(filepath);
        return {
          name: file,
          size: stats.size,
          isFile: stats.isFile(),
          modified: stats.mtime
        };
      })
    );
    return fileInfo;
  } catch (error) {
    console.error('Directory list error:', error);
    return [];
  }
}

// Clean up old files
async function cleanupOldFiles(dirPath, maxAge = 24 * 60 * 60 * 1000) {
  try {
    const files = await fsPromises.readdir(dirPath);
    const now = Date.now();
    
    for (const file of files) {
      const filepath = path.join(dirPath, file);
      const stats = await fsPromises.stat(filepath);
      
      if (now - stats.mtime.getTime() > maxAge) {
        await fsPromises.unlink(filepath);
        console.log('Deleted old file:', file);
      }
    }
  } catch (error) {
    console.error('Cleanup error:', error);
  }
}
```

## 🌊 Streams for Large File Handling

### File Streams
```javascript
const fs = require('node:fs');
const { pipeline } = require('node:stream');

// Create readable stream
function createImageReadStream(filepath) {
  return fs.createReadStream(filepath, {
    highWaterMark: 64 * 1024 // 64KB chunks
  });
}

// Create writable stream
function createImageWriteStream(filepath) {
  return fs.createWriteStream(filepath);
}

// Copy file using streams
async function copyFile(source, destination) {
  const readStream = fs.createReadStream(source);
  const writeStream = fs.createWriteStream(destination);
  
  return new Promise((resolve, reject) => {
    pipeline(readStream, writeStream, (err) => {
      if (err) {
        reject(err);
      } else {
        resolve();
      }
    });
  });
}
```

### Transform Streams
```javascript
const { Transform } = require('node:stream');

// Create a transform stream for image processing
class ImageTransform extends Transform {
  constructor(options = {}) {
    super(options);
    this.processedBytes = 0;
  }
  
  _transform(chunk, encoding, callback) {
    // Process chunk (e.g., apply filters, resize, etc.)
    this.processedBytes += chunk.length;
    
    // For demonstration, just pass through
    this.push(chunk);
    callback();
  }
  
  _final(callback) {
    console.log(`Processed ${this.processedBytes} bytes`);
    callback();
  }
}

// Usage
function processImageStream(inputPath, outputPath) {
  const readStream = fs.createReadStream(inputPath);
  const transform = new ImageTransform();
  const writeStream = fs.createWriteStream(outputPath);
  
  return pipeline(readStream, transform, writeStream);
}
```

### Stream Utilities
```javascript
const { Readable, Writable } = require('node:stream');

// Convert buffer to readable stream
function bufferToStream(buffer) {
  return Readable.from(buffer);
}

// Collect stream data into buffer
function streamToBuffer(stream) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    
    stream.on('data', (chunk) => chunks.push(chunk));
    stream.on('end', () => resolve(Buffer.concat(chunks)));
    stream.on('error', reject);
  });
}

// Progress tracking wrapper
class ProgressStream extends Transform {
  constructor(total, onProgress) {
    super();
    this.total = total;
    this.processed = 0;
    this.onProgress = onProgress;
  }
  
  _transform(chunk, encoding, callback) {
    this.processed += chunk.length;
    const progress = (this.processed / this.total) * 100;
    
    if (this.onProgress) {
      this.onProgress(progress);
    }
    
    this.push(chunk);
    callback();
  }
}
```

## 🗃️ Buffer Operations for Image Data

### Creating and Manipulating Buffers
```javascript
// Create buffer from different sources
const buffer1 = Buffer.from('hello', 'utf8');
const buffer2 = Buffer.from([0x68, 0x65, 0x6c, 0x6c, 0x6f]);
const buffer3 = Buffer.alloc(1024); // Empty buffer
const buffer4 = Buffer.allocUnsafe(1024); // Uninitialized buffer (faster)

// Buffer operations for image data
function processImageBuffer(imageBuffer) {
  // Get buffer info
  console.log('Buffer size:', imageBuffer.length);
  console.log('Buffer type:', typeof imageBuffer);
  
  // Read specific bytes (useful for image headers)
  const header = imageBuffer.subarray(0, 10);
  console.log('Header bytes:', header);
  
  // Check for image type by magic bytes
  const isJPEG = imageBuffer[0] === 0xFF && imageBuffer[1] === 0xD8;
  const isPNG = imageBuffer.subarray(0, 4).equals(Buffer.from([0x89, 0x50, 0x4E, 0x47]));
  
  return { isJPEG, isPNG };
}
```

### Buffer Conversion Utilities
```javascript
// Convert buffer to different formats
function convertBuffer(buffer, format) {
  switch (format) {
    case 'base64':
      return buffer.toString('base64');
      
    case 'hex':
      return buffer.toString('hex');
      
    case 'dataurl':
      const mimeType = detectMimeType(buffer);
      return `data:${mimeType};base64,${buffer.toString('base64')}`;
      
    default:
      return buffer;
  }
}

function detectMimeType(buffer) {
  const header = buffer.subarray(0, 4);
  
  if (header[0] === 0xFF && header[1] === 0xD8) {
    return 'image/jpeg';
  } else if (header.equals(Buffer.from([0x89, 0x50, 0x4E, 0x47]))) {
    return 'image/png';
  } else if (header.subarray(0, 3).equals(Buffer.from([0x47, 0x49, 0x46]))) {
    return 'image/gif';
  } else {
    return 'application/octet-stream';
  }
}

// Split buffer into chunks
function* chunkBuffer(buffer, chunkSize = 1024) {
  let offset = 0;
  while (offset < buffer.length) {
    yield buffer.subarray(offset, offset + chunkSize);
    offset += chunkSize;
  }
}
```

## 🔗 Integration Patterns

### Complete Image Upload Handler
```javascript
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');

class ImageUploadHandler {
  constructor(uploadDir = 'uploads') {
    this.uploadDir = uploadDir;
    this.ensureUploadDir();
  }
  
  async ensureUploadDir() {
    try {
      await fsPromises.mkdir(this.uploadDir, { recursive: true });
    } catch (error) {
      console.error('Failed to create upload directory:', error);
    }
  }
  
  generateFilename(originalName, extension) {
    const timestamp = Date.now();
    const random = crypto.randomBytes(4).toString('hex');
    return `${timestamp}_${random}.${extension}`;
  }
  
  detectImageType(buffer) {
    if (buffer[0] === 0xFF && buffer[1] === 0xD8) {
      return { type: 'jpeg', extension: 'jpg' };
    } else if (buffer.subarray(0, 4).equals(Buffer.from([0x89, 0x50, 0x4E, 0x47]))) {
      return { type: 'png', extension: 'png' };
    } else if (buffer.subarray(0, 3).equals(Buffer.from([0x47, 0x49, 0x46]))) {
      return { type: 'gif', extension: 'gif' };
    } else {
      return null;
    }
  }
  
  async handleUpload(req, res) {
    try {
      const chunks = [];
      let totalSize = 0;
      const maxSize = 10 * 1024 * 1024; // 10MB limit
      
      req.on('data', (chunk) => {
        totalSize += chunk.length;
        
        if (totalSize > maxSize) {
          res.writeHead(413);
          res.end('File too large');
          return;
        }
        
        chunks.push(chunk);
      });
      
      req.on('end', async () => {
        const buffer = Buffer.concat(chunks);
        const imageType = this.detectImageType(buffer);
        
        if (!imageType) {
          res.writeHead(400);
          res.end('Invalid image format');
          return;
        }
        
        const filename = this.generateFilename('upload', imageType.extension);
        const filepath = path.join(this.uploadDir, filename);
        
        await fsPromises.writeFile(filepath, buffer);
        
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({
          success: true,
          filename,
          size: buffer.length,
          type: imageType.type
        }));
      });
      
      req.on('error', (error) => {
        console.error('Upload error:', error);
        res.writeHead(500);
        res.end('Upload failed');
      });
      
    } catch (error) {
      console.error('Handler error:', error);
      res.writeHead(500);
      res.end('Server error');
    }
  }
}
```

### Image Processing Pipeline
```javascript
class ImageProcessingPipeline {
  constructor() {
    this.uploadHandler = new ImageUploadHandler();
    this.tempDir = path.join(__dirname, 'temp');
  }
  
  async processRequest(req, res) {
    const url = new URL(req.url, `http://${req.headers.host}`);
    const pathname = url.pathname;
    
    switch (pathname) {
      case '/upload':
        if (req.method === 'POST') {
          await this.uploadHandler.handleUpload(req, res);
        } else {
          this.sendError(res, 405, 'Method not allowed');
        }
        break;
        
      case '/process':
        if (req.method === 'POST') {
          await this.handleProcessing(req, res);
        } else {
          this.sendError(res, 405, 'Method not allowed');
        }
        break;
        
      case '/download':
        if (req.method === 'GET') {
          await this.handleDownload(req, res, url.searchParams);
        } else {
          this.sendError(res, 405, 'Method not allowed');
        }
        break;
        
      default:
        this.sendError(res, 404, 'Not found');
    }
  }
  
  async handleProcessing(req, res) {
    try {
      const data = await this.parseJSON(req);
      const { filename, operation } = data;
      
      const inputPath = path.join(this.uploadHandler.uploadDir, filename);
      const exists = await this.fileExists(inputPath);
      
      if (!exists) {
        this.sendError(res, 404, 'File not found');
        return;
      }
      
      // Process based on operation type
      let result;
      switch (operation.type) {
        case 'crop':
          result = await this.cropImage(inputPath, operation.params);
          break;
        case 'resize':
          result = await this.resizeImage(inputPath, operation.params);
          break;
        default:
          this.sendError(res, 400, 'Unknown operation');
          return;
      }
      
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify(result));
      
    } catch (error) {
      console.error('Processing error:', error);
      this.sendError(res, 500, 'Processing failed');
    }
  }
  
  async parseJSON(req) {
    const chunks = [];
    
    for await (const chunk of req) {
      chunks.push(chunk);
    }
    
    const data = Buffer.concat(chunks).toString();
    return JSON.parse(data);
  }
  
  async fileExists(filepath) {
    try {
      await fsPromises.access(filepath);
      return true;
    } catch {
      return false;
    }
  }
  
  sendError(res, statusCode, message) {
    res.writeHead(statusCode, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ error: message }));
  }
}
```

## 🧪 Testing Patterns

### Unit Tests for File Operations
```javascript
const assert = require('node:assert');
const fs = require('node:fs/promises');
const path = require('node:path');

async function testFileOperations() {
  const testDir = path.join(__dirname, 'test-temp');
  
  try {
    // Setup
    await fs.mkdir(testDir, { recursive: true });
    
    // Test file write/read
    const testData = Buffer.from('test image data');
    const testFile = path.join(testDir, 'test.jpg');
    
    await fs.writeFile(testFile, testData);
    const readData = await fs.readFile(testFile);
    
    assert(testData.equals(readData), 'File read/write failed');
    
    // Test file stats
    const stats = await fs.stat(testFile);
    assert(stats.size === testData.length, 'File size mismatch');
    
    console.log('All file operation tests passed');
    
  } finally {
    // Cleanup
    try {
      await fs.rm(testDir, { recursive: true });
    } catch (error) {
      console.error('Cleanup failed:', error);
    }
  }
}
```

### HTTP Server Testing
```javascript
const http = require('node:http');
const assert = require('node:assert');

function testHttpServer() {
  return new Promise((resolve, reject) => {
    const server = http.createServer((req, res) => {
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ message: 'test response' }));
    });
    
    server.listen(0, () => {
      const port = server.address().port;
      
      // Make test request
      const options = {
        hostname: 'localhost',
        port: port,
        path: '/',
        method: 'GET'
      };
      
      const req = http.request(options, (res) => {
        let data = '';
        
        res.on('data', (chunk) => {
          data += chunk;
        });
        
        res.on('end', () => {
          try {
            const response = JSON.parse(data);
            assert(response.message === 'test response', 'Response mismatch');
            
            server.close();
            resolve();
          } catch (error) {
            server.close();
            reject(error);
          }
        });
      });
      
      req.on('error', (error) => {
        server.close();
        reject(error);
      });
      
      req.end();
    });
  });
}
```

## 🔧 Performance Optimization

### Memory Management
```javascript
// Use streams for large files
function processLargeFile(inputPath, outputPath) {
  return new Promise((resolve, reject) => {
    const readStream = fs.createReadStream(inputPath, {
      highWaterMark: 64 * 1024 // 64KB chunks
    });
    
    const writeStream = fs.createWriteStream(outputPath);
    
    pipeline(readStream, writeStream, (err) => {
      if (err) reject(err);
      else resolve();
    });
  });
}

// Buffer pooling for frequently allocated buffers
const bufferPool = [];
const POOL_SIZE = 10;
const BUFFER_SIZE = 64 * 1024;

function getBuffer() {
  if (bufferPool.length > 0) {
    return bufferPool.pop();
  }
  return Buffer.allocUnsafe(BUFFER_SIZE);
}

function returnBuffer(buffer) {
  if (bufferPool.length < POOL_SIZE) {
    bufferPool.push(buffer);
  }
}
```

### Concurrent Operations
```javascript
const { Worker, isMainThread, parentPort, workerData } = require('node:worker_threads');

// Main thread
if (isMainThread) {
  async function processImagesInParallel(imagePaths) {
    const maxWorkers = require('node:os').cpus().length;
    const workers = [];
    const results = [];
    
    for (let i = 0; i < Math.min(maxWorkers, imagePaths.length); i++) {
      const worker = new Worker(__filename, {
        workerData: { imagePath: imagePaths[i] }
      });
      
      workers.push(
        new Promise((resolve, reject) => {
          worker.on('message', resolve);
          worker.on('error', reject);
        })
      );
    }
    
    const workerResults = await Promise.all(workers);
    return workerResults;
  }
} else {
  // Worker thread
  const { imagePath } = workerData;
  
  // Process image in worker
  fs.readFile(imagePath, (err, data) => {
    if (err) {
      parentPort.postMessage({ error: err.message });
      return;
    }
    
    // Simulate processing
    const result = {
      path: imagePath,
      size: data.length,
      processed: true
    };
    
    parentPort.postMessage(result);
  });
}
```

## 📚 Additional Resources

- **Official Documentation**: [nodejs.org/docs](https://nodejs.org/docs/)
- **API Reference**: Complete Node.js API documentation
- **Best Practices**: Node.js performance and security guidelines
- **Modules**: Understanding CommonJS and ES modules
- **Debugging**: Tools and techniques for Node.js debugging

This comprehensive Node.js documentation provides the foundation for building the server-side components of the "zoom and enhance" application. 