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

export const env = validateEnv();

export const paths = {
  UPLOAD_DIR: env.UPLOAD_DIR,
  PROCESSED_DIR: env.PROCESSED_DIR,
  TEMP_DIR: env.TEMP_DIR,
  uploads: env.UPLOAD_DIR,
  temp: env.TEMP_DIR,
  sessions: path.join(env.UPLOAD_DIR, 'sessions'),
  logs: path.join(process.cwd(), 'logs'),
};

export const isDevelopment = env.NODE_ENV === 'development';
export const isProduction = env.NODE_ENV === 'production'; 