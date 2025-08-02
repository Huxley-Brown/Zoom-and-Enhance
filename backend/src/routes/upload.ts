import { Router, Request, Response, NextFunction } from 'express';
import { handleUpload } from '../middleware/upload';
import { validators, handleValidationErrors, rateLimits } from '../middleware';
import { fileManager } from '../utils/fileManager';
import { imageProcessor } from '../services/imageProcessor';
import { logger } from '../utils/logger';

const router = Router();

// Apply upload rate limiting
router.use(rateLimits.upload);

// Upload single file endpoint
router.post('/file', 
  handleUpload('single'),
  validators.uploadFile,
  handleValidationErrors,
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    const startTime = Date.now();
    const requestLogger = logger.createRequestLogger(req.session?.id || 'unknown');
    
    try {
      if (!req.file) {
        res.status(400).json({
          error: {
            code: 'NO_FILE_UPLOADED',
            message: 'No file was uploaded',
          },
        });
        return;
      }

      requestLogger.info('Processing uploaded file', {
        context: 'UPLOAD',
        data: {
          filename: req.file.originalname,
          size: req.file.size,
          mimetype: req.file.mimetype,
        },
      });

      // Validate image file
      const isValidImage = await imageProcessor.validateImage(req.file.path);
      if (!isValidImage) {
        res.status(400).json({
          error: {
            code: 'INVALID_IMAGE',
            message: 'Uploaded file is not a valid image',
          },
        });
        return;
      }

      // Get image information
      const imageInfo = await imageProcessor.getImageInfo(req.file.path);
      
      // Create file entry in file manager
      const sessionId = req.session?.id || 'default';
      const fileMetadata = await fileManager.createFileEntry(req.file, sessionId);

      // Generate thumbnail
      const thumbnailPath = req.file.path.replace(/(\.[^.]+)$/, '_thumb$1');
      await imageProcessor.generateThumbnail(req.file.path, thumbnailPath, 300);

      const processingTime = Date.now() - startTime;

      // Log successful upload
      logger.upload(req.file.originalname, req.file.size, sessionId, {
        success: true,
        processingTime,
      });

      res.status(201).json({
        success: true,
        data: {
          fileId: fileMetadata.id,
          filename: fileMetadata.filename,
          originalName: fileMetadata.originalName,
          sessionId: fileMetadata.sessionId,
          size: fileMetadata.size,
          dimensions: {
            width: imageInfo.width,
            height: imageInfo.height,
          },
          format: imageInfo.format,
          hasAlpha: imageInfo.hasAlpha,
          uploadedAt: fileMetadata.uploadedAt,
          thumbnailAvailable: true,
          url: `/api/files/${fileMetadata.id}`,
          thumbnailUrl: `/api/files/${fileMetadata.id}/thumbnail`,
        },
        meta: {
          processingTime,
          sessionId,
        },
      });

    } catch (error) {
      const processingTime = Date.now() - startTime;
      
      // Log failed upload
      if (req.file) {
        logger.upload(req.file.originalname, req.file.size, req.session?.id || 'unknown', {
          success: false,
          error: error as Error,
          processingTime,
        });
      }

      requestLogger.error('File upload failed', {
        context: 'UPLOAD',
        error: error as Error,
      });

      next(error);
    }
  }
);

// Upload multiple files endpoint
router.post('/files',
  handleUpload('multiple'),
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    const startTime = Date.now();
    const requestLogger = logger.createRequestLogger(req.session?.id || 'unknown');
    
    try {
      if (!req.files || !Array.isArray(req.files) || req.files.length === 0) {
        res.status(400).json({
          error: {
            code: 'NO_FILES_UPLOADED',
            message: 'No files were uploaded',
          },
        });
        return;
      }

      const files = req.files as Express.Multer.File[];
      const sessionId = req.session?.id || 'default';
      const results = [];
      const errors = [];

      requestLogger.info('Processing multiple uploaded files', {
        context: 'UPLOAD',
        data: { fileCount: files.length },
      });

      // Process each file
      for (let i = 0; i < files.length; i++) {
        const file = files[i];
        
        try {
          // Validate image file
          const isValidImage = await imageProcessor.validateImage(file.path);
          if (!isValidImage) {
            errors.push({
              filename: file.originalname,
              error: 'Invalid image file',
            });
            continue;
          }

          // Get image information
          const imageInfo = await imageProcessor.getImageInfo(file.path);
          
          // Create file entry
          const fileMetadata = await fileManager.createFileEntry(file, sessionId);

          // Generate thumbnail
          const thumbnailPath = file.path.replace(/(\.[^.]+)$/, '_thumb$1');
          await imageProcessor.generateThumbnail(file.path, thumbnailPath, 300);

          results.push({
            fileId: fileMetadata.id,
            filename: fileMetadata.filename,
            originalName: fileMetadata.originalName,
            size: fileMetadata.size,
            dimensions: {
              width: imageInfo.width,
              height: imageInfo.height,
            },
            format: imageInfo.format,
            uploadedAt: fileMetadata.uploadedAt,
            url: `/api/files/${fileMetadata.id}`,
            thumbnailUrl: `/api/files/${fileMetadata.id}/thumbnail`,
          });

          // Log individual file upload
          logger.upload(file.originalname, file.size, sessionId, {
            success: true,
          });

        } catch (error) {
          errors.push({
            filename: file.originalname,
            error: error instanceof Error ? error.message : 'Unknown error',
          });

          logger.upload(file.originalname, file.size, sessionId, {
            success: false,
            error: error as Error,
          });
        }
      }

      const processingTime = Date.now() - startTime;

      res.status(201).json({
        success: true,
        data: {
          uploaded: results,
          errors: errors,
          summary: {
            total: files.length,
            successful: results.length,
            failed: errors.length,
          },
        },
        meta: {
          processingTime,
          sessionId,
        },
      });

    } catch (error) {
      requestLogger.error('Multiple file upload failed', {
        context: 'UPLOAD',
        error: error as Error,
      });

      next(error);
    }
  }
);

// Get upload status/info
router.get('/status/:sessionId',
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const { sessionId } = req.params;
      
      const sessionInfo = await fileManager.getSessionInfo(sessionId);
      
      if (!sessionInfo) {
        res.status(404).json({
          error: {
            code: 'SESSION_NOT_FOUND',
            message: 'Session not found',
          },
        });
        return;
      }

      res.json({
        success: true,
        data: {
          sessionId: sessionInfo.id,
          createdAt: sessionInfo.createdAt,
          lastActivity: sessionInfo.lastActivity,
          totalFiles: sessionInfo.totalFiles,
          totalSize: sessionInfo.totalSize,
          totalSizeMB: Math.round(sessionInfo.totalSize / (1024 * 1024) * 100) / 100,
          files: sessionInfo.files.map(file => ({
            fileId: file.id,
            filename: file.filename,
            originalName: file.originalName,
            size: file.size,
            uploadedAt: file.uploadedAt,
            isProcessed: file.isProcessed,
            processingResults: file.processingResults?.length || 0,
            url: `/api/files/${file.id}`,
          })),
        },
      });

    } catch (error) {
      next(error);
    }
  }
);

// Get file metadata
router.get('/info/:fileId',
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const { fileId } = req.params;
      
      const metadata = await fileManager.loadFileMetadata(fileId);
      
      if (!metadata) {
        res.status(404).json({
          error: {
            code: 'FILE_NOT_FOUND',
            message: 'File not found',
          },
        });
        return;
      }

      // Update last accessed time
      await fileManager.updateFileAccess(fileId);

      // Get current image info
      let imageInfo = null;
      try {
        imageInfo = await imageProcessor.getImageInfo(metadata.path);
      } catch (error) {
        console.warn('Could not get image info for file:', fileId);
      }

      res.json({
        success: true,
        data: {
          fileId: metadata.id,
          filename: metadata.filename,
          originalName: metadata.originalName,
          sessionId: metadata.sessionId,
          size: metadata.size,
          dimensions: imageInfo ? {
            width: imageInfo.width,
            height: imageInfo.height,
          } : null,
          format: imageInfo?.format,
          hasAlpha: imageInfo?.hasAlpha,
          uploadedAt: metadata.uploadedAt,
          lastAccessed: metadata.lastAccessed,
          isProcessed: metadata.isProcessed,
          processingResults: metadata.processingResults || [],
          url: `/api/files/${metadata.id}`,
          thumbnailUrl: `/api/files/${metadata.id}/thumbnail`,
        },
      });

    } catch (error) {
      next(error);
    }
  }
);

// Delete uploaded file
router.delete('/:fileId',
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const { fileId } = req.params;
      const requestLogger = logger.createRequestLogger(req.session?.id || 'unknown');
      
      const metadata = await fileManager.loadFileMetadata(fileId);
      
      if (!metadata) {
        res.status(404).json({
          error: {
            code: 'FILE_NOT_FOUND',
            message: 'File not found',
          },
        });
        return;
      }

      // Delete file and all associated data
      await fileManager.deleteFile(fileId);

      requestLogger.info('File deleted', {
        context: 'UPLOAD',
        data: {
          fileId,
          filename: metadata.filename,
          originalName: metadata.originalName,
        },
      });

      res.json({
        success: true,
        message: 'File deleted successfully',
        data: {
          fileId,
          filename: metadata.filename,
        },
      });

    } catch (error) {
      next(error);
    }
  }
);

export default router; 