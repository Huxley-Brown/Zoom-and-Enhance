# OpenAI API Documentation

## Overview

OpenAI provides powerful APIs for image generation, vision analysis, and multimodal interactions. While primarily known for text models, OpenAI's DALL-E and GPT-4o with vision capabilities can enhance our zoom-and-enhance application with intelligent image analysis and potential future enhancements.

## Key APIs for Image Processing

### DALL-E 3 (Image Generation)
- **Purpose**: Generate high-quality images from text prompts
- **Best for**: Creating background replacements, artistic enhancements
- **Output**: Original, creative images based on detailed prompts

### GPT-4o with Vision (Image Analysis)
- **Purpose**: Analyze and describe image content
- **Best for**: Content understanding, quality assessment, metadata generation
- **Output**: Detailed descriptions, quality metrics, enhancement suggestions

### Image Edit API (DALL-E 2)
- **Purpose**: Edit existing images with masks and prompts
- **Best for**: Targeted modifications, object replacement
- **Output**: Modified images maintaining original style

## Installation and Setup

### Environment Setup
```bash
# Install OpenAI SDK
npm install openai
# or
npm install @openai/openai-node
```

### Environment Configuration
```env
# .env file
OPENAI_API_KEY=your_openai_api_key_here
OPENAI_ORG_ID=your_organization_id  # Optional
```

## Basic Usage Examples

### Image Analysis with GPT-4o Vision
```typescript
// services/openaiVisionService.ts
import OpenAI from 'openai';

export class OpenAIVisionService {
    private client: OpenAI;

    constructor() {
        this.client = new OpenAI({
            apiKey: process.env.OPENAI_API_KEY,
        });
    }

    async analyzeImage(imageUrl: string, analysisType: 'quality' | 'content' | 'enhancement'): Promise<any> {
        const prompts = {
            quality: `Analyze this image for quality metrics. Provide a detailed assessment of:
                - Resolution and clarity
                - Noise levels and artifacts
                - Color balance and saturation
                - Overall enhancement potential
                - Specific areas that could benefit from AI enhancement`,
            
            content: `Describe the content of this image in detail, including:
                - Main subjects and objects
                - Scene composition and layout
                - Lighting conditions
                - Any faces or people present
                - Technical characteristics`,
            
            enhancement: `Provide enhancement recommendations for this image:
                - Suggested AI models (face restoration, upscaling, etc.)
                - Optimal enhancement strategies
                - Expected improvement areas
                - Processing priority (faces vs background)
                - Quality improvement potential (1-10 scale)`
        };

        try {
            const response = await this.client.chat.completions.create({
                model: "gpt-4o",
                messages: [
                    {
                        role: "user",
                        content: [
                            { type: "text", text: prompts[analysisType] },
                            { type: "image_url", image_url: { url: imageUrl } }
                        ]
                    }
                ],
                max_tokens: 1000,
                temperature: 0.1
            });

            return {
                analysis: response.choices[0].message.content,
                usage: response.usage,
                model: response.model
            };
        } catch (error) {
            console.error('OpenAI Vision analysis failed:', error);
            throw new Error(`Vision analysis failed: ${error.message}`);
        }
    }

    async detectFacesAndFeatures(imageUrl: string): Promise<any> {
        try {
            const response = await this.client.chat.completions.create({
                model: "gpt-4o",
                messages: [
                    {
                        role: "user",
                        content: [
                            {
                                type: "text",
                                text: `Analyze this image for faces and provide structured data:
                                - Number of faces detected
                                - Approximate positions (top-left, center, etc.)
                                - Face sizes (small, medium, large)
                                - Face quality (blurry, clear, partially occluded)
                                - Recommended processing order
                                
                                Return as JSON format with clear structure.`
                            },
                            { type: "image_url", image_url: { url: imageUrl } }
                        ]
                    }
                ],
                max_tokens: 500,
                temperature: 0
            });

            return JSON.parse(response.choices[0].message.content || '{}');
        } catch (error) {
            console.error('Face detection analysis failed:', error);
            return { faces: [], error: error.message };
        }
    }
}
```

### DALL-E 3 Image Generation
```typescript
// services/dalleService.ts
export class DalleService {
    private client: OpenAI;

    constructor() {
        this.client = new OpenAI({
            apiKey: process.env.OPENAI_API_KEY,
        });
    }

    async generateImage(prompt: string, options: any = {}): Promise<string> {
        const {
            size = "1024x1024",
            quality = "standard",
            style = "natural"
        } = options;

        try {
            const response = await this.client.images.generate({
                model: "dall-e-3",
                prompt: prompt,
                n: 1,
                size: size as "256x256" | "512x512" | "1024x1024" | "1792x1024" | "1024x1792",
                quality: quality as "standard" | "hd",
                style: style as "natural" | "vivid"
            });

            return response.data[0].url || '';
        } catch (error) {
            console.error('DALL-E generation failed:', error);
            throw new Error(`Image generation failed: ${error.message}`);
        }
    }

    async createEnhancementPrompt(originalAnalysis: string): Promise<string> {
        const response = await this.client.chat.completions.create({
            model: "gpt-4",
            messages: [
                {
                    role: "system",
                    content: "You are an expert at creating DALL-E prompts for image enhancement."
                },
                {
                    role: "user",
                    content: `Based on this image analysis, create a DALL-E prompt for generating an enhanced background or replacement elements:
                    
                    Analysis: ${originalAnalysis}
                    
                    Generate a detailed prompt that would create high-quality elements to complement or replace parts of this image.`
                }
            ],
            max_tokens: 200,
            temperature: 0.7
        });

        return response.choices[0].message.content || '';
    }
}
```

### Image Editing with DALL-E 2
```typescript
// services/imageEditService.ts
export class ImageEditService {
    private client: OpenAI;

    constructor() {
        this.client = new OpenAI({
            apiKey: process.env.OPENAI_API_KEY,
        });
    }

    async editImage(imageFile: File, maskFile: File, prompt: string): Promise<string> {
        try {
            const response = await this.client.images.edit({
                image: imageFile,
                mask: maskFile,
                prompt: prompt,
                n: 1,
                size: "1024x1024"
            });

            return response.data[0].url || '';
        } catch (error) {
            console.error('Image editing failed:', error);
            throw new Error(`Image editing failed: ${error.message}`);
        }
    }

    async createImageVariation(imageFile: File, count: number = 1): Promise<string[]> {
        try {
            const response = await this.client.images.createVariation({
                image: imageFile,
                n: count,
                size: "1024x1024"
            });

            return response.data.map(item => item.url || '');
        } catch (error) {
            console.error('Image variation failed:', error);
            throw new Error(`Image variation failed: ${error.message}`);
        }
    }
}
```

## Express.js Integration

### OpenAI Analysis Service
```javascript
// services/openaiAnalysisService.js
const OpenAI = require('openai');

class OpenAIAnalysisService {
    constructor() {
        this.client = new OpenAI({
            apiKey: process.env.OPENAI_API_KEY,
        });
    }

    async analyzeImageQuality(imageUrl) {
        try {
            const response = await this.client.chat.completions.create({
                model: "gpt-4o",
                messages: [
                    {
                        role: "user",
                        content: [
                            {
                                type: "text",
                                text: `Analyze this image quality and provide enhancement recommendations:
                                
                                Return a JSON object with:
                                {
                                    "quality_score": 1-10,
                                    "issues": ["blur", "noise", "low_resolution"],
                                    "recommended_models": ["real-esrgan", "codeformer"],
                                    "enhancement_priority": "faces" | "background" | "overall",
                                    "expected_improvement": 1-10,
                                    "processing_notes": "detailed recommendations"
                                }`
                            },
                            { type: "image_url", image_url: { url: imageUrl } }
                        ]
                    }
                ],
                max_tokens: 800,
                temperature: 0.1
            });

            const analysis = JSON.parse(response.choices[0].message.content);
            return {
                success: true,
                analysis: analysis,
                usage: response.usage
            };
        } catch (error) {
            console.error('Quality analysis failed:', error);
            return {
                success: false,
                error: error.message,
                fallback_analysis: {
                    quality_score: 5,
                    recommended_models: ["real-esrgan"],
                    enhancement_priority: "overall"
                }
            };
        }
    }

    async generateEnhancementReport(beforeUrl, afterUrl) {
        try {
            const response = await this.client.chat.completions.create({
                model: "gpt-4o",
                messages: [
                    {
                        role: "user",
                        content: [
                            {
                                type: "text",
                                text: `Compare these before and after images and generate an enhancement report:
                                
                                Analyze improvements in:
                                - Resolution and clarity
                                - Color enhancement
                                - Detail preservation
                                - Artifact reduction
                                - Overall quality gain
                                
                                Provide a detailed report with specific observations.`
                            },
                            { type: "image_url", image_url: { url: beforeUrl, detail: "high" } },
                            { type: "image_url", image_url: { url: afterUrl, detail: "high" } }
                        ]
                    }
                ],
                max_tokens: 1000,
                temperature: 0.2
            });

            return {
                report: response.choices[0].message.content,
                timestamp: new Date().toISOString(),
                model_used: response.model
            };
        } catch (error) {
            console.error('Enhancement report generation failed:', error);
            throw error;
        }
    }
}

module.exports = OpenAIAnalysisService;
```

### API Routes
```javascript
// routes/analysis.js
const express = require('express');
const OpenAIAnalysisService = require('../services/openaiAnalysisService');
const router = express.Router();

const analysisService = new OpenAIAnalysisService();

// Analyze image quality before enhancement
router.post('/quality', async (req, res) => {
    try {
        const { imageUrl } = req.body;
        
        if (!imageUrl) {
            return res.status(400).json({
                success: false,
                error: 'Image URL is required'
            });
        }

        const result = await analysisService.analyzeImageQuality(imageUrl);
        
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

// Generate enhancement comparison report
router.post('/compare', async (req, res) => {
    try {
        const { beforeUrl, afterUrl } = req.body;
        
        if (!beforeUrl || !afterUrl) {
            return res.status(400).json({
                success: false,
                error: 'Both before and after URLs are required'
            });
        }

        const report = await analysisService.generateEnhancementReport(beforeUrl, afterUrl);
        
        res.json({
            success: true,
            data: report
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

### OpenAI Analysis Hook
```typescript
// hooks/useOpenAIAnalysis.ts
import { useState } from 'react';

interface AnalysisResult {
    quality_score: number;
    issues: string[];
    recommended_models: string[];
    enhancement_priority: 'faces' | 'background' | 'overall';
    expected_improvement: number;
    processing_notes: string;
}

export const useOpenAIAnalysis = () => {
    const [isAnalyzing, setIsAnalyzing] = useState(false);
    const [analysis, setAnalysis] = useState<AnalysisResult | null>(null);
    const [error, setError] = useState<string | null>(null);

    const analyzeImage = async (imageUrl: string): Promise<AnalysisResult | null> => {
        setIsAnalyzing(true);
        setError(null);

        try {
            const response = await fetch('/api/analysis/quality', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify({ imageUrl })
            });

            if (!response.ok) {
                throw new Error(`Analysis failed: ${response.statusText}`);
            }

            const result = await response.json();
            
            if (result.success) {
                setAnalysis(result.data.analysis);
                return result.data.analysis;
            } else {
                throw new Error(result.error);
            }
        } catch (err) {
            const errorMessage = err instanceof Error ? err.message : 'Analysis failed';
            setError(errorMessage);
            console.error('Image analysis error:', err);
            return null;
        } finally {
            setIsAnalyzing(false);
        }
    };

    const generateComparisonReport = async (beforeUrl: string, afterUrl: string) => {
        try {
            const response = await fetch('/api/analysis/compare', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify({ beforeUrl, afterUrl })
            });

            if (!response.ok) {
                throw new Error(`Comparison failed: ${response.statusText}`);
            }

            const result = await response.json();
            return result.data.report;
        } catch (err) {
            console.error('Comparison report error:', err);
            throw err;
        }
    };

    return {
        analyzeImage,
        generateComparisonReport,
        isAnalyzing,
        analysis,
        error
    };
};
```

### Analysis Results Component
```typescript
// components/AnalysisResults.tsx
import React from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Progress } from '@/components/ui/progress';

interface AnalysisResultsProps {
    analysis: {
        quality_score: number;
        issues: string[];
        recommended_models: string[];
        enhancement_priority: string;
        expected_improvement: number;
        processing_notes: string;
    };
}

export const AnalysisResults: React.FC<AnalysisResultsProps> = ({ analysis }) => {
    const getQualityColor = (score: number) => {
        if (score >= 8) return 'bg-green-500';
        if (score >= 6) return 'bg-yellow-500';
        return 'bg-red-500';
    };

    const getPriorityColor = (priority: string) => {
        switch (priority) {
            case 'faces': return 'bg-blue-100 text-blue-800';
            case 'background': return 'bg-green-100 text-green-800';
            default: return 'bg-gray-100 text-gray-800';
        }
    };

    return (
        <Card className="w-full max-w-2xl">
            <CardHeader>
                <CardTitle className="flex items-center justify-between">
                    AI Image Analysis
                    <Badge variant="outline">GPT-4o Vision</Badge>
                </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
                {/* Quality Score */}
                <div>
                    <div className="flex justify-between items-center mb-2">
                        <span className="text-sm font-medium">Quality Score</span>
                        <span className="text-sm text-gray-500">{analysis.quality_score}/10</span>
                    </div>
                    <Progress 
                        value={analysis.quality_score * 10} 
                        className={`h-2 ${getQualityColor(analysis.quality_score)}`}
                    />
                </div>

                {/* Enhancement Priority */}
                <div>
                    <span className="text-sm font-medium">Enhancement Priority:</span>
                    <Badge className={`ml-2 ${getPriorityColor(analysis.enhancement_priority)}`}>
                        {analysis.enhancement_priority.toUpperCase()}
                    </Badge>
                </div>

                {/* Detected Issues */}
                {analysis.issues.length > 0 && (
                    <div>
                        <span className="text-sm font-medium">Detected Issues:</span>
                        <div className="flex flex-wrap gap-1 mt-1">
                            {analysis.issues.map((issue, index) => (
                                <Badge key={index} variant="secondary" className="text-xs">
                                    {issue.replace('_', ' ')}
                                </Badge>
                            ))}
                        </div>
                    </div>
                )}

                {/* Recommended Models */}
                <div>
                    <span className="text-sm font-medium">Recommended AI Models:</span>
                    <div className="flex flex-wrap gap-1 mt-1">
                        {analysis.recommended_models.map((model, index) => (
                            <Badge key={index} variant="outline" className="text-xs">
                                {model.toUpperCase()}
                            </Badge>
                        ))}
                    </div>
                </div>

                {/* Expected Improvement */}
                <div>
                    <div className="flex justify-between items-center mb-2">
                        <span className="text-sm font-medium">Expected Improvement</span>
                        <span className="text-sm text-gray-500">{analysis.expected_improvement}/10</span>
                    </div>
                    <Progress value={analysis.expected_improvement * 10} className="h-2" />
                </div>

                {/* Processing Notes */}
                {analysis.processing_notes && (
                    <div>
                        <span className="text-sm font-medium">AI Recommendations:</span>
                        <p className="text-sm text-gray-600 mt-1 p-3 bg-gray-50 rounded">
                            {analysis.processing_notes}
                        </p>
                    </div>
                )}
            </CardContent>
        </Card>
    );
};
```

## Advanced Features

### Intelligent Enhancement Suggestions
```typescript
// services/enhancementSuggestionService.ts
export class EnhancementSuggestionService {
    private openaiService: OpenAIVisionService;

    constructor() {
        this.openaiService = new OpenAIVisionService();
    }

    async getSmartSuggestions(imageUrl: string, userPreferences: any = {}) {
        const analysis = await this.openaiService.analyzeImage(imageUrl, 'enhancement');
        
        const suggestions = {
            automatic: this.generateAutomaticSuggestions(analysis),
            custom: this.generateCustomSuggestions(analysis, userPreferences),
            creative: await this.generateCreativeSuggestions(imageUrl)
        };

        return suggestions;
    }

    private generateAutomaticSuggestions(analysis: any) {
        return {
            model_sequence: ['face_detection', 'codeformer', 'real-esrgan', 'blend'],
            parameters: {
                scale_factor: 4,
                face_fidelity: 0.8,
                background_enhance: true
            },
            estimated_time: '2-3 minutes',
            confidence: 0.9
        };
    }

    private async generateCreativeSuggestions(imageUrl: string) {
        // Use DALL-E to suggest artistic enhancements
        return await this.openaiService.analyzeImage(imageUrl, 'content');
    }
}
```

### Batch Processing with OpenAI
```typescript
// services/batchAnalysisService.ts
export class BatchAnalysisService {
    private openaiService: OpenAIVisionService;
    private readonly BATCH_SIZE = 5;
    private readonly RATE_LIMIT_DELAY = 1000; // 1 second between requests

    constructor() {
        this.openaiService = new OpenAIVisionService();
    }

    async analyzeBatch(imageUrls: string[]): Promise<any[]> {
        const results: any[] = [];
        
        for (let i = 0; i < imageUrls.length; i += this.BATCH_SIZE) {
            const batch = imageUrls.slice(i, i + this.BATCH_SIZE);
            
            const batchPromises = batch.map(async (url, index) => {
                // Rate limiting
                await new Promise(resolve => 
                    setTimeout(resolve, index * this.RATE_LIMIT_DELAY)
                );
                
                try {
                    return await this.openaiService.analyzeImage(url, 'quality');
                } catch (error) {
                    return { error: error.message, url };
                }
            });
            
            const batchResults = await Promise.all(batchPromises);
            results.push(...batchResults);
        }
        
        return results;
    }
}
```

## Error Handling and Monitoring

### Comprehensive Error Management
```typescript
// utils/openaiErrorHandler.ts
export class OpenAIErrorHandler {
    static handle(error: any) {
        if (error.code === 'rate_limit_exceeded') {
            return {
                retryAfter: error.headers?.['retry-after'] || 60,
                retryable: true,
                message: 'Rate limit exceeded. Please wait before retrying.'
            };
        }
        
        if (error.code === 'insufficient_quota') {
            return {
                retryable: false,
                message: 'OpenAI quota exceeded. Please check your billing.',
                critical: true
            };
        }
        
        if (error.code === 'invalid_request_error') {
            return {
                retryable: false,
                message: 'Invalid request format. Check image URL and parameters.',
                fixable: true
            };
        }
        
        return {
            retryable: true,
            message: error.message || 'Unknown OpenAI error occurred'
        };
    }
}
```

## Testing

### Unit Tests
```typescript
// tests/openaiService.test.ts
import { OpenAIVisionService } from '../services/openaiVisionService';

describe('OpenAIVisionService', () => {
    let service: OpenAIVisionService;
    
    beforeEach(() => {
        service = new OpenAIVisionService();
    });
    
    test('should analyze image quality', async () => {
        const mockImageUrl = 'https://example.com/test-image.jpg';
        const result = await service.analyzeImage(mockImageUrl, 'quality');
        
        expect(result).toHaveProperty('analysis');
        expect(result).toHaveProperty('usage');
        expect(typeof result.analysis).toBe('string');
    });
    
    test('should handle invalid image URLs', async () => {
        const invalidUrl = 'not-a-valid-url';
        
        await expect(service.analyzeImage(invalidUrl, 'quality'))
            .rejects.toThrow();
    });
});
```

## Cost Optimization

### Usage Monitoring
```typescript
// services/usageTracker.ts
export class UsageTracker {
    private costs = {
        'gpt-4o': { input: 0.005, output: 0.015 }, // per 1K tokens
        'dall-e-3': { standard: 0.040, hd: 0.080 }, // per image
        'dall-e-2': { edit: 0.020, variation: 0.020 } // per image
    };
    
    trackUsage(model: string, tokens: number, type: 'input' | 'output' = 'input') {
        const cost = this.calculateCost(model, tokens, type);
        
        // Log to analytics
        console.log(`OpenAI Usage: ${model} - ${tokens} tokens - $${cost.toFixed(4)}`);
        
        return cost;
    }
    
    private calculateCost(model: string, tokens: number, type: string): number {
        const pricing = this.costs[model as keyof typeof this.costs];
        if (!pricing) return 0;
        
        if (typeof pricing === 'object' && 'input' in pricing) {
            return (tokens / 1000) * pricing[type as 'input' | 'output'];
        }
        
        return 0;
    }
}
```

## Integration with Project Architecture

This OpenAI integration enhances the zoom-and-enhance application by:

1. **Intelligent Analysis**: Pre-processing analysis guides enhancement strategy
2. **Quality Assessment**: Post-processing validation of enhancement results
3. **User Insights**: Detailed explanations of what improvements were made
4. **Future Enhancements**: Foundation for creative AI-driven improvements
5. **Metadata Generation**: Automatic tagging and categorization of processed images

The OpenAI services work alongside:
- **MediaPipe**: Face detection confirmation and validation
- **Stability AI**: Enhancement execution and processing
- **Hybrid Pipeline**: Smart routing based on OpenAI analysis
- **React Frontend**: Rich user feedback and insights display

For complete integration examples, see the hybrid processing documentation and AI model selection guides. 