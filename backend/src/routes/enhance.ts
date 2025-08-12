import { Router, Request, Response, NextFunction } from 'express';
import { validators, handleValidationErrors, rateLimits } from '../middleware';
import { fileManager } from '../utils/fileManager';
import { imageProcessor } from '../services/imageProcessor';
import { aiService } from '../services/aiService';
import { logger } from '../utils/logger';
import path from 'path';
import { v4 as uuidv4 } from 'uuid';

const router = Router();

// Apply enhancement rate limiting
router.use(rateLimits.enhance);

// Crop image endpoint
router.post('/crop',
  validators.cropImage,
  handleValidationErrors,
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    const startTime = Date.now();
    const requestLogger = logger.createRequestLogger(req.session?.id || 'unknown');
    
    try {
      const { imageId, selection, format = 'png' } = req.body;
      
      requestLogger.info('Starting image crop operation', {
        context: 'CROP',
        data: { imageId, selection, format },
      });

      // Load file metadata
      const metadata = await fileManager.loadFileMetadata(imageId);
      if (!metadata) {
        res.status(404).json({
          error: {
            code: 'FILE_NOT_FOUND',
            message: 'Image file not found',
          },
        });
        return;
      }

      // Validate file exists and is accessible
      const isValid = await fileManager.validateFile(imageId);
      if (!isValid) {
        res.status(404).json({
          error: {
            code: 'FILE_INACCESSIBLE',
            message: 'Image file is not accessible',
          },
        });
        return;
      }

      // Generate output path for cropped image
      const croppedId = uuidv4();
      const outputPath = path.join(
        path.dirname(metadata.path),
        `${croppedId}_cropped.${format}`
      );

      // Perform crop operation
      const cropResult = await imageProcessor.cropImage(
        metadata.path,
        outputPath,
        {
          x: selection.x,
          y: selection.y,
          width: selection.width,
          height: selection.height,
        }
      );

      // Create metadata entry for the cropped image so it can be referenced later
      try {
        await fileManager.saveFileMetadata({
          id: croppedId,
          filename: path.basename(outputPath),
          originalName: path.basename(outputPath),
          mimetype: `image/${cropResult.format || 'png'}`,
          size: cropResult.size,
          path: outputPath,
          sessionId: metadata.sessionId,
          uploadedAt: new Date(),
          lastAccessed: new Date(),
          isProcessed: false,
          processingResults: [],
        } as any);
      } catch (e) {
        requestLogger.error('Failed to save metadata for cropped image', {
          context: 'CROP',
          error: e as Error,
          data: { croppedId, outputPath }
        });
      }

      // Add processing result to file metadata
      const resultId = await fileManager.addProcessingResult(imageId, {
        type: 'crop',
        status: 'completed',
        parameters: { selection, format },
        resultPath: outputPath,
        processingTime: Date.now() - startTime,
      });

      const processingTime = Date.now() - startTime;

      requestLogger.info('Image crop completed', {
        context: 'CROP',
        data: {
          imageId,
          croppedId,
          processingTime,
        },
      });

      res.status(201).json({
        success: true,
        data: {
          croppedImageId: croppedId,
          originalImageId: imageId,
          dimensions: {
            width: cropResult.width,
            height: cropResult.height,
          },
          format: cropResult.format,
          size: cropResult.size,
          url: `/api/files/${croppedId}`,
          downloadUrl: `/api/files/${croppedId}/download`,
          processingResult: {
            id: resultId,
            type: 'crop',
            status: 'completed',
            processingTime,
          },
        },
        meta: {
          processingTime,
          sessionId: req.session?.id,
        },
      });

    } catch (error) {
      const processingTime = Date.now() - startTime;
      
      requestLogger.error('Image crop failed', {
        context: 'CROP',
        error: error as Error,
        data: { processingTime },
      });

      next(error);
    }
  }
);

// Start enhancement job endpoint
router.post('/enhance',
  validators.enhanceImage,
  handleValidationErrors,
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    const startTime = Date.now();
    const requestLogger = logger.createRequestLogger(req.session?.id || 'unknown');
    
    try {
      const { imageId, enhancementType, model, options = {}, faceBoxes } = req.body;
      
      requestLogger.info('Starting AI enhancement', {
        context: 'AI_ENHANCE',
        data: { imageId, enhancementType, model, options },
      });

      // Load file metadata
      const metadata = await fileManager.loadFileMetadata(imageId);
      if (!metadata) {
        res.status(404).json({
          error: {
            code: 'FILE_NOT_FOUND',
            message: 'Image file not found',
          },
        });
        return;
      }

      // Validate file exists and is accessible
      const isValid = await fileManager.validateFile(imageId);
      if (!isValid) {
        res.status(404).json({
          error: {
            code: 'FILE_INACCESSIBLE',
            message: 'Image file is not accessible',
          },
        });
        return;
      }

      // Check if AI services are available
      if (!aiService.isAvailable()) {
        res.status(503).json({
          error: {
            code: 'AI_SERVICE_UNAVAILABLE',
            message: 'AI enhancement services are currently unavailable',
          },
        });
        return;
      }

      // Create processing result entry
      const resultId = await fileManager.addProcessingResult(imageId, {
        type: 'enhance',
        status: 'pending',
        model: model || enhancementType,
        parameters: { enhancementType, model, options },
      });

      // Provide local file path for direct upload to provider (do not rely on localhost URL)
      const imageUrl = `${req.protocol}://${req.get('host')}/api/files/${imageId}`;

      // If faceBoxes present and enhancementType is 'hybrid' or model is not explicitly set, perform hybrid pipeline
      const isHybrid = (enhancementType === 'hybrid' || !model) && Array.isArray(faceBoxes) && faceBoxes.length > 0;

      if (isHybrid) {
        // 1) Upscale full image with Real-ESRGAN
        const bgPrediction = await aiService.startEnhancement({
          imageFilePath: metadata.path,
          model: 'real-esrgan',
          options: { scale: options.scale || 2 },
        });

        const bgResult = await aiService.pollPredictionUntilComplete(bgPrediction.id);
        if (!bgResult.success || !bgResult.outputUrl) {
          throw new Error(bgResult.error || 'Background enhancement failed');
        }

        // 2) Enhance faces with CodeFormer and composite
        // Download background
        const fetch = (await import('node-fetch')).default as any;
        const bgResp = await fetch(bgResult.outputUrl);
        const bgBuffer = Buffer.from(await bgResp.arrayBuffer());

        const sharp = (await import('sharp')).default;
        let compositeLayers: { input: Buffer; left: number; top: number }[] = [];

        for (const box of faceBoxes as Array<{ x: number; y: number; width: number; height: number }>) {
          // Crop original face region
          const faceBuffer = await sharp(metadata.path)
            .extract({ left: Math.round(box.x), top: Math.round(box.y), width: Math.round(box.width), height: Math.round(box.height) })
            .toBuffer();

          // Enhance face region via CodeFormer
          const faceFileMeta = await fileManager.createFileFromBuffer(faceBuffer, 'face.png', 'image/png', metadata.sessionId);
          const facePred = await aiService.startEnhancement({ imageFilePath: faceFileMeta.path, model: 'codeformer', options: { codeformer_fidelity: options.fidelity || 0.7, background_enhance: true } });
          const faceOut = await aiService.pollPredictionUntilComplete(facePred.id);
          if (!faceOut.success || !faceOut.outputUrl) continue;
          const faceResp = await fetch(faceOut.outputUrl);
          const faceEnhancedBuffer = Buffer.from(await faceResp.arrayBuffer());

          // Scale placement for background scale factor
          const scale = options.scale || 2;
          const left = Math.round(box.x * scale);
          const top = Math.round(box.y * scale);
          const width = Math.round(box.width * scale);
          const height = Math.round(box.height * scale);
          // Resize enhanced face to scaled box size
          const resizedFace = await sharp(faceEnhancedBuffer).resize(width, height, { fit: 'cover' }).toBuffer();
          compositeLayers.push({ input: resizedFace, left, top });
        }

        if (compositeLayers.length === 0) {
          throw new Error('No face layers produced');
        }

        // Composite on upscaled background
        const finalBuffer = await (await import('sharp')).default(bgBuffer).composite(compositeLayers).png().toBuffer();
        const finalMeta = await fileManager.createFileFromBuffer(finalBuffer, 'hybrid.png', 'image/png', metadata.sessionId);

        // Update processing result as completed
        await fileManager.updateProcessingResult(imageId, resultId, {
          status: 'completed',
          resultPath: `/api/files/${finalMeta.id}`,
          processingTime: Date.now() - startTime,
          parameters: { ...options, faceBoxes, predictionId: bgPrediction.id },
        });

        res.status(202).json({
          success: true,
          data: {
            jobId: resultId,
            predictionId: bgPrediction.id,
            imageId,
            enhancementType: 'hybrid',
            model: 'hybrid',
            status: 'completed',
            resultUrl: `/api/files/${finalMeta.id}`,
          },
          meta: { processingTime: Date.now() - startTime, sessionId: req.session?.id },
        });
        return;
      }

      // Start AI enhancement (non-hybrid)
      let prediction;
      
      if (model) {
        const fsPromises = await import('fs/promises');
        // Use specific model
        prediction = await aiService.startEnhancement({
          imageFilePath: metadata.path,
          imageBuffer: await fsPromises.readFile(metadata.path),
          imageUrl,
          model,
          options,
        });
      } else {
        // Use automatic model selection - for now, just start with the enhancement type
        const modelName = enhancementType === 'face-enhancement' ? 'codeformer' : 'real-esrgan';
        const fsPromises = await import('fs/promises');
        prediction = await aiService.startEnhancement({
          imageFilePath: metadata.path,
          imageBuffer: await fsPromises.readFile(metadata.path),
          imageUrl,
          model: modelName,
          options,
        });
      }

      // Update processing status to processing
      await fileManager.updateProcessingResult(imageId, resultId, {
        status: 'processing',
      });

      requestLogger.info('AI enhancement job started', {
        context: 'AI_ENHANCE',
        data: {
          imageId,
          resultId,
          predictionId: prediction.id,
          enhancementType,
          model: model || enhancementType,
        },
      });

      // Update processing result with prediction ID
      await fileManager.updateProcessingResult(imageId, resultId, {
        status: 'processing',
        parameters: {
          ...options,
          predictionId: prediction.id,
        },
      });

      res.status(202).json({
        success: true,
        data: {
          jobId: resultId,
          predictionId: prediction.id,
          imageId,
          enhancementType,
          model: model || enhancementType,
          status: 'processing',
          estimatedTime: 60,
          statusUrl: `/api/enhance/${resultId}/status`,
          cancelUrl: `/api/enhance/${resultId}/cancel`,
        },
        meta: {
          processingTime: Date.now() - startTime,
          sessionId: req.session?.id,
        },
      });

    } catch (error) {
      const processingTime = Date.now() - startTime;
      
      requestLogger.error('AI enhancement startup failed', {
        context: 'AI_ENHANCE',
        error: error as Error,
        data: { processingTime },
      });

      next(error);
    }
  }
);

// Get enhancement status endpoint
router.get('/:jobId/status',
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const { jobId } = req.params;
      const { imageId } = req.query as { imageId?: string };

      if (!imageId) {
        res.status(400).json({
          error: {
            code: 'IMAGE_ID_REQUIRED',
            message: 'imageId query parameter is required for status lookups',
          },
        });
        return;
      }

      const metadata = await fileManager.loadFileMetadata(imageId);
      if (!metadata || !metadata.processingResults) {
        res.status(404).json({
          error: {
            code: 'JOB_NOT_FOUND',
            message: 'No processing results found for this image',
          },
        });
        return;
      }

      const result = metadata.processingResults.find(r => r.id === jobId);
      if (!result) {
        res.status(404).json({
          error: {
            code: 'JOB_NOT_FOUND',
            message: 'Enhancement job not found',
          },
        });
        return;
      }

      const predictionId = result.parameters?.predictionId as string | undefined;
      if (!predictionId) {
        res.status(404).json({
          error: {
            code: 'PREDICTION_NOT_FOUND',
            message: 'Prediction ID not found for this job',
          },
        });
        return;
      }

      // Query Replicate prediction status
      const status = await aiService.getPredictionStatus(predictionId);

      // Update stored result status when terminal
      if (status.status === 'succeeded') {
        await fileManager.updateProcessingResult(imageId, jobId, {
          status: 'completed',
          resultPath: Array.isArray(status.output) ? status.output[0] : (status.output as any),
        });
      } else if (status.status === 'failed' || status.status === 'canceled') {
        await fileManager.updateProcessingResult(imageId, jobId, {
          status: status.status === 'failed' ? 'failed' : 'failed',
          error: status.error || 'Prediction not completed',
        });
      } else {
        await fileManager.updateProcessingResult(imageId, jobId, {
          status: 'processing',
        });
      }

      res.json({
        success: true,
        data: {
          jobId,
          imageId,
          status: status.status === 'succeeded' ? 'completed' : status.status,
          resultUrl: Array.isArray(status.output) ? status.output?.[0] : (status.output as any),
          error: status.error,
          logs: status.logs,
        },
      });

    } catch (error) {
      next(error);
    }
  }
);

// Cancel enhancement job endpoint
router.delete('/:jobId/cancel',
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const { jobId } = req.params;
      const requestLogger = logger.createRequestLogger(req.session?.id || 'unknown');
      
      requestLogger.info('Cancelling enhancement job', {
        context: 'AI_ENHANCE',
        data: { jobId },
      });

      res.json({
        success: true,
        message: 'Enhancement job cancelled',
        data: {
          jobId,
          status: 'cancelled',
        },
      });

    } catch (error) {
      next(error);
    }
  }
);

// Get available AI models endpoint
router.get('/models',
  async (_req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const models = aiService.getAvailableModels();
      const healthStatus = await aiService.getHealthStatus();

      res.json({
        success: true,
        data: {
          models: models.map(model => ({
            name: model.name,
            id: model.name.toLowerCase().replace(/[^a-z0-9]/g, '-'),
            type: model.type,
            description: model.description,
            estimatedTime: model.estimatedTime,
            maxInputSize: model.maxInputSize,
            supportedFormats: model.supportedFormats,
          })),
          serviceStatus: {
            available: healthStatus.available,
            modelsLoaded: healthStatus.modelsLoaded,
            lastCheck: healthStatus.lastCheck,
          },
        },
      });

    } catch (error) {
      next(error);
    }
  }
);

// Batch enhancement endpoint
router.post('/batch',
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const { imageIds, enhancementType, options = {} } = req.body;
      const requestLogger = logger.createRequestLogger(req.session?.id || 'unknown');
      
      if (!Array.isArray(imageIds) || imageIds.length === 0) {
        res.status(400).json({
          error: {
            code: 'INVALID_IMAGE_IDS',
            message: 'imageIds must be a non-empty array',
          },
        });
        return;
      }

      if (imageIds.length > 10) {
        res.status(400).json({
          error: {
            code: 'TOO_MANY_IMAGES',
            message: 'Maximum 10 images can be processed in a batch',
          },
        });
        return;
      }

      requestLogger.info('Starting batch enhancement', {
        context: 'AI_BATCH',
        data: {
          imageCount: imageIds.length,
          enhancementType,
          options,
        },
      });

      const batchId = uuidv4();
      const jobs = [];

      // Create enhancement jobs for each image
      for (const imageId of imageIds) {
        try {
          const metadata = await fileManager.loadFileMetadata(imageId);
          if (metadata) {
            const resultId = await fileManager.addProcessingResult(imageId, {
              type: 'enhance',
              status: 'pending',
              parameters: { enhancementType, options, batchId },
            });
            
            jobs.push({
              imageId,
              jobId: resultId,
              status: 'pending',
            });
          }
        } catch (error) {
          jobs.push({
            imageId,
            jobId: null,
            status: 'failed',
            error: 'File not found',
          });
        }
      }

      res.status(202).json({
        success: true,
        data: {
          batchId,
          jobs,
          summary: {
            total: imageIds.length,
            pending: jobs.filter(j => j.status === 'pending').length,
            failed: jobs.filter(j => j.status === 'failed').length,
          },
          statusUrl: `/api/enhance/batch/${batchId}/status`,
        },
        meta: {
          sessionId: req.session?.id,
        },
      });

    } catch (error) {
      next(error);
    }
  }
);

export default router; 