import { Router, Request, Response, NextFunction } from 'express';
// import path from 'path'; // Currently unused
import fs from 'fs';
import { fileManager } from '../utils/fileManager';
import { imageProcessor } from '../services/imageProcessor';
import { logger } from '../utils/logger';

const router = Router();

// Serve file by ID
router.get('/:fileId',
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { fileId } = req.params;
      const requestLogger = logger.createRequestLogger(req.session?.id || 'unknown');
      
      const metadata = await fileManager.loadFileMetadata(fileId);
      
      if (!metadata) {
        return res.status(404).json({
          error: {
            code: 'FILE_NOT_FOUND',
            message: 'File not found',
          },
        });
      }

      // Check if file exists on disk
      if (!fs.existsSync(metadata.path)) {
        requestLogger.warn('File metadata exists but file missing from disk', {
          context: 'FILE_SERVE',
          data: { fileId, path: metadata.path },
        });
        
        return res.status(404).json({
          error: {
            code: 'FILE_MISSING',
            message: 'File not found on disk',
          },
        });
      }

      // Update last accessed time
      await fileManager.updateFileAccess(fileId);

      // Set appropriate headers
      res.setHeader('Content-Type', metadata.mimetype);
      res.setHeader('Content-Length', metadata.size);
      res.setHeader('Content-Disposition', `inline; filename="${metadata.originalName}"`);
      res.setHeader('Cache-Control', 'public, max-age=3600'); // Cache for 1 hour
      res.setHeader('ETag', `"${fileId}-${metadata.uploadedAt.getTime()}"`);
      
      // Check if client has cached version
      const clientETag = req.headers['if-none-match'];
      if (clientETag === `"${fileId}-${metadata.uploadedAt.getTime()}"`) {
        return res.status(304).end();
      }

      // Stream the file
      const stream = fileManager.getFileStream(metadata.path);
      
      stream.on('error', (error) => {
        requestLogger.error('Error streaming file', {
          context: 'FILE_SERVE',
          error,
          data: { fileId, path: metadata.path },
        });
        
        if (!res.headersSent) {
          res.status(500).json({
            error: {
              code: 'FILE_STREAM_ERROR',
              message: 'Error streaming file',
            },
          });
        }
      });

      stream.pipe(res);

      requestLogger.debug('File served', {
        context: 'FILE_SERVE',
        data: {
          fileId,
          filename: metadata.filename,
          size: metadata.size,
          mimetype: metadata.mimetype,
        },
      });

    } catch (error) {
      return next(error);
    }
  }
);

// Serve thumbnail by file ID
router.get('/:fileId/thumbnail',
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { fileId } = req.params;
      const size = parseInt(req.query.size as string) || 300;
      const requestLogger = logger.createRequestLogger(req.session?.id || 'unknown');
      
      // Validate size parameter
      if (size < 50 || size > 1000) {
        return res.status(400).json({
          error: {
            code: 'INVALID_SIZE',
            message: 'Thumbnail size must be between 50 and 1000 pixels',
          },
        });
      }

      const metadata = await fileManager.loadFileMetadata(fileId);
      
      if (!metadata) {
        return res.status(404).json({
          error: {
            code: 'FILE_NOT_FOUND',
            message: 'File not found',
          },
        });
      }

      // Check if original file exists
      if (!fs.existsSync(metadata.path)) {
        return res.status(404).json({
          error: {
            code: 'FILE_MISSING',
            message: 'Original file not found on disk',
          },
        });
      }

      // Generate thumbnail path
      const thumbnailPath = metadata.path.replace(/(\.[^.]+)$/, `_thumb_${size}$1`);
      
      // Check if thumbnail already exists
      if (!fs.existsSync(thumbnailPath)) {
        requestLogger.debug('Generating thumbnail', {
          context: 'THUMBNAIL',
          data: { fileId, size },
        });
        
        try {
          await imageProcessor.generateThumbnail(metadata.path, thumbnailPath, size);
        } catch (error) {
          requestLogger.error('Thumbnail generation failed', {
            context: 'THUMBNAIL',
            error: error as Error,
            data: { fileId, size },
          });
          
          return res.status(500).json({
            error: {
              code: 'THUMBNAIL_GENERATION_FAILED',
              message: 'Failed to generate thumbnail',
            },
          });
        }
      }

      // Update last accessed time
      await fileManager.updateFileAccess(fileId);

      // Get thumbnail stats
      const thumbnailStats = fs.statSync(thumbnailPath);
      
      // Set appropriate headers
      res.setHeader('Content-Type', metadata.mimetype);
      res.setHeader('Content-Length', thumbnailStats.size);
      res.setHeader('Content-Disposition', `inline; filename="thumb_${metadata.originalName}"`);
      res.setHeader('Cache-Control', 'public, max-age=86400'); // Cache for 1 day
      res.setHeader('ETag', `"thumb-${fileId}-${size}-${metadata.uploadedAt.getTime()}"`);
      
      // Check if client has cached version
      const clientETag = req.headers['if-none-match'];
      if (clientETag === `"thumb-${fileId}-${size}-${metadata.uploadedAt.getTime()}"`) {
        return res.status(304).end();
      }

      // Stream the thumbnail
      const stream = fileManager.getFileStream(thumbnailPath);
      
      stream.on('error', (error) => {
        requestLogger.error('Error streaming thumbnail', {
          context: 'THUMBNAIL',
          error,
          data: { fileId, size },
        });
        
        if (!res.headersSent) {
          res.status(500).json({
            error: {
              code: 'THUMBNAIL_STREAM_ERROR',
              message: 'Error streaming thumbnail',
            },
          });
        }
      });

      stream.pipe(res);

      requestLogger.debug('Thumbnail served', {
        context: 'THUMBNAIL',
        data: {
          fileId,
          size,
          fileSize: thumbnailStats.size,
        },
      });

    } catch (error) {
      return next(error);
    }
  }
);

// Download file (with proper download headers)
router.get('/:fileId/download',
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { fileId } = req.params;
      const requestLogger = logger.createRequestLogger(req.session?.id || 'unknown');
      
      const metadata = await fileManager.loadFileMetadata(fileId);
      
      if (!metadata) {
        return res.status(404).json({
          error: {
            code: 'FILE_NOT_FOUND',
            message: 'File not found',
          },
        });
      }

      // Check if file exists on disk
      if (!fs.existsSync(metadata.path)) {
        return res.status(404).json({
          error: {
            code: 'FILE_MISSING',
            message: 'File not found on disk',
          },
        });
      }

      // Update last accessed time
      await fileManager.updateFileAccess(fileId);

      // Set download headers
      res.setHeader('Content-Type', 'application/octet-stream');
      res.setHeader('Content-Length', metadata.size);
      res.setHeader('Content-Disposition', `attachment; filename="${metadata.originalName}"`);
      
      // Stream the file
      const stream = fileManager.getFileStream(metadata.path);
      
      stream.on('error', (error) => {
        requestLogger.error('Error downloading file', {
          context: 'FILE_DOWNLOAD',
          error,
          data: { fileId, path: metadata.path },
        });
        
        if (!res.headersSent) {
          res.status(500).json({
            error: {
              code: 'DOWNLOAD_ERROR',
              message: 'Error downloading file',
            },
          });
        }
      });

      stream.pipe(res);

      requestLogger.info('File downloaded', {
        context: 'FILE_DOWNLOAD',
        data: {
          fileId,
          filename: metadata.filename,
          originalName: metadata.originalName,
          size: metadata.size,
        },
      });

    } catch (error) {
      return next(error);
    }
  }
);

// Get file metadata as JSON
router.get('/:fileId/metadata',
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { fileId } = req.params;
      
      const metadata = await fileManager.loadFileMetadata(fileId);
      
      if (!metadata) {
        return res.status(404).json({
          error: {
            code: 'FILE_NOT_FOUND',
            message: 'File not found',
          },
        });
      }

      // Get current image info if file exists
      let imageInfo = null;
      if (fs.existsSync(metadata.path)) {
        try {
          imageInfo = await imageProcessor.getImageInfo(metadata.path);
        } catch (error) {
          console.warn('Could not get image info for file:', fileId);
        }
      }

      res.json({
        success: true,
        data: {
          fileId: metadata.id,
          filename: metadata.filename,
          originalName: metadata.originalName,
          sessionId: metadata.sessionId,
          mimetype: metadata.mimetype,
          size: metadata.size,
          sizeFormatted: formatBytes(metadata.size),
          dimensions: imageInfo ? {
            width: imageInfo.width,
            height: imageInfo.height,
          } : null,
          format: imageInfo?.format,
          hasAlpha: imageInfo?.hasAlpha,
          colorSpace: imageInfo?.colorSpace,
          uploadedAt: metadata.uploadedAt,
          lastAccessed: metadata.lastAccessed,
          isProcessed: metadata.isProcessed,
          processingResults: metadata.processingResults || [],
          urls: {
            view: `/api/files/${metadata.id}`,
            thumbnail: `/api/files/${metadata.id}/thumbnail`,
            download: `/api/files/${metadata.id}/download`,
            metadata: `/api/files/${metadata.id}/metadata`,
          },
        },
      });

    } catch (error) {
      return next(error);
    }
  }
);

// Helper function to format bytes
function formatBytes(bytes: number): string {
  if (bytes === 0) return '0 Bytes';
  
  const k = 1024;
  const sizes = ['Bytes', 'KB', 'MB', 'GB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  
  return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
}

export default router; 