# Sharp.js: High-Performance Image Processing

> **Comprehensive guide to Sharp.js for the "Zoom and Enhance" application**
> 
> **Focus**: Server-side image processing, resizing, cropping, format conversion, and optimization

## 📚 Overview

Sharp.js is a high-performance Node.js image processing library, powered by libvips. It's the fastest module to resize JPEG, PNG, WebP, AVIF and TIFF images and is perfect for our "zoom and enhance" application's backend processing needs:

- **Image Resizing**: Efficient scaling for different display sizes
- **Region Extraction**: Precise cropping for selected areas
- **Format Conversion**: Convert between image formats
- **Optimization**: Compress and optimize images for web delivery
- **Metadata Handling**: Preserve or modify image metadata

## 🚀 Installation and Setup

### Installation
```bash
npm install sharp
```

### Basic Import
```javascript
const sharp = require('sharp');
// or
import sharp from 'sharp';
```

### Basic Usage
```javascript
sharp('input.jpg')
  .resize(300, 200)
  .toFile('output.jpg', (err, info) => {
    if (err) throw err;
    console.log(info);
  });
```

## 🖼️ Image Loading and Basic Operations

### Loading Images from Different Sources

#### From File Path
```javascript
const image = sharp('path/to/image.jpg');
```

#### From Buffer
```javascript
const inputBuffer = fs.readFileSync('image.jpg');
const image = sharp(inputBuffer);
```

#### From URL (with fetch)
```javascript
const response = await fetch('https://example.com/image.jpg');
const arrayBuffer = await response.arrayBuffer();
const buffer = Buffer.from(arrayBuffer);
const image = sharp(buffer);
```

#### From Request Stream (Express)
```javascript
app.post('/upload', (req, res) => {
  sharp()
    .resize(800, 600)
    .pipe(res);
  
  req.pipe(sharp());
});
```

### Getting Image Metadata
```javascript
async function getImageInfo(imagePath) {
  const metadata = await sharp(imagePath).metadata();
  
  console.log({
    format: metadata.format,
    width: metadata.width,
    height: metadata.height,
    channels: metadata.channels,
    density: metadata.density,
    hasAlpha: metadata.hasAlpha,
    hasProfile: metadata.hasProfile
  });
  
  return metadata;
}
```

## ✂️ Image Cropping and Region Extraction

### Basic Region Extraction
```javascript
// Extract a specific region from an image
async function extractRegion(inputPath, region, outputPath) {
  const { left, top, width, height } = region;
  
  await sharp(inputPath)
    .extract({ left, top, width, height })
    .toFile(outputPath);
}

// Usage
await extractRegion('image.jpg', {
  left: 100,
  top: 50,
  width: 200,
  height: 150
}, 'extracted-region.jpg');
```

### Extract with Resize
```javascript
// Extract a region and then resize it
async function extractAndResize(inputPath, region, targetSize, outputPath) {
  await sharp(inputPath)
    .extract({ 
      left: region.left, 
      top: region.top, 
      width: region.width, 
      height: region.height 
    })
    .resize(targetSize.width, targetSize.height)
    .toFile(outputPath);
}
```

### Extract Multiple Regions
```javascript
async function extractMultipleRegions(inputPath, regions) {
  const image = sharp(inputPath);
  const results = [];
  
  for (let i = 0; i < regions.length; i++) {
    const region = regions[i];
    const outputPath = `region_${i}.jpg`;
    
    await image
      .clone()
      .extract({
        left: region.left,
        top: region.top,
        width: region.width,
        height: region.height
      })
      .toFile(outputPath);
      
    results.push({ region, outputPath });
  }
  
  return results;
}
```

### Smart Cropping with Entropy
```javascript
// Automatic cropping based on image entropy (interesting areas)
async function smartCrop(inputPath, targetWidth, targetHeight, outputPath) {
  await sharp(inputPath)
    .resize({
      width: targetWidth,
      height: targetHeight,
      fit: sharp.fit.cover,
      position: sharp.strategy.entropy
    })
    .toFile(outputPath);
}
```

## 🔄 Image Resizing and Scaling

### Basic Resizing
```javascript
// Resize maintaining aspect ratio
await sharp(input)
  .resize({ width: 800 })  // height auto-calculated
  .toFile(output);

await sharp(input)
  .resize({ height: 600 }) // width auto-calculated
  .toFile(output);
```

### Resize with Different Fit Options
```javascript
// Cover (crop to fit exactly)
await sharp(input)
  .resize(400, 300, {
    fit: sharp.fit.cover,
    position: 'center'
  })
  .toFile(output);

// Contain (letterbox/pillarbox)
await sharp(input)
  .resize(400, 300, {
    fit: sharp.fit.contain,
    background: { r: 255, g: 255, b: 255, alpha: 1 }
  })
  .toFile(output);

// Fill (stretch to fit)
await sharp(input)
  .resize(400, 300, {
    fit: sharp.fit.fill
  })
  .toFile(output);
```

### Conditional Resizing
```javascript
// Only resize if larger than target
await sharp(input)
  .resize(800, 600, {
    fit: sharp.fit.inside,
    withoutEnlargement: true
  })
  .toFile(output);

// Only resize if smaller than target
await sharp(input)
  .resize(800, 600, {
    fit: sharp.fit.outside,
    withoutReduction: true
  })
  .toFile(output);
```

## 🎨 Format Conversion and Optimization

### Convert Between Formats
```javascript
// Convert to different formats
await sharp(input)
  .jpeg({ quality: 90, mozjpeg: true })
  .toFile('output.jpg');

await sharp(input)
  .png({ palette: true })
  .toFile('output.png');

await sharp(input)
  .webp({ quality: 80, lossless: false })
  .toFile('output.webp');

await sharp(input)
  .avif({ quality: 50 })
  .toFile('output.avif');
```

### Optimize for Web
```javascript
async function optimizeForWeb(inputPath, outputPath, format = 'jpeg') {
  const optimized = sharp(inputPath);
  
  switch (format) {
    case 'jpeg':
      await optimized
        .jpeg({ 
          quality: 85, 
          progressive: true,
          mozjpeg: true 
        })
        .toFile(outputPath);
      break;
      
    case 'webp':
      await optimized
        .webp({ 
          quality: 80,
          reductionEffort: 6 
        })
        .toFile(outputPath);
      break;
      
    case 'avif':
      await optimized
        .avif({ 
          quality: 60,
          effort: 4 
        })
        .toFile(outputPath);
      break;
  }
}
```

### Create Multiple Sizes
```javascript
async function createMultipleSizes(inputPath, baseName) {
  const sizes = [
    { width: 400, suffix: 'thumb' },
    { width: 800, suffix: 'medium' },
    { width: 1200, suffix: 'large' },
    { width: 1920, suffix: 'xlarge' }
  ];
  
  const promises = sizes.map(size => 
    sharp(inputPath)
      .resize({ width: size.width, withoutEnlargement: true })
      .jpeg({ quality: 85 })
      .toFile(`${baseName}-${size.suffix}.jpg`)
  );
  
  await Promise.all(promises);
}
```

## 🛠️ Advanced Processing for Enhancement Workflow

### Prepare Image for AI Processing
```javascript
async function prepareForAI(inputPath, maxDimension = 1024) {
  const metadata = await sharp(inputPath).metadata();
  
  // Calculate scaling to keep within maxDimension
  const scale = Math.min(
    maxDimension / metadata.width,
    maxDimension / metadata.height,
    1 // Don't upscale
  );
  
  const targetWidth = Math.round(metadata.width * scale);
  const targetHeight = Math.round(metadata.height * scale);
  
  return await sharp(inputPath)
    .resize(targetWidth, targetHeight)
    .removeAlpha() // Some AI models prefer RGB
    .toFormat('jpeg', { quality: 95 })
    .toBuffer();
}
```

### Combine Enhanced Region Back to Original
```javascript
async function combineEnhancedRegion(originalPath, enhancedBuffer, region, outputPath) {
  const original = sharp(originalPath);
  const enhanced = sharp(enhancedBuffer);
  
  // Resize enhanced image to match original region size
  const resizedEnhanced = await enhanced
    .resize(region.width, region.height, {
      fit: sharp.fit.fill,
      kernel: sharp.kernel.lanczos3
    })
    .toBuffer();
  
  // Composite enhanced region onto original
  await original
    .composite([{
      input: resizedEnhanced,
      left: region.left,
      top: region.top,
      blend: 'over'
    }])
    .toFile(outputPath);
}
```

### Blend Multiple Enhanced Regions
```javascript
async function blendMultipleRegions(originalPath, enhancedRegions, outputPath) {
  const compositeOps = enhancedRegions.map(region => ({
    input: region.enhancedBuffer,
    left: region.coordinates.left,
    top: region.coordinates.top,
    blend: 'over'
  }));
  
  await sharp(originalPath)
    .composite(compositeOps)
    .toFile(outputPath);
}
```

## 🎯 Express.js Integration

### File Upload Handler
```javascript
const multer = require('multer');
const sharp = require('sharp');

// Configure multer for memory storage
const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 10 * 1024 * 1024 // 10MB
  },
  fileFilter: (req, file, cb) => {
    if (file.mimetype.startsWith('image/')) {
      cb(null, true);
    } else {
      cb(new Error('Not an image file'));
    }
  }
});

// Upload and process endpoint
app.post('/upload', upload.single('image'), async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ error: 'No image file provided' });
    }
    
    // Process the uploaded image
    const metadata = await sharp(req.file.buffer).metadata();
    
    // Create optimized version
    const optimizedBuffer = await sharp(req.file.buffer)
      .resize({ width: 1920, withoutEnlargement: true })
      .jpeg({ quality: 85, progressive: true })
      .toBuffer();
    
    // Save to file system
    const filename = `${Date.now()}-optimized.jpg`;
    const filepath = path.join('uploads', filename);
    await sharp(optimizedBuffer).toFile(filepath);
    
    res.json({
      success: true,
      filename,
      original: {
        width: metadata.width,
        height: metadata.height,
        format: metadata.format,
        size: req.file.size
      },
      processed: {
        size: optimizedBuffer.length,
        path: filepath
      }
    });
    
  } catch (error) {
    console.error('Upload processing error:', error);
    res.status(500).json({ error: 'Failed to process image' });
  }
});
```

### Crop Endpoint for Region Selection
```javascript
app.post('/crop', async (req, res) => {
  try {
    const { filename, region } = req.body;
    const { left, top, width, height } = region;
    
    // Validate region parameters
    if (!filename || !region || width <= 0 || height <= 0) {
      return res.status(400).json({ error: 'Invalid crop parameters' });
    }
    
    const inputPath = path.join('uploads', filename);
    const outputFilename = `${Date.now()}-cropped.jpg`;
    const outputPath = path.join('uploads', outputFilename);
    
    // Extract region
    await sharp(inputPath)
      .extract({ left, top, width, height })
      .jpeg({ quality: 95 })
      .toFile(outputPath);
    
    res.json({
      success: true,
      croppedImage: outputFilename,
      region: { left, top, width, height }
    });
    
  } catch (error) {
    console.error('Crop error:', error);
    res.status(500).json({ error: 'Failed to crop image' });
  }
});
```

### Resize Endpoint
```javascript
app.post('/resize', async (req, res) => {
  try {
    const { filename, width, height, fit = 'cover' } = req.body;
    
    const inputPath = path.join('uploads', filename);
    const outputFilename = `${Date.now()}-resized.jpg`;
    const outputPath = path.join('uploads', outputFilename);
    
    const resizeOptions = {
      width: parseInt(width),
      height: parseInt(height),
      fit: sharp.fit[fit] || sharp.fit.cover
    };
    
    await sharp(inputPath)
      .resize(resizeOptions)
      .jpeg({ quality: 85 })
      .toFile(outputPath);
    
    const metadata = await sharp(outputPath).metadata();
    
    res.json({
      success: true,
      resizedImage: outputFilename,
      dimensions: {
        width: metadata.width,
        height: metadata.height
      }
    });
    
  } catch (error) {
    console.error('Resize error:', error);
    res.status(500).json({ error: 'Failed to resize image' });
  }
});
```

## 🔧 Performance Optimization

### Memory Management
```javascript
// Use streams for large files
const transformer = sharp()
  .resize(800, 600)
  .jpeg({ quality: 80 });

fs.createReadStream('large-image.jpg')
  .pipe(transformer)
  .pipe(fs.createWriteStream('output.jpg'));
```

### Concurrent Processing
```javascript
// Set concurrency level
sharp.concurrency(4); // Use 4 threads

// Get current concurrency
const threads = sharp.concurrency(); // Returns current setting
```

### Pipeline Optimization
```javascript
// Chain operations efficiently
await sharp(input)
  .rotate() // Auto-orient based on EXIF
  .resize(800, 600)
  .normalize() // Enhance contrast
  .sharpen() // Improve sharpness
  .jpeg({ quality: 85, progressive: true })
  .toFile(output);
```

## 🧪 Testing Patterns

### Unit Tests for Image Processing
```javascript
const sharp = require('sharp');
const { expect } = require('chai');

describe('Image Processing', () => {
  it('should extract region correctly', async () => {
    const originalBuffer = await sharp({
      create: {
        width: 100,
        height: 100,
        channels: 3,
        background: { r: 255, g: 0, b: 0 }
      }
    }).png().toBuffer();
    
    const cropped = await sharp(originalBuffer)
      .extract({ left: 10, top: 10, width: 50, height: 50 })
      .toBuffer();
    
    const metadata = await sharp(cropped).metadata();
    expect(metadata.width).to.equal(50);
    expect(metadata.height).to.equal(50);
  });
  
  it('should maintain image quality during processing', async () => {
    // Test image quality metrics
    const processed = await sharp('test-image.jpg')
      .resize(400, 300)
      .jpeg({ quality: 95 })
      .toBuffer();
    
    const metadata = await sharp(processed).metadata();
    expect(metadata.format).to.equal('jpeg');
    expect(metadata.width).to.equal(400);
    expect(metadata.height).to.equal(300);
  });
});
```

## 🔍 Image Analysis Utilities

### Calculate Image Statistics
```javascript
async function analyzeImage(imagePath) {
  const metadata = await sharp(imagePath).metadata();
  const stats = await sharp(imagePath).stats();
  
  return {
    metadata,
    stats: {
      entropy: stats.entropy,
      sharpness: stats.sharpness,
      dominant: stats.dominant,
      channels: stats.channels.map(channel => ({
        min: channel.min,
        max: channel.max,
        sum: channel.sum,
        squaresSum: channel.squaresSum,
        mean: channel.mean,
        stdev: channel.stdev
      }))
    }
  };
}
```

### Detect Image Features
```javascript
async function detectImageFeatures(imagePath) {
  const metadata = await sharp(imagePath).metadata();
  
  const features = {
    hasTransparency: metadata.hasAlpha,
    isAnimated: metadata.pages && metadata.pages > 1,
    colorSpace: metadata.space,
    density: metadata.density,
    orientation: metadata.orientation,
    aspectRatio: metadata.width / metadata.height,
    megapixels: (metadata.width * metadata.height) / 1000000
  };
  
  return features;
}
```

## 🎨 Advanced Image Effects

### Apply Filters and Effects
```javascript
// Enhance image for better AI processing
async function enhanceForAI(inputPath) {
  return await sharp(inputPath)
    .normalize() // Stretch contrast
    .gamma(1.2) // Slight gamma correction
    .sharpen(1, 1, 0.5) // Mild sharpening
    .modulate({
      saturation: 1.1, // Slight saturation boost
      lightness: 1.05 // Slight brightness boost
    })
    .toBuffer();
}

// Apply artistic effects
async function applyArtisticEffect(inputPath, effect) {
  const processor = sharp(inputPath);
  
  switch (effect) {
    case 'sepia':
      return await processor
        .tint({ r: 255, g: 238, b: 196 })
        .modulate({ saturation: 0.6 })
        .toBuffer();
        
    case 'grayscale':
      return await processor
        .grayscale()
        .toBuffer();
        
    case 'vintage':
      return await processor
        .modulate({ 
          saturation: 0.8, 
          lightness: 0.9,
          hue: 15 
        })
        .gamma(1.1)
        .toBuffer();
        
    default:
      return await processor.toBuffer();
  }
}
```

## 📋 Best Practices

### Error Handling
```javascript
async function safeImageProcess(inputPath, operations) {
  try {
    let processor = sharp(inputPath);
    
    // Validate input
    const metadata = await processor.metadata();
    if (!metadata.width || !metadata.height) {
      throw new Error('Invalid image dimensions');
    }
    
    // Apply operations safely
    for (const operation of operations) {
      processor = processor[operation.method](...operation.args);
    }
    
    return await processor.toBuffer();
    
  } catch (error) {
    console.error('Image processing failed:', error);
    throw new Error(`Image processing failed: ${error.message}`);
  }
}
```

### Resource Management
```javascript
// Clean up resources
async function processWithCleanup(inputPath, outputPath) {
  let processor;
  
  try {
    processor = sharp(inputPath);
    await processor
      .resize(800, 600)
      .toFile(outputPath);
      
  } finally {
    // Sharp automatically manages memory, but for streams:
    if (processor && processor.destroy) {
      processor.destroy();
    }
  }
}
```

## 🎯 Project-Specific Workflows

### Complete Enhancement Pipeline
```javascript
class ImageEnhancementPipeline {
  constructor() {
    this.tempDir = path.join(__dirname, 'temp');
  }
  
  async processUpload(buffer, region) {
    const timestamp = Date.now();
    const originalPath = path.join(this.tempDir, `${timestamp}-original.jpg`);
    const croppedPath = path.join(this.tempDir, `${timestamp}-cropped.jpg`);
    
    // Save original
    await sharp(buffer).toFile(originalPath);
    
    // Extract region
    const croppedBuffer = await sharp(buffer)
      .extract(region)
      .jpeg({ quality: 95 })
      .toBuffer();
    
    await sharp(croppedBuffer).toFile(croppedPath);
    
    return {
      originalPath,
      croppedPath,
      croppedBuffer,
      timestamp
    };
  }
  
  async combineResults(originalPath, enhancedBuffer, region) {
    const outputPath = path.join(this.tempDir, `${Date.now()}-result.jpg`);
    
    await this.combineEnhancedRegion(
      originalPath,
      enhancedBuffer,
      region,
      outputPath
    );
    
    return outputPath;
  }
  
  async cleanup(timestamp) {
    // Clean up temporary files
    const files = await fs.promises.readdir(this.tempDir);
    const oldFiles = files.filter(file => 
      file.startsWith(timestamp.toString())
    );
    
    await Promise.all(
      oldFiles.map(file => 
        fs.promises.unlink(path.join(this.tempDir, file))
      )
    );
  }
}
```

## 📚 Additional Resources

- **Official Documentation**: [sharp.pixelplumbing.com](https://sharp.pixelplumbing.com/)
- **API Reference**: Complete method documentation
- **Performance Guide**: libvips performance optimization
- **Format Support**: Supported input/output formats
- **Installation Issues**: Platform-specific installation help

This comprehensive Sharp.js documentation provides all the image processing capabilities needed for the "zoom and enhance" application backend. 