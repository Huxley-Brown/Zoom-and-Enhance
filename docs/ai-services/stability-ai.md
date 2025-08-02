# Stability AI Generative Models Documentation

## Overview

Stability AI provides powerful generative models for image enhancement, super-resolution, and video generation. Their API supports various models including image upscaling and face restoration capabilities that align perfectly with our zoom-and-enhance application.

## Key Models for Image Enhancement

### Real-ESRGAN (General Image Enhancement)
- **Purpose**: General image super-resolution and enhancement
- **Best for**: Landscapes, objects, backgrounds, textures
- **Strengths**: High-quality upscaling, detail preservation
- **Output**: Enhanced images with improved resolution and clarity

### CodeFormer (Face Restoration)
- **Purpose**: Face-specific restoration and enhancement
- **Best for**: Portrait photos, facial features, identity preservation
- **Strengths**: Face-aware enhancement, identity preservation
- **Output**: Restored faces with natural-looking results

### SV3D/SV4D (3D Video Generation)
- **Purpose**: Generate 3D videos from single images
- **Best for**: Product visualization, object rotation
- **Advanced feature**: Future enhancement for interactive previews

## Installation and Setup

### Environment Setup
```bash
# Create virtual environment
python3 -m venv .stability
source .stability/bin/activate

# Install dependencies
pip install replicate requests pillow python-dotenv
```

### Environment Configuration
```env
# .env file
REPLICATE_API_TOKEN=your_replicate_token_here
STABILITY_API_KEY=your_stability_key_here
```

## Basic Usage Examples

### Real-ESRGAN for General Enhancement
```python
import replicate
import os
from PIL import Image

def enhance_general_image(image_path, scale_factor=4):
    """
    Enhance general images using Real-ESRGAN
    """
    client = replicate.Client(api_token=os.getenv('REPLICATE_API_TOKEN'))
    
    # Real-ESRGAN model
    model = "nightmareai/real-esrgan:42fed1c4974146d4d2414e2be2c5277c7fcf05fcc972b727d30a9c45c7a9b3a3"
    
    with open(image_path, "rb") as image_file:
        output = client.run(
            model,
            input={
                "image": image_file,
                "scale": scale_factor,
                "face_enhance": False  # For general enhancement
            }
        )
    
    return output

# Usage
enhanced_url = enhance_general_image("./uploads/landscape.jpg", scale_factor=4)
print(f"Enhanced image URL: {enhanced_url}")
```

### CodeFormer for Face Enhancement
```python
def enhance_face_regions(image_path, face_regions):
    """
    Enhance face regions using CodeFormer
    """
    client = replicate.Client(api_token=os.getenv('REPLICATE_API_TOKEN'))
    
    # CodeFormer model
    model = "sczhou/codeformer:7de2b56d24b32a1b51db201b9bb2b5a8b9e5f8a6"
    
    enhanced_faces = []
    
    for region in face_regions:
        # Extract face region from original image
        face_image = extract_region(image_path, region)
        
        with open(face_image, "rb") as face_file:
            output = client.run(
                model,
                input={
                    "image": face_file,
                    "codeformer_fidelity": 0.8,  # Balance between quality and identity
                    "background_enhance": False,
                    "face_upsample": True
                }
            )
        
        enhanced_faces.append({
            "region": region,
            "enhanced_url": output,
            "original_region": face_image
        })
    
    return enhanced_faces

# Usage with face detection results
face_regions = [
    {"x": 100, "y": 50, "width": 150, "height": 180},
    {"x": 300, "y": 80, "width": 140, "height": 170}
]
enhanced_faces = enhance_face_regions("./uploads/group_photo.jpg", face_regions)
```

## Express.js Integration

### Enhanced Image Processing Service
```javascript
// services/stabilityService.js
const Replicate = require('replicate');

class StabilityService {
    constructor() {
        this.client = new Replicate({
            auth: process.env.REPLICATE_API_TOKEN,
        });
    }

    async enhanceGeneral(imageBuffer, options = {}) {
        const {
            scale = 4,
            model = 'nightmareai/real-esrgan'
        } = options;

        try {
            const output = await this.client.run(
                `${model}:42fed1c4974146d4d2414e2be2c5277c7fcf05fcc972b727d30a9c45c7a9b3a3`,
                {
                    input: {
                        image: imageBuffer,
                        scale: scale,
                        face_enhance: false
                    }
                }
            );

            return {
                success: true,
                enhanced_url: output,
                model_used: 'real-esrgan',
                scale_factor: scale
            };
        } catch (error) {
            console.error('Real-ESRGAN enhancement failed:', error);
            throw new Error(`Enhancement failed: ${error.message}`);
        }
    }

    async enhanceFaces(imageBuffer, options = {}) {
        const {
            fidelity = 0.8,
            upsample = true
        } = options;

        try {
            const output = await this.client.run(
                'sczhou/codeformer:7de2b56d24b32a1b51db201b9bb2b5a8b9e5f8a6',
                {
                    input: {
                        image: imageBuffer,
                        codeformer_fidelity: fidelity,
                        background_enhance: false,
                        face_upsample: upsample
                    }
                }
            );

            return {
                success: true,
                enhanced_url: output,
                model_used: 'codeformer',
                fidelity: fidelity
            };
        } catch (error) {
            console.error('CodeFormer enhancement failed:', error);
            throw new Error(`Face enhancement failed: ${error.message}`);
        }
    }

    async getModelInfo(modelName) {
        const models = {
            'real-esrgan': {
                name: 'Real-ESRGAN',
                description: 'General image super-resolution',
                best_for: ['landscapes', 'objects', 'textures'],
                max_resolution: '4K',
                supported_formats: ['jpg', 'png', 'webp']
            },
            'codeformer': {
                name: 'CodeFormer',
                description: 'Face restoration and enhancement',
                best_for: ['portraits', 'faces', 'identity_preservation'],
                max_resolution: '2K',
                supported_formats: ['jpg', 'png']
            }
        };

        return models[modelName] || null;
    }
}

module.exports = StabilityService;
```

### API Endpoints
```javascript
// routes/enhance.js
const express = require('express');
const StabilityService = require('../services/stabilityService');
const router = express.Router();

const stabilityService = new StabilityService();

// General image enhancement
router.post('/general', async (req, res) => {
    try {
        const { imageBuffer, scale = 4 } = req.body;
        
        const result = await stabilityService.enhanceGeneral(imageBuffer, {
            scale: parseInt(scale)
        });

        res.json({
            success: true,
            data: result,
            processing_time: Date.now() - req.startTime
        });
    } catch (error) {
        res.status(500).json({
            success: false,
            error: error.message
        });
    }
});

// Face-specific enhancement
router.post('/faces', async (req, res) => {
    try {
        const { imageBuffer, fidelity = 0.8 } = req.body;
        
        const result = await stabilityService.enhanceFaces(imageBuffer, {
            fidelity: parseFloat(fidelity)
        });

        res.json({
            success: true,
            data: result,
            processing_time: Date.now() - req.startTime
        });
    } catch (error) {
        res.status(500).json({
            success: false,
            error: error.message
        });
    }
});

module.exports = router;
```

## React Integration

### Stability AI Context
```typescript
// contexts/StabilityContext.tsx
import React, { createContext, useContext, useState } from 'react';

interface StabilityContextType {
    enhanceImage: (imageData: Blob, strategy: 'general' | 'faces') => Promise<string>;
    isProcessing: boolean;
    lastResult: EnhancementResult | null;
}

interface EnhancementResult {
    enhanced_url: string;
    model_used: string;
    processing_time: number;
    original_size: number;
    enhanced_size: number;
}

const StabilityContext = createContext<StabilityContextType | undefined>(undefined);

export const StabilityProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
    const [isProcessing, setIsProcessing] = useState(false);
    const [lastResult, setLastResult] = useState<EnhancementResult | null>(null);

    const enhanceImage = async (imageData: Blob, strategy: 'general' | 'faces'): Promise<string> => {
        setIsProcessing(true);
        const startTime = Date.now();

        try {
            const formData = new FormData();
            formData.append('image', imageData);
            formData.append('strategy', strategy);

            const response = await fetch(`/api/enhance/${strategy}`, {
                method: 'POST',
                body: formData
            });

            if (!response.ok) {
                throw new Error(`Enhancement failed: ${response.statusText}`);
            }

            const result = await response.json();
            
            setLastResult({
                enhanced_url: result.data.enhanced_url,
                model_used: result.data.model_used,
                processing_time: Date.now() - startTime,
                original_size: imageData.size,
                enhanced_size: 0 // To be calculated when loaded
            });

            return result.data.enhanced_url;
        } catch (error) {
            console.error('Enhancement error:', error);
            throw error;
        } finally {
            setIsProcessing(false);
        }
    };

    return (
        <StabilityContext.Provider value={{
            enhanceImage,
            isProcessing,
            lastResult
        }}>
            {children}
        </StabilityContext.Provider>
    );
};

export const useStability = () => {
    const context = useContext(StabilityContext);
    if (!context) {
        throw new Error('useStability must be used within StabilityProvider');
    }
    return context;
};
```

## Advanced Configuration

### Model Parameters
```javascript
const STABILITY_MODELS = {
    REAL_ESRGAN: {
        id: 'nightmareai/real-esrgan',
        version: '42fed1c4974146d4d2414e2be2c5277c7fcf05fcc972b727d30a9c45c7a9b3a3',
        parameters: {
            scale: [2, 4, 8], // Available scale factors
            face_enhance: false, // Keep false for general enhancement
            tile: 0, // Memory optimization
            tile_pad: 10,
            pre_pad: 0
        },
        limits: {
            max_file_size: '50MB',
            max_resolution: '4096x4096',
            supported_formats: ['jpg', 'jpeg', 'png', 'webp']
        }
    },
    CODEFORMER: {
        id: 'sczhou/codeformer',
        version: '7de2b56d24b32a1b51db201b9bb2b5a8b9e5f8a6',
        parameters: {
            codeformer_fidelity: [0.1, 1.0], // Range for quality vs identity
            background_enhance: false, // Focus on faces only
            face_upsample: true,
            has_aligned: false, // Auto-detect face alignment
            only_center_face: false
        },
        limits: {
            max_file_size: '25MB',
            max_resolution: '2048x2048',
            supported_formats: ['jpg', 'jpeg', 'png']
        }
    }
};
```

### Error Handling and Retries
```javascript
class StabilityError extends Error {
    constructor(message, code, retryable = false) {
        super(message);
        this.name = 'StabilityError';
        this.code = code;
        this.retryable = retryable;
    }
}

async function enhanceWithRetry(enhanceFunction, maxRetries = 3) {
    let lastError;
    
    for (let attempt = 1; attempt <= maxRetries; attempt++) {
        try {
            return await enhanceFunction();
        } catch (error) {
            lastError = error;
            
            if (!error.retryable || attempt === maxRetries) {
                break;
            }
            
            // Exponential backoff
            const delay = Math.pow(2, attempt) * 1000;
            await new Promise(resolve => setTimeout(resolve, delay));
            
            console.log(`Retry attempt ${attempt}/${maxRetries} after ${delay}ms`);
        }
    }
    
    throw lastError;
}
```

## Performance Optimization

### Batch Processing
```javascript
async function processBatch(images, strategy = 'general', concurrency = 3) {
    const results = [];
    const semaphore = new Array(concurrency).fill(null);
    
    const processImage = async (imageData, index) => {
        try {
            const result = await stabilityService.enhanceGeneral(imageData);
            results[index] = { success: true, data: result };
        } catch (error) {
            results[index] = { success: false, error: error.message };
        }
    };
    
    const promises = images.map((image, index) =>
        new Promise((resolve) => {
            const worker = () => {
                processImage(image, index).finally(resolve);
            };
            
            if (semaphore.some(slot => slot === null)) {
                const freeSlot = semaphore.findIndex(slot => slot === null);
                semaphore[freeSlot] = worker;
                worker();
            } else {
                setTimeout(worker, 100);
            }
        })
    );
    
    await Promise.all(promises);
    return results;
}
```

## Testing

### Unit Tests
```javascript
// tests/stabilityService.test.js
const StabilityService = require('../services/stabilityService');
const fs = require('fs').promises;

describe('StabilityService', () => {
    let service;
    
    beforeEach(() => {
        service = new StabilityService();
    });
    
    test('should enhance general image', async () => {
        const testImage = await fs.readFile('./test-assets/sample.jpg');
        const result = await service.enhanceGeneral(testImage);
        
        expect(result.success).toBe(true);
        expect(result.enhanced_url).toMatch(/^https?:\/\//);
        expect(result.model_used).toBe('real-esrgan');
    });
    
    test('should handle enhancement errors gracefully', async () => {
        const invalidImage = Buffer.from('invalid');
        
        await expect(service.enhanceGeneral(invalidImage))
            .rejects.toThrow('Enhancement failed');
    });
});
```

## Monitoring and Analytics

### Usage Tracking
```javascript
const analytics = {
    track: (event, data) => {
        console.log(`[STABILITY_AI] ${event}:`, data);
        // Integrate with analytics service
    }
};

// Track model usage
analytics.track('MODEL_USED', {
    model: 'real-esrgan',
    scale_factor: 4,
    processing_time: 1500,
    file_size: 2.1,
    success: true
});
```

## Best Practices

1. **Model Selection**:
   - Use Real-ESRGAN for general images and backgrounds
   - Use CodeFormer specifically for face regions
   - Never use CodeFormer alone without Real-ESRGAN backup

2. **Image Preprocessing**:
   - Validate image formats before sending to API
   - Optimize image size to reduce processing time
   - Extract face regions with appropriate padding

3. **Error Handling**:
   - Implement retry logic for transient failures
   - Provide fallback options when models fail
   - Log detailed error information for debugging

4. **Performance**:
   - Cache enhanced results when possible
   - Use appropriate scale factors (4x is usually optimal)
   - Monitor API usage and costs

5. **Security**:
   - Validate all input images
   - Sanitize file names and paths
   - Implement rate limiting for API calls

## Integration with Project Architecture

This Stability AI integration works seamlessly with:
- **Face Detection**: MediaPipe results guide model selection
- **Region Processing**: Enhanced faces blend with Real-ESRGAN backgrounds
- **Hybrid Pipeline**: Automatic routing between models based on content
- **React Frontend**: Real-time progress updates and result display
- **Error Handling**: Comprehensive fallback strategies

For complete implementation examples, see the hybrid processing documentation and region-based enhancement guides. 