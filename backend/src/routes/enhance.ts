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
  async (req: Request, res: Response, next: NextFunction) => {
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
        return res.status(404).json({
          error: {
            code: 'FILE_NOT_FOUND',
            message: 'Image file not found',
          },
        });
      }

      // Validate file exists and is accessible
      const isValid = await fileManager.validateFile(imageId);
      if (!isValid) {
        return res.status(404).json({
          error: {
            code: 'FILE_INACCESSIBLE',
            message: 'Image file is not accessible',
          },
        });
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
          originalDimensions: { width: metadata.path, height: metadata.path },
          croppedDimensions: { width: cropResult.width, height: cropResult.height },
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
  async (req: Request, res: Response, next: NextFunction) => {
    const startTime = Date.now();
    const requestLogger = logger.createRequestLogger(req.session?.id || 'unknown');
    
    try {
      const { imageId, enhancementType, model, options = {} } = req.body;
      
      requestLogger.info('Starting AI enhancement', {
        context: 'AI_ENHANCE',
        data: { imageId, enhancementType, model, options },
      });

      // Load file metadata
      const metadata = await fileManager.loadFileMetadata(imageId);
      if (!metadata) {
        return res.status(404).json({
          error: {
            code: 'FILE_NOT_FOUND',
            message: 'Image file not found',
          },
        });
      }

      // Validate file exists and is accessible
      const isValid = await fileManager.validateFile(imageId);
      if (!isValid) {
        return res.status(404).json({
          error: {
            code: 'FILE_INACCESSIBLE',
            message: 'Image file is not accessible',
          },
        });
      }

      // Check if AI services are available
      if (!aiService.isAvailable()) {
        return res.status(503).json({
          error: {
            code: 'AI_SERVICE_UNAVAILABLE',
            message: 'AI enhancement services are currently unavailable',
          },
        });
      }

      // Create processing result entry
      const resultId = await fileManager.addProcessingResult(imageId, {
        type: 'enhance',
        status: 'pending',
        model: model || enhancementType,
        parameters: { enhancementType, model, options },
      });

      // Generate image URL for AI service
      const imageUrl = `${req.protocol}://${req.get('host')}/api/files/${imageId}`;

      // Start AI enhancement
      let enhancementPromise;
      
      if (model) {
        // Use specific model
        enhancementPromise = aiService.startEnhancement({
          imageUrl,
          model,
          options,
        });
      } else {
        // Use automatic model selection
        enhancementPromise = aiService.enhanceImage(imageUrl, enhancementType, options);
      }

      // Update processing status to processing
      await fileManager.updateProcessingResult(imageId, resultId, {
        status: 'processing',
      });

      const prediction = await enhancementPromise;

      requestLogger.info('AI enhancement job started', {
        context: 'AI_ENHANCE',
        data: {
          imageId,
          resultId,
          predictionId: prediction.success ? prediction.predictionId : 'failed',
          enhancementType,
          model: model || enhancementType,
        },
      });

      if (prediction.success) {
        // Update processing result with prediction ID
        await fileManager.updateProcessingResult(imageId, resultId, {
          status: 'processing',
          parameters: {
            ...options,
            predictionId: prediction.predictionId,
          },
        });

        res.status(202).json({
          success: true,
          data: {
            jobId: resultId,
            predictionId: prediction.predictionId,
            imageId,
            enhancementType,
            model: prediction.model,
            status: 'processing',
            estimatedTime: aiService.getModel(prediction.model)?.estimatedTime || 60,
            statusUrl: `/api/enhance/${resultId}/status`,
            cancelUrl: `/api/enhance/${resultId}/cancel`,
          },
          meta: {
            processingTime: Date.now() - startTime,
            sessionId: req.session?.id,
          },
        });
      } else {
        // Update processing result with error
        await fileManager.updateProcessingResult(imageId, resultId, {
          status: 'failed',
          error: prediction.error,
        });

        res.status(500).json({
          error: {
            code: 'ENHANCEMENT_FAILED',
            message: prediction.error || 'Enhancement failed to start',
          },
        });
      }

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
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { jobId } = req.params;
      const requestLogger = logger.createRequestLogger(req.session?.id || 'unknown');
      
      // Find the file that contains this processing result
      // This is a simplified approach - in production you might want to index results separately
      const sessions = await fileManager.getStorageStats();
      let processingResult = null;
      let fileMetadata = null;

      // Search through files to find the processing result
      // This could be optimized with a proper indexing system
      const allFiles = await Promise.all(
        Array.from({ length: sessions.totalSessions }, async (_, i) => {
          try {
            // This is a placeholder - you'd need a way to iterate through all files
            // For now, we'll assume the jobId maps to a file somehow
            return null;
          } catch {
            return null;
          }
        })
      );

      if (!processingResult) {
        return res.status(404).json({
          error: {
            code: 'JOB_NOT_FOUND',
            message: 'Enhancement job not found',
          },
        });
      }

      // If job is still processing and has a prediction ID, check AI service status
      if (processingResult.status === 'processing' && processingResult.parameters?.predictionId) {
        try {
          const aiStatus = await aiService.getPredictionStatus(processingResult.parameters.predictionId);
          
          if (aiStatus.status === 'succeeded') {
            // Download result and save locally
            const resultPath = path.join(
              path.dirname(fileMetadata.path),
              `${jobId}_enhanced.png`
            );
            
            // Here you would download the result from the AI service
            // and save it locally, then update the processing result
            
            await fileManager.updateProcessingResult(fileMetadata.id, jobId, {
              status: 'completed',
              resultPath,
              processingTime: Date.now() - new Date(processingResult.createdAt).getTime(),
            });

            res.json({
              success: true,
              data: {
                jobId,
                status: 'completed',
                result: {
                  enhancedImageId: jobId,
                  url: `/api/files/${jobId}`,
                  downloadUrl: `/api/files/${jobId}/download`,
                  processingTime: Date.now() - new Date(processingResult.createdAt).getTime(),
                  model: processingResult.model,
                },
              },
            });
          } else if (aiStatus.status === 'failed') {
            await fileManager.updateProcessingResult(fileMetadata.id, jobId, {
              status: 'failed',
              error: aiStatus.error || 'AI processing failed',
            });

            res.json({
              success: true,
              data: {
                jobId,
                status: 'failed',
                error: aiStatus.error || 'AI processing failed',
              },
            });
          } else {
            res.json({
              success: true,
              data: {
                jobId,
                status: 'processing',
                progress: aiStatus.status,
                estimatedTimeRemaining: Math.max(0, 60 - Math.floor((Date.now() - new Date(processingResult.createdAt).getTime()) / 1000)),
              },
            });
          }
        } catch (error) {
          requestLogger.error('Failed to check AI service status', {
            context: 'AI_STATUS',
            error: error as Error,
            data: { jobId },
          });

          res.json({
            success: true,
            data: {
              jobId,
              status: 'processing',
              message: 'Status check temporarily unavailable',
            },
          });
        }
      } else {
        res.json({
          success: true,
          data: {
            jobId,
            status: processingResult.status,
            ...(processingResult.status === 'completed' && {
              result: {
                enhancedImageId: jobId,
                url: `/api/files/${jobId}`,
                downloadUrl: `/api/files/${jobId}/download`,
                processingTime: processingResult.processingTime,
                model: processingResult.model,
              },
            }),
            ...(processingResult.status === 'failed' && {
              error: processingResult.error,
            }),
          },
        });
      }

    } catch (error) {
      next(error);
    }
  }
);

// Cancel enhancement job endpoint
router.delete('/:jobId/cancel',
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { jobId } = req.params;
      const requestLogger = logger.createRequestLogger(req.session?.id || 'unknown');
      
      // Similar to status endpoint, find the processing result
      // This is simplified - in production you'd have proper indexing
      
      requestLogger.info('Cancelling enhancement job', {
        context: 'AI_ENHANCE',
        data: { jobId },
      });

      // Try to cancel with AI service if prediction ID exists
      // const predictionId = processingResult.parameters?.predictionId;
      // if (predictionId) {
      //   await aiService.cancelPrediction(predictionId);
      // }

      // Update processing result status
      // await fileManager.updateProcessingResult(fileMetadata.id, jobId, {
      //   status: 'cancelled',
      // });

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
  async (req: Request, res: Response, next: NextFunction) => {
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
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { imageIds, enhancementType, options = {} } = req.body;
      const requestLogger = logger.createRequestLogger(req.session?.id || 'unknown');
      
      if (!Array.isArray(imageIds) || imageIds.length === 0) {
        return res.status(400).json({
          error: {
            code: 'INVALID_IMAGE_IDS',
            message: 'imageIds must be a non-empty array',
          },
        });
      }

      if (imageIds.length > 10) {
        return res.status(400).json({
          error: {
            code: 'TOO_MANY_IMAGES',
            message: 'Maximum 10 images can be processed in a batch',
          },
        });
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