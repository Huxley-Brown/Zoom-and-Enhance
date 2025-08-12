import dotenv from 'dotenv';
import path from 'path';

// Load environment variables
dotenv.config();

export interface EnvConfig {
  NODE_ENV: string;
  PORT: number;
  CORS_ORIGIN: string;
  UPLOAD_DIR: string;
  PROCESSED_DIR: string;
  TEMP_DIR: string;
  MAX_FILE_SIZE: number;
  SESSION_TIMEOUT: number;
  RATE_LIMIT_WINDOW_MS: number;
  RATE_LIMIT_MAX_REQUESTS: number;
  LOG_LEVEL: string;
  IMAGE_QUALITY: number;
  REPLICATE_API_KEY: string | undefined;
  STABILITY_API_KEY: string | undefined;
  OPENAI_API_KEY: string | undefined;
  JWT_SECRET: string | undefined;
}

function validateEnv(): EnvConfig {
  const config: EnvConfig = {
    NODE_ENV: process.env.NODE_ENV || 'development',
    PORT: parseInt(process.env.PORT || '3001', 10),
    CORS_ORIGIN: process.env.CORS_ORIGIN || 'http://localhost:3000',
    UPLOAD_DIR: process.env.UPLOAD_DIR || path.join(process.cwd(), 'uploads'),
    PROCESSED_DIR: process.env.PROCESSED_DIR || path.join(process.cwd(), 'uploads', 'processed'),
    TEMP_DIR: process.env.TEMP_DIR || path.join(process.cwd(), 'uploads', 'temp'),
    MAX_FILE_SIZE: parseInt(process.env.MAX_FILE_SIZE || '10485760', 10), // 10MB
    SESSION_TIMEOUT: parseInt(process.env.SESSION_TIMEOUT || '3600000', 10), // 1 hour
    RATE_LIMIT_WINDOW_MS: parseInt(process.env.RATE_LIMIT_WINDOW_MS || '900000', 10), // 15 minutes
    RATE_LIMIT_MAX_REQUESTS: parseInt(process.env.RATE_LIMIT_MAX_REQUESTS || '100', 10),
    LOG_LEVEL: process.env.LOG_LEVEL || 'info',
    IMAGE_QUALITY: parseInt(process.env.IMAGE_QUALITY || '85', 10),
    REPLICATE_API_KEY: process.env.REPLICATE_API_KEY || undefined,
    STABILITY_API_KEY: process.env.STABILITY_API_KEY || undefined,
    OPENAI_API_KEY: process.env.OPENAI_API_KEY || undefined,
    JWT_SECRET: process.env.JWT_SECRET || undefined,
  };

  // Validate required fields
  if (!config.PORT || config.PORT < 1 || config.PORT > 65535) {
    throw new Error('Invalid PORT configuration');
  }

  if (!config.CORS_ORIGIN) {
    throw new Error('CORS_ORIGIN is required');
  }

  return config;
}

export const env = {
  // Server Configuration
  NODE_ENV: process.env.NODE_ENV || 'development',
  PORT: parseInt(process.env.PORT || '3001'),
  
  // CORS Configuration
  CORS_ORIGIN: process.env.CORS_ORIGIN || 'http://localhost:3000',
  
  // File Upload Configuration
  UPLOAD_MAX_SIZE: parseInt(process.env.UPLOAD_MAX_SIZE || '10485760'), // 10MB
  UPLOAD_MAX_FILES: parseInt(process.env.UPLOAD_MAX_FILES || '10'),
  UPLOAD_DIRECTORY: process.env.UPLOAD_DIRECTORY || './uploads',
  UPLOAD_DIR: process.env.UPLOAD_DIRECTORY || './uploads',
  PROCESSED_DIR: process.env.PROCESSED_DIR || './uploads/processed',
  TEMP_DIR: process.env.TEMP_DIR || './uploads/temp',
  
  // Session Configuration
  SESSION_CLEANUP_INTERVAL: parseInt(process.env.SESSION_CLEANUP_INTERVAL || '21600000'), // 6 hours
  FILE_RETENTION_HOURS: parseInt(process.env.FILE_RETENTION_HOURS || '24'),
  
  // Logging Configuration
  LOG_LEVEL: process.env.LOG_LEVEL || 'info',
  LOG_DIRECTORY: process.env.LOG_DIRECTORY || './logs',
  
  // AI Services Configuration
  REPLICATE_API_KEY: process.env.REPLICATE_API_KEY,
  
  // Database Configuration
  DB_HOST: process.env.DB_HOST || 'localhost',
  DB_PORT: process.env.DB_PORT || '5432',
  DB_NAME: process.env.DB_NAME || 'zoom_enhance',
  DB_USER: process.env.DB_USER || 'zoom_enhance_user',
  DB_PASSWORD: process.env.DB_PASSWORD || 'zoom_enhance_password',
  DB_SSL: process.env.DB_SSL === 'true',
  DB_POOL_MAX: process.env.DB_POOL_MAX || '10',
  DB_POOL_MIN: process.env.DB_POOL_MIN || '2',
  DB_POOL_ACQUIRE: process.env.DB_POOL_ACQUIRE || '30000',
  DB_POOL_IDLE: process.env.DB_POOL_IDLE || '10000',
  
  // Authentication Configuration (for future use)
  JWT_SECRET: process.env.JWT_SECRET || 'your-jwt-secret-change-in-production',
  JWT_EXPIRES_IN: process.env.JWT_EXPIRES_IN || '7d',
  
  // Security Configuration
  BCRYPT_ROUNDS: parseInt(process.env.BCRYPT_ROUNDS || '12'),
  
  // Email Configuration (for future use)
  EMAIL_FROM: process.env.EMAIL_FROM || 'noreply@zoom-enhance.com',
  SMTP_HOST: process.env.SMTP_HOST,
  SMTP_PORT: parseInt(process.env.SMTP_PORT || '587'),
  SMTP_USER: process.env.SMTP_USER,
  SMTP_PASSWORD: process.env.SMTP_PASSWORD,
  
  // External Storage Configuration (for future use)
  AWS_REGION: process.env.AWS_REGION || 'us-east-1',
  AWS_ACCESS_KEY_ID: process.env.AWS_ACCESS_KEY_ID,
  AWS_SECRET_ACCESS_KEY: process.env.AWS_SECRET_ACCESS_KEY,
  AWS_S3_BUCKET: process.env.AWS_S3_BUCKET,
  
  // Rate Limiting (for future use)
  RATE_LIMIT_WINDOW_MS: parseInt(process.env.RATE_LIMIT_WINDOW_MS || '900000'), // 15 minutes
  RATE_LIMIT_MAX_REQUESTS: parseInt(process.env.RATE_LIMIT_MAX_REQUESTS || '100'),
  
  // Feature Flags
  ENABLE_USER_REGISTRATION: process.env.ENABLE_USER_REGISTRATION !== 'false',
  ENABLE_GUEST_SESSIONS: process.env.ENABLE_GUEST_SESSIONS !== 'false',
  ENABLE_FILE_CLEANUP: process.env.ENABLE_FILE_CLEANUP !== 'false',
  ENABLE_DATABASE_LOGGING: process.env.ENABLE_DATABASE_LOGGING === 'true',
};

export const paths = {
  UPLOAD_DIR: env.UPLOAD_DIRECTORY,
  PROCESSED_DIR: env.PROCESSED_DIR,
  TEMP_DIR: env.TEMP_DIR,
  uploads: env.UPLOAD_DIRECTORY,
  temp: env.TEMP_DIR,
  sessions: path.join(env.UPLOAD_DIRECTORY, 'sessions'),
  logs: path.join(process.cwd(), 'logs'),
};

export const isDevelopment = env.NODE_ENV === 'development';
export const isProduction = env.NODE_ENV === 'production'; 