import sharp, { Sharp } from 'sharp';
import path from 'path';
import fs from 'fs/promises';
import { env } from '../config/env';

export interface ImageInfo {
  width: number;
  height: number;
  format: string;
  size: number;
  hasAlpha: boolean;
  colorSpace: string;
  quality?: number;
}

export interface ResizeOptions {
  width?: number;
  height?: number;
  fit?: 'cover' | 'contain' | 'fill' | 'inside' | 'outside';
  position?: 'top' | 'right top' | 'right' | 'right bottom' | 'bottom' | 'left bottom' | 'left' | 'left top' | 'center';
  background?: string;
  withoutEnlargement?: boolean;
}

export interface CropOptions {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface OptimizeOptions {
  quality?: number;
  format?: 'jpeg' | 'png' | 'webp' | 'avif';
  progressive?: boolean;
  mozjpeg?: boolean;
  effort?: number; // 0-6 for WebP
}

export interface WatermarkOptions {
  text?: string;
  image?: string;
  position?: 'top-left' | 'top-right' | 'bottom-left' | 'bottom-right' | 'center';
  opacity?: number;
  fontSize?: number;
}

class ImageProcessor {
  private readonly defaultQuality = parseInt(env.IMAGE_QUALITY?.toString() || '85', 10);
  private readonly maxDimension = 8192; // Maximum width/height for safety

  // Get image information and metadata
  public async getImageInfo(inputPath: string): Promise<ImageInfo> {
    try {
      const metadata = await sharp(inputPath).metadata();
      const stats = await fs.stat(inputPath);

      return {
        width: metadata.width || 0,
        height: metadata.height || 0,
        format: metadata.format || 'unknown',
        size: stats.size,
        hasAlpha: metadata.hasAlpha || false,
        colorSpace: metadata.space || 'unknown',
        quality: (metadata as any).quality || undefined,
      };
    } catch (error) {
      throw new Error(`Failed to get image info: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  }

  // Resize image with various options
  public async resizeImage(
    inputPath: string,
    outputPath: string,
    options: ResizeOptions
  ): Promise<ImageInfo> {
    try {
      let processor = sharp(inputPath);

      // Validate dimensions
      if (options.width && options.width > this.maxDimension) {
        throw new Error(`Width exceeds maximum allowed dimension: ${this.maxDimension}`);
      }
      if (options.height && options.height > this.maxDimension) {
        throw new Error(`Height exceeds maximum allowed dimension: ${this.maxDimension}`);
      }

      processor = processor.resize({
        width: options.width,
        height: options.height,
        fit: options.fit || 'cover',
        position: options.position || 'center',
        background: options.background || { r: 255, g: 255, b: 255, alpha: 1 },
        withoutEnlargement: options.withoutEnlargement || false,
      });

      await processor.toFile(outputPath);
      return this.getImageInfo(outputPath);
    } catch (error) {
      throw new Error(`Failed to resize image: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  }

  // Crop image to specific region
  public async cropImage(
    inputPath: string,
    outputPath: string,
    options: CropOptions
  ): Promise<ImageInfo> {
    try {
      // Validate crop parameters
      if (options.x < 0 || options.y < 0) {
        throw new Error('Crop coordinates must be non-negative');
      }
      if (options.width <= 0 || options.height <= 0) {
        throw new Error('Crop dimensions must be positive');
      }

      // Get original image info for validation
      const originalInfo = await this.getImageInfo(inputPath);
      
      if (options.x + options.width > originalInfo.width) {
        throw new Error('Crop area exceeds image width');
      }
      if (options.y + options.height > originalInfo.height) {
        throw new Error('Crop area exceeds image height');
      }

      await sharp(inputPath)
        .extract({
          left: Math.round(options.x),
          top: Math.round(options.y),
          width: Math.round(options.width),
          height: Math.round(options.height),
        })
        .toFile(outputPath);

      return this.getImageInfo(outputPath);
    } catch (error) {
      throw new Error(`Failed to crop image: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  }

  // Optimize image with format conversion and quality adjustment
  public async optimizeImage(
    inputPath: string,
    outputPath: string,
    options: OptimizeOptions = {}
  ): Promise<ImageInfo> {
    try {
      let processor = sharp(inputPath);

      const format = options.format || 'jpeg';
      const quality = options.quality || this.defaultQuality;

      switch (format) {
        case 'jpeg':
          processor = processor.jpeg({
            quality,
            progressive: options.progressive || false,
            mozjpeg: options.mozjpeg || false,
          });
          break;

        case 'png':
          processor = processor.png({
            quality,
            progressive: options.progressive || false,
            compressionLevel: 9,
          });
          break;

        case 'webp':
          processor = processor.webp({
            quality,
            effort: options.effort || 4,
          });
          break;

        case 'avif':
          processor = processor.avif({
            quality,
            effort: options.effort || 4,
          });
          break;

        default:
          throw new Error(`Unsupported format: ${format}`);
      }

      await processor.toFile(outputPath);
      return this.getImageInfo(outputPath);
    } catch (error) {
      throw new Error(`Failed to optimize image: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  }

  // Convert image format
  public async convertFormat(
    inputPath: string,
    outputPath: string,
    targetFormat: 'jpeg' | 'png' | 'webp' | 'avif',
    quality: number = this.defaultQuality
  ): Promise<ImageInfo> {
    return this.optimizeImage(inputPath, outputPath, {
      format: targetFormat,
      quality,
    });
  }

  // Add watermark to image
  public async addWatermark(
    inputPath: string,
    outputPath: string,
    options: WatermarkOptions
  ): Promise<ImageInfo> {
    try {
      let processor = sharp(inputPath);
      const imageInfo = await this.getImageInfo(inputPath);

      if (options.text) {
        // Text watermark
        const fontSize = options.fontSize || Math.max(24, Math.min(imageInfo.width, imageInfo.height) / 20);
        const textSvg = this.createTextSvg(options.text, fontSize, options.opacity || 0.5);
        
        const textBuffer = Buffer.from(textSvg);
        const position = this.getWatermarkPosition(imageInfo, options.position || 'bottom-right', 200, 50);
        
        processor = processor.composite([{
          input: textBuffer,
          top: position.top,
          left: position.left,
        }]);
      } else if (options.image) {
        // Image watermark
        const watermarkBuffer = await fs.readFile(options.image);
        const watermarkInfo = await sharp(watermarkBuffer).metadata();
        
        // Scale watermark if too large
        let watermarkProcessor = sharp(watermarkBuffer);
        const maxWatermarkSize = Math.min(imageInfo.width, imageInfo.height) / 4;
        
        if ((watermarkInfo.width || 0) > maxWatermarkSize || (watermarkInfo.height || 0) > maxWatermarkSize) {
          watermarkProcessor = watermarkProcessor.resize({
            width: maxWatermarkSize,
            height: maxWatermarkSize,
            fit: 'inside',
          });
        }

        if (options.opacity && options.opacity < 1) {
          watermarkProcessor = watermarkProcessor.composite([{
            input: {
              create: {
                width: watermarkInfo.width || maxWatermarkSize,
                height: watermarkInfo.height || maxWatermarkSize,
                channels: 4,
                background: { r: 255, g: 255, b: 255, alpha: options.opacity },
              }
            },
            blend: 'dest-in',
          }]);
        }

        const processedWatermark = await watermarkProcessor.toBuffer();
        const finalWatermarkInfo = await sharp(processedWatermark).metadata();
        
        const position = this.getWatermarkPosition(
          imageInfo,
          options.position || 'bottom-right',
          finalWatermarkInfo.width || 0,
          finalWatermarkInfo.height || 0
        );

        processor = processor.composite([{
          input: processedWatermark,
          top: position.top,
          left: position.left,
        }]);
      }

      await processor.toFile(outputPath);
      return this.getImageInfo(outputPath);
    } catch (error) {
      throw new Error(`Failed to add watermark: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  }

  // Generate thumbnail
  public async generateThumbnail(
    inputPath: string,
    outputPath: string,
    size: number = 300
  ): Promise<ImageInfo> {
    return this.resizeImage(inputPath, outputPath, {
      width: size,
      height: size,
      fit: 'cover',
      position: 'center',
    });
  }

  // Create multiple sizes/formats for responsive images
  public async createResponsiveImages(
    inputPath: string,
    outputDir: string,
    baseName: string
  ): Promise<{ [key: string]: ImageInfo }> {
    const sizes = [
      { name: 'thumbnail', width: 300, height: 300 },
      { name: 'small', width: 640, height: 480 },
      { name: 'medium', width: 1280, height: 960 },
      { name: 'large', width: 1920, height: 1440 },
    ];

    const formats: Array<'jpeg' | 'webp'> = ['jpeg', 'webp'];
    const results: { [key: string]: ImageInfo } = {};

    for (const size of sizes) {
      for (const format of formats) {
        const outputPath = path.join(outputDir, `${baseName}_${size.name}.${format}`);
        
        try {
          // First resize, then optimize
          const tempPath = `${outputPath}.temp`;
          await this.resizeImage(inputPath, tempPath, {
            width: size.width,
            height: size.height,
            fit: 'inside',
            withoutEnlargement: true,
          });

          const info = await this.optimizeImage(tempPath, outputPath, {
            format,
            quality: size.name === 'thumbnail' ? 80 : this.defaultQuality,
          });

          // Clean up temp file
          await fs.unlink(tempPath).catch(() => {});

          results[`${size.name}_${format}`] = info;
        } catch (error) {
          console.error(`Failed to create ${size.name} ${format}:`, error);
        }
      }
    }

    return results;
  }

  // Enhance image quality (basic sharpening and noise reduction)
  public async enhanceImage(
    inputPath: string,
    outputPath: string,
    options: {
      sharpen?: boolean;
      denoise?: boolean;
      brightness?: number; // -100 to 100
      contrast?: number;   // -100 to 100
      saturation?: number; // -100 to 100
    } = {}
  ): Promise<ImageInfo> {
    try {
      let processor = sharp(inputPath);

      // Apply modulation (brightness, contrast, saturation)
      if (options.brightness !== undefined || options.contrast !== undefined || options.saturation !== undefined) {
        processor = processor.modulate({
          brightness: options.brightness ? 1 + (options.brightness / 100) : undefined,
          saturation: options.saturation ? 1 + (options.saturation / 100) : undefined,
        });
      }

      // Apply sharpening
      if (options.sharpen) {
        processor = processor.sharpen();
      }

      // Apply noise reduction (median filter)
      if (options.denoise) {
        processor = processor.median();
      }

      await processor.toFile(outputPath);
      return this.getImageInfo(outputPath);
    } catch (error) {
      throw new Error(`Failed to enhance image: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  }

  // Validate image file
  public async validateImage(inputPath: string): Promise<boolean> {
    try {
      const metadata = await sharp(inputPath).metadata();
      return !!(metadata.width && metadata.height && metadata.format);
    } catch {
      return false;
    }
  }

  // Helper methods
  private createTextSvg(text: string, fontSize: number, opacity: number): string {
    return `
      <svg width="200" height="50" xmlns="http://www.w3.org/2000/svg">
        <text x="100" y="25" text-anchor="middle" dominant-baseline="middle" 
              fill="white" fill-opacity="${opacity}" 
              font-family="Arial, sans-serif" font-size="${fontSize}" font-weight="bold"
              stroke="black" stroke-width="1" stroke-opacity="${opacity * 0.5}">
          ${text}
        </text>
      </svg>
    `;
  }

  private getWatermarkPosition(
    imageInfo: ImageInfo,
    position: string,
    watermarkWidth: number,
    watermarkHeight: number
  ): { top: number; left: number } {
    const margin = 20;

    switch (position) {
      case 'top-left':
        return { top: margin, left: margin };
      case 'top-right':
        return { top: margin, left: imageInfo.width - watermarkWidth - margin };
      case 'bottom-left':
        return { top: imageInfo.height - watermarkHeight - margin, left: margin };
      case 'bottom-right':
        return {
          top: imageInfo.height - watermarkHeight - margin,
          left: imageInfo.width - watermarkWidth - margin,
        };
      case 'center':
        return {
          top: Math.round((imageInfo.height - watermarkHeight) / 2),
          left: Math.round((imageInfo.width - watermarkWidth) / 2),
        };
      default:
        return { top: imageInfo.height - watermarkHeight - margin, left: imageInfo.width - watermarkWidth - margin };
    }
  }

  // Convert Buffer to Sharp instance for further processing
  public fromBuffer(buffer: Buffer): Sharp {
    return sharp(buffer);
  }

  // Get buffer from processing chain
  public async toBuffer(processor: Sharp, format?: 'jpeg' | 'png' | 'webp'): Promise<Buffer> {
    if (format) {
      switch (format) {
        case 'jpeg':
          processor = processor.jpeg({ quality: this.defaultQuality });
          break;
        case 'png':
          processor = processor.png();
          break;
        case 'webp':
          processor = processor.webp({ quality: this.defaultQuality });
          break;
      }
    }
    
    return processor.toBuffer();
  }
}

// Create singleton instance
export const imageProcessor = new ImageProcessor();

export default imageProcessor; 