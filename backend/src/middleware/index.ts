import express, { Application, Request, Response, NextFunction } from 'express';
import cors from 'cors';
import helmet from 'helmet';
import compression from 'compression';
import rateLimit from 'express-rate-limit';
import { body, validationResult } from 'express-validator';
import { env } from '../config/env';

// Error interface
export interface ApiError extends Error {
  statusCode?: number;
  code?: string;
  details?: any;
}

// Request logging middleware
export const requestLogger = (req: Request, res: Response, next: NextFunction): void => {
  const start = Date.now();
  
  res.on('finish', () => {
    const duration = Date.now() - start;
    const { method, originalUrl, ip } = req;
    const { statusCode } = res;
    
    console.log(`${method} ${originalUrl} - ${statusCode} - ${duration}ms - ${ip}`);
  });
  
  next();
};

// CORS configuration
export const corsOptions: cors.CorsOptions = {
  origin: (origin, callback) => {
    // Allow requests with no origin (mobile apps, etc.)
    if (!origin) return callback(null, true);
    
    const allowedOrigins = [
      env.CORS_ORIGIN,
      'http://localhost:3000',
      'http://localhost:3002',
      'http://localhost:3003',
      'http://localhost:5000',
      'http://127.0.0.1:3000',
      'http://127.0.0.1:3002',
      'http://127.0.0.1:3003',
      'http://127.0.0.1:5000',
    ];
    
    if (allowedOrigins.includes(origin)) {
      callback(null, true);
    } else {
      callback(new Error('Not allowed by CORS'));
    }
  },
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
  allowedHeaders: [
    'Origin',
    'X-Requested-With',
    'Content-Type',
    'Accept',
    'Authorization',
    'Cache-Control',
    'X-Session-ID',
  ],
  exposedHeaders: ['X-Total-Count', 'X-Session-ID'],
  maxAge: 86400, // 24 hours
};

// Rate limiting configuration
export const createRateLimit = (
  windowMs: number = env.RATE_LIMIT_WINDOW_MS,
  max: number = env.RATE_LIMIT_MAX_REQUESTS,
  message: string = 'Too many requests from this IP'
) => {
  return rateLimit({
    windowMs,
    max,
    message: {
      error: {
        code: 'RATE_LIMIT_EXCEEDED',
        message,
      },
    },
    standardHeaders: true,
    legacyHeaders: false,
    handler: (_req: Request, res: Response) => {
      res.status(429).json({
        error: {
          code: 'RATE_LIMIT_EXCEEDED',
          message,
          retryAfter: Math.round(windowMs / 1000),
        },
      });
    },
  });
};

// Different rate limits for different endpoints
export const rateLimits = {
  general: createRateLimit(env.RATE_LIMIT_WINDOW_MS, env.RATE_LIMIT_MAX_REQUESTS),
  upload: createRateLimit(60000, 10, 'Too many upload attempts'), // 10 uploads per minute
  enhance: createRateLimit(300000, 20, 'Too many enhancement requests'), // 20 enhancements per 5 minutes
  auth: createRateLimit(900000, 5, 'Too many authentication attempts'), // 5 attempts per 15 minutes
};

// Validation error handler
export const handleValidationErrors = (
  req: Request,
  res: Response,
  next: NextFunction
): void => {
  const errors = validationResult(req);
  
  if (!errors.isEmpty()) {
    res.status(400).json({
      error: {
        code: 'VALIDATION_ERROR',
        message: 'Invalid request data',
        details: errors.array(),
      },
    });
    return;
  }
  
  next();
};

// Security headers configuration
export const securityHeaders = helmet({
  contentSecurityPolicy: {
    directives: {
      defaultSrc: ["'self'"],
      styleSrc: ["'self'", "'unsafe-inline'", "https://fonts.googleapis.com"],
      fontSrc: ["'self'", "https://fonts.gstatic.com"],
      imgSrc: ["'self'", "data:", "blob:", "https:"],
      scriptSrc: ["'self'"],
      connectSrc: ["'self'", "https://api.replicate.com", "https://api.stability.ai"],
      frameSrc: ["'none'"],
      objectSrc: ["'none'"],
    },
  },
  crossOriginEmbedderPolicy: false, // Allow cross-origin resources for AI models
});

// Request size limiting
export const requestSizeLimit = express.json({
  limit: '10mb', // For base64 encoded images
  verify: (_req: Request, _res: Response, buf: Buffer) => {
    const maxSize = 10 * 1024 * 1024; // 10MB
    if (buf.length > maxSize) {
      const error = new Error('Request too large') as ApiError;
      error.statusCode = 413;
      error.code = 'REQUEST_TOO_LARGE';
      throw error;
    }
  },
});

// Error handling middleware
export const errorHandler = (
  err: ApiError,
  req: Request,
  res: Response,
  _next: NextFunction
): void => {
  console.error('Error occurred:', {
    message: err.message,
    stack: err.stack,
    url: req.originalUrl,
    method: req.method,
    ip: req.ip,
    userAgent: req.get('User-Agent'),
  });

  // Default error response
  let statusCode = err.statusCode || 500;
  let errorCode = err.code || 'INTERNAL_SERVER_ERROR';
  let message = err.message || 'An unexpected error occurred';

  // Handle specific error types
  if (err.name === 'ValidationError') {
    statusCode = 400;
    errorCode = 'VALIDATION_ERROR';
  } else if (err.name === 'CastError') {
    statusCode = 400;
    errorCode = 'INVALID_ID';
    message = 'Invalid ID format';
  } else if (err.name === 'MulterError') {
    statusCode = 400;
    errorCode = 'FILE_UPLOAD_ERROR';
    message = `File upload error: ${err.message}`;
  }

  // Don't leak internal errors in production
  if (env.NODE_ENV === 'production' && statusCode >= 500) {
    message = 'Internal server error';
  }

  res.status(statusCode).json({
    error: {
      code: errorCode,
      message,
      ...(env.NODE_ENV === 'development' && { details: err.details }),
    },
  });
};

// Not found handler
export const notFoundHandler = (
  req: Request,
  res: Response
): void => {
  res.status(404).json({
    error: {
      code: 'NOT_FOUND',
      message: `Route ${req.method} ${req.originalUrl} not found`,
    },
  });
};

// Health check endpoint
export const healthCheck = (_req: Request, res: Response): void => {
  res.json({
    status: 'healthy',
    timestamp: new Date().toISOString(),
    uptime: process.uptime(),
    environment: env.NODE_ENV,
    version: process.env.npm_package_version || '1.0.0',
  });
};

// Simple session middleware
const sessionMiddleware = (req: any, res: any, next: any): void => {
  // Generate or use existing session ID
  let sessionId = req.headers['x-session-id'] as string;
  
  if (!sessionId) {
    sessionId = `session_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  }
  
  // Attach session to request
  req.session = { id: sessionId };
  
  // Send session ID in response headers
  res.setHeader('X-Session-ID', sessionId);
  
  next();
};

// Apply all middleware to Express app
export const applyMiddleware = (app: Application): void => {
  // Trust proxy for rate limiting behind reverse proxy
  app.set('trust proxy', 1);
  
  // Security
  app.use(securityHeaders);
  
  // Request logging
  if (env.NODE_ENV !== 'test') {
    app.use(requestLogger);
  }
  
  // CORS
  app.use(cors(corsOptions));
  
  // Compression
  app.use(compression());
  
  // Rate limiting
  app.use('/api/', rateLimits.general);
  
  // Body parsing
  app.use(requestSizeLimit);
  app.use(express.urlencoded({ extended: true, limit: '10mb' }));
  
  // Session tracking
  app.use(sessionMiddleware);
  
  // Health check (before other routes)
  app.get('/health', healthCheck);
  app.get('/api/health', healthCheck);
};

// Validation schemas
export const validators = {
  uploadFile: [
    body('sessionId').optional().isString().trim(),
  ],
  
  cropImage: [
    body('imageId').isString().trim().notEmpty(),
    body('selection.x').isNumeric(),
    body('selection.y').isNumeric(),
    body('selection.width').isNumeric().custom(value => value > 0),
    body('selection.height').isNumeric().custom(value => value > 0),
    body('format').optional().isIn(['png', 'jpg', 'jpeg', 'webp']),
  ],
  
  enhanceImage: [
    body('imageId').isString().trim().notEmpty(),
    body('enhancementType').isIn(['super-resolution', 'face-enhancement', 'hybrid']),
    body('model').optional().isString().trim(),
    body('options.scale').optional().isNumeric().custom(value => value >= 1 && value <= 8),
    body('options.quality').optional().isIn(['low', 'medium', 'high']),
    body('options.fidelity').optional().isNumeric().custom(value => value >= 0 && value <= 1),
  ],
};

export default {
  applyMiddleware,
  errorHandler,
  notFoundHandler,
  validators,
  rateLimits,
}; 