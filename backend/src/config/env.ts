import dotenv from 'dotenv';
import path from 'path';

// Load environment variables
dotenv.config();

// Environment validation schema
interface EnvConfig {
  // Server Configuration
  PORT: number;
  NODE_ENV: 'development' | 'production' | 'test';
  CORS_ORIGIN: string;

  // Storage Configuration
  UPLOAD_DIR: string;
  MAX_FILE_SIZE: number;
  SESSION_TIMEOUT: number;

  // AI Service Configuration
  REPLICATE_API_KEY: string;
  STABILITY_API_KEY: string | undefined;
  OPENAI_API_KEY: string | undefined;
  DEFAULT_AI_PROVIDER: string;

  // Performance Settings
  MAX_CONCURRENT_JOBS: number;
  IMAGE_QUALITY: number;
  CLEANUP_INTERVAL: number;

  // Security Settings
  JWT_SECRET: string | undefined;
  RATE_LIMIT_WINDOW_MS: number;
  RATE_LIMIT_MAX_REQUESTS: number;

  // Logging
  LOG_LEVEL: string;
  LOG_FORMAT: string;

  // Health Check
  HEALTH_CHECK_INTERVAL: number;
}

function validateEnv(): EnvConfig {
  const requiredVars = [
    'REPLICATE_API_KEY',
  ];

  // Check for required environment variables
  for (const varName of requiredVars) {
    if (!process.env[varName]) {
      throw new Error(`Missing required environment variable: ${varName}`);
    }
  }

  // Parse and validate configuration
  const config: EnvConfig = {
    // Server Configuration
    PORT: parseInt(process.env.PORT || '3001', 10),
    NODE_ENV: (process.env.NODE_ENV as EnvConfig['NODE_ENV']) || 'development',
    CORS_ORIGIN: process.env.CORS_ORIGIN || 'http://localhost:3000',

    // Storage Configuration
    UPLOAD_DIR: process.env.UPLOAD_DIR || './uploads',
    MAX_FILE_SIZE: parseInt(process.env.MAX_FILE_SIZE || '10485760', 10),
    SESSION_TIMEOUT: parseInt(process.env.SESSION_TIMEOUT || '86400000', 10),

    // AI Service Configuration
    REPLICATE_API_KEY: process.env.REPLICATE_API_KEY!,
    STABILITY_API_KEY: process.env.STABILITY_API_KEY || undefined,
    OPENAI_API_KEY: process.env.OPENAI_API_KEY || undefined,
    DEFAULT_AI_PROVIDER: process.env.DEFAULT_AI_PROVIDER || 'replicate',

    // Performance Settings
    MAX_CONCURRENT_JOBS: parseInt(process.env.MAX_CONCURRENT_JOBS || '3', 10),
    IMAGE_QUALITY: parseInt(process.env.IMAGE_QUALITY || '85', 10),
    CLEANUP_INTERVAL: parseInt(process.env.CLEANUP_INTERVAL || '3600000', 10),

    // Security Settings
    JWT_SECRET: process.env.JWT_SECRET || undefined,
    RATE_LIMIT_WINDOW_MS: parseInt(process.env.RATE_LIMIT_WINDOW_MS || '60000', 10),
    RATE_LIMIT_MAX_REQUESTS: parseInt(process.env.RATE_LIMIT_MAX_REQUESTS || '100', 10),

    // Logging
    LOG_LEVEL: process.env.LOG_LEVEL || 'info',
    LOG_FORMAT: process.env.LOG_FORMAT || 'combined',

    // Health Check
    HEALTH_CHECK_INTERVAL: parseInt(process.env.HEALTH_CHECK_INTERVAL || '30000', 10),
  };

  // Validate ranges and formats
  if (config.PORT < 1 || config.PORT > 65535) {
    throw new Error('PORT must be between 1 and 65535');
  }

  if (config.MAX_FILE_SIZE < 1024 || config.MAX_FILE_SIZE > 100 * 1024 * 1024) {
    throw new Error('MAX_FILE_SIZE must be between 1KB and 100MB');
  }

  if (config.IMAGE_QUALITY < 1 || config.IMAGE_QUALITY > 100) {
    throw new Error('IMAGE_QUALITY must be between 1 and 100');
  }

  if (!['replicate', 'stability', 'openai'].includes(config.DEFAULT_AI_PROVIDER)) {
    throw new Error('DEFAULT_AI_PROVIDER must be one of: replicate, stability, openai');
  }

  return config;
}

// Export validated configuration
export const env = validateEnv();

// Helper functions
export const isDevelopment = env.NODE_ENV === 'development';
export const isProduction = env.NODE_ENV === 'production';
export const isTest = env.NODE_ENV === 'test';

// Paths
export const paths = {
  uploads: path.resolve(env.UPLOAD_DIR),
  temp: path.resolve(env.UPLOAD_DIR, 'temp'),
  sessions: path.resolve(env.UPLOAD_DIR, 'sessions'),
  logs: path.resolve('./logs'),
};

export default env; 