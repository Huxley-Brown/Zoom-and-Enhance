# AI Models Guide for Image Enhancement

## Overview

This guide covers the various AI models available for image enhancement in our Zoom and Enhance application. Each model has unique strengths and is optimized for different types of image improvements.

## Model Categories

### 1. Super-Resolution Models

#### Real-ESRGAN
- **Use Case**: General image upscaling and enhancement
- **Strengths**: Excellent for natural images, good balance of quality and speed
- **Best For**: Landscapes, general photography, artwork
- **Scale Factors**: 2x, 4x
- **Model ID**: `nightmareai/real-esrgan`

```javascript
const input = {
  image: imageBuffer,
  scale: 2,              // 2 or 4
  face_enhance: false    // Enable for images with faces
};
```

#### ESRGAN
- **Use Case**: High-quality photo-realistic super-resolution
- **Strengths**: Superior quality for natural images
- **Best For**: Photography, realistic images
- **Scale Factors**: 4x
- **Processing Time**: Slower but higher quality

#### SwinIR
- **Use Case**: Versatile image restoration
- **Strengths**: Good for various degradation types
- **Best For**: Old photos, compressed images
- **Scale Factors**: Variable

### 2. Face Enhancement Models

#### GFPGAN
- **Use Case**: Face restoration and enhancement
- **Strengths**: Specialized for human faces, preserves identity
- **Best For**: Portrait photos, face-centric images
- **Features**: Handles blur, noise, low resolution
- **Model ID**: `tencentarc/gfpgan`

```javascript
const input = {
  img: imageBuffer,
  version: "v1.4",       // v1.3 or v1.4
  scale: 2
};
```

#### CodeFormer
- **Use Case**: Controllable face restoration
- **Strengths**: Balance between quality and identity preservation
- **Best For**: Damaged portraits, old photos with faces
- **Features**: Fidelity control, background enhancement
- **Model ID**: `sczhou/codeformer`

```javascript
const input = {
  image: imageBuffer,
  codeformer_fidelity: 0.7,  // 0.0-1.0 (natural to faithful)
  background_enhance: true,
  face_upsample: true,
  upscale: 2
};
```

#### RestoreFormer
- **Use Case**: High-quality face restoration
- **Strengths**: Excellent detail recovery
- **Best For**: Severely degraded portraits

### 3. Specialized Enhancement Models

#### BSRGAN
- **Use Case**: Blind super-resolution
- **Strengths**: Handles unknown degradation types
- **Best For**: Images with complex degradation patterns

#### LDM (Latent Diffusion Models)
- **Use Case**: High-resolution image synthesis and enhancement
- **Strengths**: Excellent quality but slower
- **Best For**: Artistic enhancement, creative upscaling

#### Waifu2x
- **Use Case**: Anime/cartoon image enhancement
- **Strengths**: Optimized for illustrated content
- **Best For**: Anime, cartoons, digital art

## Model Selection Logic

### Automatic Model Selection

```javascript
class ModelSelector {
  static selectOptimalModel(imageAnalysis, userPreferences = {}) {
    const { 
      imageType, 
      faceCount, 
      imageQuality, 
      contentType,
      fileSize 
    } = imageAnalysis;

    // Face-centric images
    if (faceCount > 0 && faceCount <= 3) {
      if (userPreferences.prioritizeFaces) {
        if (imageQuality === 'poor') {
          return {
            model: 'codeformer',
            config: {
              codeformer_fidelity: 0.5,
              background_enhance: true,
              face_upsample: true
            }
          };
        } else {
          return {
            model: 'gfpgan',
            config: {
              version: 'v1.4',
              scale: userPreferences.scale || 2
            }
          };
        }
      }
    }

    // Anime/cartoon content
    if (contentType === 'illustrated' || contentType === 'anime') {
      return {
        model: 'waifu2x',
        config: {
          noise: imageQuality === 'poor' ? 2 : 1,
          scale: userPreferences.scale || 2
        }
      };
    }

    // Large files - use efficient model
    if (fileSize > 5 * 1024 * 1024) { // > 5MB
      return {
        model: 'real-esrgan',
        config: {
          scale: 2, // Limited to 2x for large files
          face_enhance: faceCount > 0
        }
      };
    }

    // Default: Real-ESRGAN for general purpose
    return {
      model: 'real-esrgan',
      config: {
        scale: userPreferences.scale || 2,
        face_enhance: faceCount > 0
      }
    };
  }

  static getEstimatedProcessingTime(model, imageSize, scale) {
    const baseTimes = {
      'real-esrgan': 15,
      'gfpgan': 20,
      'codeformer': 25,
      'esrgan': 30,
      'waifu2x': 18,
      'swinir': 22
    };

    const sizeMultiplier = Math.min(imageSize / (1024 * 1024), 4); // Max 4x for large images
    const scaleMultiplier = scale === 4 ? 1.5 : 1;

    return Math.round(baseTimes[model] * sizeMultiplier * scaleMultiplier);
  }
}
```

### Image Analysis for Model Selection

```javascript
const analyzeImageForModel = async (imageBuffer) => {
  const sharp = require('sharp');
  const image = sharp(imageBuffer);
  const metadata = await image.metadata();
  
  // Basic metadata
  const analysis = {
    width: metadata.width,
    height: metadata.height,
    format: metadata.format,
    fileSize: imageBuffer.length,
    hasAlpha: metadata.hasAlpha,
    colorSpace: metadata.space
  };

  // Estimate image quality
  const stats = await image.stats();
  const avgBrightness = stats.channels.reduce((sum, ch) => sum + ch.mean, 0) / stats.channels.length;
  
  if (avgBrightness < 50) {
    analysis.quality = 'dark';
  } else if (stats.channels.some(ch => ch.stdev < 20)) {
    analysis.quality = 'poor';
  } else {
    analysis.quality = 'good';
  }

  // Estimate content type (simplified)
  const isLikelyPhoto = metadata.space === 'srgb' && !metadata.hasAlpha;
  const isLikelyIllustration = metadata.hasAlpha || metadata.format === 'png';
  
  analysis.contentType = isLikelyPhoto ? 'photograph' : 
                        isLikelyIllustration ? 'illustrated' : 'unknown';

  // Face detection would go here (using a separate library)
  analysis.faceCount = 0; // Placeholder

  return analysis;
};
```

## Model Performance Comparison

### Quality vs Speed Trade-offs

| Model | Quality | Speed | Memory Usage | Best Use Case |
|-------|---------|-------|--------------|---------------|
| Real-ESRGAN | High | Fast | Medium | General purpose |
| ESRGAN | Very High | Slow | High | Photography |
| GFPGAN | High (faces) | Medium | Medium | Portraits |
| CodeFormer | High (faces) | Medium | Medium | Damaged faces |
| SwinIR | High | Medium | Medium | Various degradations |
| Waifu2x | Medium | Fast | Low | Anime/cartoons |

### Scale Factor Support

| Model | 2x | 4x | 8x | Variable |
|-------|----|----|----| ---------|
| Real-ESRGAN | ✅ | ✅ | ❌ | ❌ |
| ESRGAN | ❌ | ✅ | ❌ | ❌ |
| GFPGAN | ✅ | ✅ | ❌ | ❌ |
| CodeFormer | ✅ | ✅ | ❌ | ❌ |
| SwinIR | ✅ | ✅ | ✅ | ✅ |
| Waifu2x | ✅ | ✅ | ❌ | ❌ |

## Model Implementation Examples

### Multi-Model Enhancement Pipeline

```javascript
class EnhancementPipeline {
  constructor(replicateClient) {
    this.replicate = replicateClient;
    this.models = {
      'real-esrgan': "nightmareai/real-esrgan:42fed1c4974146d4d2414e2be2c5277c7fcf05fcc3a73abf41610695738c1d7b",
      'gfpgan': "tencentarc/gfpgan:9283608cc6b7be6b65a8e44983db012355fde4132009bf99d976b2f0896856a3",
      'codeformer': "sczhou/codeformer:7de2ea26c616d5bf2245ad0d5e24f0ff9a6204578a5c876db53142edd9d2cd56"
    };
  }

  async enhanceWithModel(imageBuffer, modelName, options = {}) {
    const modelId = this.models[modelName];
    if (!modelId) {
      throw new Error(`Unknown model: ${modelName}`);
    }

    const input = this.prepareInput(modelName, imageBuffer, options);
    
    try {
      const output = await this.replicate.run(modelId, { input });
      return {
        success: true,
        result: output,
        model: modelName,
        processingTime: Date.now() - startTime
      };
    } catch (error) {
      return {
        success: false,
        error: error.message,
        model: modelName
      };
    }
  }

  prepareInput(modelName, imageBuffer, options) {
    switch (modelName) {
      case 'real-esrgan':
        return {
          image: imageBuffer,
          scale: options.scale || 2,
          face_enhance: options.enhanceFaces || false
        };

      case 'gfpgan':
        return {
          img: imageBuffer,
          version: options.version || "v1.4",
          scale: options.scale || 2
        };

      case 'codeformer':
        return {
          image: imageBuffer,
          codeformer_fidelity: options.fidelity || 0.7,
          background_enhance: options.backgroundEnhance !== false,
          face_upsample: options.faceUpsample !== false,
          upscale: options.scale || 2
        };

      default:
        return { image: imageBuffer };
    }
  }

  async enhanceWithFallback(imageBuffer, primaryModel, fallbackModel, options = {}) {
    console.log(`Trying primary model: ${primaryModel}`);
    
    let result = await this.enhanceWithModel(imageBuffer, primaryModel, options);
    
    if (!result.success && fallbackModel) {
      console.log(`Primary model failed, trying fallback: ${fallbackModel}`);
      result = await this.enhanceWithModel(imageBuffer, fallbackModel, options);
    }

    return result;
  }

  async enhanceWithMultipleModels(imageBuffer, models, options = {}) {
    const results = await Promise.allSettled(
      models.map(model => this.enhanceWithModel(imageBuffer, model, options))
    );

    return results.map((result, index) => ({
      model: models[index],
      success: result.status === 'fulfilled',
      data: result.status === 'fulfilled' ? result.value : null,
      error: result.status === 'rejected' ? result.reason : null
    }));
  }
}
```

### Progressive Enhancement

```javascript
const progressiveEnhancement = async (imageBuffer, targetQuality = 'high') => {
  const pipeline = new EnhancementPipeline(replicate);
  
  // Stage 1: Quick enhancement with Real-ESRGAN
  console.log('Stage 1: Quick enhancement...');
  const quickResult = await pipeline.enhanceWithModel(imageBuffer, 'real-esrgan', {
    scale: 2,
    face_enhance: false
  });

  if (!quickResult.success) {
    throw new Error('Quick enhancement failed');
  }

  if (targetQuality === 'quick') {
    return quickResult;
  }

  // Stage 2: Face-specific enhancement if faces detected
  const hasfaces = await detectFaces(quickResult.result);
  if (hasfaces && targetQuality === 'high') {
    console.log('Stage 2: Face enhancement...');
    const faceResult = await pipeline.enhanceWithModel(quickResult.result, 'gfpgan', {
      version: 'v1.4',
      scale: 1 // Don't upscale again
    });

    if (faceResult.success) {
      return faceResult;
    }
  }

  return quickResult;
};
```

## Model-Specific Configuration

### Real-ESRGAN Configuration

```javascript
const realESRGANConfigs = {
  photography: {
    scale: 2,
    face_enhance: true,
    model_name: 'RealESRGAN_x2plus'
  },
  artwork: {
    scale: 4,
    face_enhance: false,
    model_name: 'RealESRGAN_x4plus_anime_6B'
  },
  general: {
    scale: 2,
    face_enhance: false,
    model_name: 'RealESRGAN_x2plus'
  }
};
```

### GFPGAN Configuration

```javascript
const gfpganConfigs = {
  highQuality: {
    version: 'v1.4',
    scale: 2,
    weight: 0.5
  },
  preservation: {
    version: 'v1.3',
    scale: 2,
    weight: 0.8
  }
};
```

### CodeFormer Configuration

```javascript
const codeformerConfigs = {
  natural: {
    codeformer_fidelity: 0.2,
    background_enhance: true,
    face_upsample: true
  },
  faithful: {
    codeformer_fidelity: 0.9,
    background_enhance: false,
    face_upsample: true
  },
  balanced: {
    codeformer_fidelity: 0.7,
    background_enhance: true,
    face_upsample: true
  }
};
```

## Error Handling and Model Fallbacks

### Robust Model Execution

```javascript
const executeWithFallbacks = async (imageBuffer, userPreferences) => {
  const models = [
    { name: 'real-esrgan', priority: 1 },
    { name: 'gfpgan', priority: 2 },
    { name: 'codeformer', priority: 3 }
  ];

  // Sort by priority based on user preferences
  const sortedModels = models.sort((a, b) => {
    if (userPreferences.prioritizeFaces && a.name.includes('gfp')) return -1;
    if (userPreferences.speed && a.name === 'real-esrgan') return -1;
    return a.priority - b.priority;
  });

  let lastError;
  
  for (const model of sortedModels) {
    try {
      const result = await enhanceWithModel(imageBuffer, model.name, userPreferences);
      return {
        success: true,
        result,
        modelUsed: model.name
      };
    } catch (error) {
      console.warn(`Model ${model.name} failed:`, error.message);
      lastError = error;
      
      // Continue to next model unless it's a critical error
      if (error.message.includes('quota') || error.message.includes('auth')) {
        throw error;
      }
    }
  }

  throw new Error(`All models failed. Last error: ${lastError.message}`);
};
```

## Performance Optimization

### Model Caching Strategy

```javascript
class ModelCache {
  constructor(maxCacheSize = 10) {
    this.cache = new Map();
    this.maxSize = maxCacheSize;
  }

  getCacheKey(imageBuffer, model, options) {
    const crypto = require('crypto');
    const hash = crypto.createHash('md5');
    hash.update(imageBuffer);
    hash.update(model);
    hash.update(JSON.stringify(options));
    return hash.digest('hex');
  }

  async getOrCompute(imageBuffer, model, options, computeFn) {
    const key = this.getCacheKey(imageBuffer, model, options);
    
    if (this.cache.has(key)) {
      console.log('Cache hit for', model);
      return this.cache.get(key);
    }

    console.log('Cache miss, computing with', model);
    const result = await computeFn();
    
    // Manage cache size
    if (this.cache.size >= this.maxSize) {
      const firstKey = this.cache.keys().next().value;
      this.cache.delete(firstKey);
    }

    this.cache.set(key, result);
    return result;
  }
}
```

## Best Practices

1. **Choose the right model for the content type**
2. **Use face-specific models for portraits**
3. **Implement fallback strategies**
4. **Cache results when possible**
5. **Monitor processing times and adjust timeouts**
6. **Provide user control over quality vs speed trade-offs**
7. **Handle errors gracefully with meaningful messages**
8. **Consider progressive enhancement for complex workflows**

This guide provides the foundation for intelligent model selection and robust image enhancement in the Zoom and Enhance application. 