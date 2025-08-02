import express from 'express';
import path from 'path';
import { applyMiddleware, errorHandler, notFoundHandler } from './middleware';
import { logger } from './utils/logger';
import { taskScheduler } from './utils/scheduler';
import { fileManager } from './utils/fileManager';
import { aiService } from './services/aiService';
import { env, paths } from './config/env';

// Import routes
import uploadRoutes from './routes/upload';
import fileRoutes from './routes/files';
import enhanceRoutes from './routes/enhance';

const app = express();

// Apply all middleware
applyMiddleware(app);

// API Routes
app.use('/api/upload', uploadRoutes);
app.use('/api/files', fileRoutes);
app.use('/api/enhance', enhanceRoutes);

// Main API info endpoint
app.get('/api', (req, res) => {
  res.json({
    name: 'Zoom & Enhance API Server',
    version: '1.0.0',
    status: 'running',
    environment: env.NODE_ENV,
    endpoints: {
      health: '/health',
      upload: '/api/upload',
      files: '/api/files',
      enhance: '/api/enhance',
    },
    features: {
      fileUpload: true,
      imageProcessing: true,
      aiEnhancement: aiService.isAvailable(),
      scheduledTasks: true,
    },
    limits: {
      maxFileSize: env.MAX_FILE_SIZE,
      maxFileSizeMB: Math.round(env.MAX_FILE_SIZE / (1024 * 1024)),
      sessionTimeout: env.SESSION_TIMEOUT,
      rateLimit: {
        windowMs: env.RATE_LIMIT_WINDOW_MS,
        maxRequests: env.RATE_LIMIT_MAX_REQUESTS,
      },
    },
  });
});

// System status endpoint
app.get('/api/status', async (req, res) => {
  try {
    const [storageStats, aiHealth, taskStatus] = await Promise.all([
      fileManager.getStorageStats(),
      aiService.getHealthStatus(),
      Promise.resolve(taskScheduler.getTaskStatus()),
    ]);

    res.json({
      success: true,
      data: {
        server: {
          uptime: process.uptime(),
          environment: env.NODE_ENV,
          nodeVersion: process.version,
          memory: {
            used: Math.round(process.memoryUsage().heapUsed / 1024 / 1024),
            total: Math.round(process.memoryUsage().heapTotal / 1024 / 1024),
            rss: Math.round(process.memoryUsage().rss / 1024 / 1024),
          },
        },
        storage: {
          totalFiles: storageStats.totalFiles,
          totalSessions: storageStats.totalSessions,
          totalSizeMB: Math.round(storageStats.totalSize / (1024 * 1024) * 100) / 100,
        },
        ai: {
          available: aiHealth.available,
          modelsLoaded: aiHealth.modelsLoaded,
          lastCheck: aiHealth.lastCheck,
        },
        tasks: {
          total: taskStatus.length,
          enabled: taskStatus.filter(t => t.enabled).length,
          totalRuns: taskStatus.reduce((sum, t) => sum + t.runCount, 0),
          totalErrors: taskStatus.reduce((sum, t) => sum + t.errorCount, 0),
        },
      },
    });
  } catch (error) {
    logger.error('Failed to get system status', {
      context: 'SYSTEM',
      error: error as Error,
    });

    res.status(500).json({
      error: {
        code: 'STATUS_ERROR',
        message: 'Failed to retrieve system status',
      },
    });
  }
});

// Serve static files (for development)
if (env.NODE_ENV === 'development') {
  app.use('/uploads', express.static(paths.UPLOAD_DIR));
}

// Handle 404 for unknown routes
app.use(notFoundHandler);

// Global error handler (must be last)
app.use(errorHandler);

const PORT = env.PORT;

const server = app.listen(PORT, () => {
  logger.info('Server started successfully', {
    context: 'SERVER',
    data: {
      port: PORT,
      environment: env.NODE_ENV,
      corsOrigin: env.CORS_ORIGIN,
      uploadDirectory: paths.UPLOAD_DIR,
      aiServicesAvailable: aiService.isAvailable(),
    },
  });

  // Start scheduled tasks
  taskScheduler.start();
  
  logger.info('All services initialized', {
    context: 'SERVER',
    data: {
      fileManager: 'ready',
      aiService: aiService.isAvailable() ? 'ready' : 'disabled',
      taskScheduler: 'running',
    },
  });
});

// Graceful shutdown
const gracefulShutdown = (signal: string) => {
  logger.info(`${signal} received, shutting down gracefully`, {
    context: 'SERVER',
  });

  server.close(() => {
    logger.info('HTTP server closed', { context: 'SERVER' });
    
    // Stop scheduled tasks
    taskScheduler.stop();
    
    // Perform any necessary cleanup
    process.exit(0);
  });

  // Force close after 30 seconds
  setTimeout(() => {
    logger.error('Could not close connections in time, forcefully shutting down', {
      context: 'SERVER',
    });
    process.exit(1);
  }, 30000);
};

process.on('SIGTERM', () => gracefulShutdown('SIGTERM'));
process.on('SIGINT', () => gracefulShutdown('SIGINT'));

// Handle uncaught exceptions
process.on('uncaughtException', (error) => {
  logger.error('Uncaught Exception', {
    context: 'SERVER',
    error,
  });
  process.exit(1);
});

process.on('unhandledRejection', (reason, promise) => {
  logger.error('Unhandled Rejection', {
    context: 'SERVER',
    error: reason as Error,
    data: { promise },
  });
});

export default app; 