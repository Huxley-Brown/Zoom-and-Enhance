import { Sequelize } from 'sequelize';
import { env } from './env';
import { logger } from '../utils/logger';

export interface DatabaseConfig {
  host: string;
  port: number;
  database: string;
  username: string;
  password: string;
  dialect: 'postgres';
  logging: boolean | ((sql: string) => void);
  pool: {
    max: number;
    min: number;
    acquire: number;
    idle: number;
  };
  retry: {
    max: number;
  };
}

// Database configuration based on environment
const databaseConfig: DatabaseConfig = {
  host: env.DB_HOST || 'localhost',
  port: parseInt(env.DB_PORT || '5432'),
  database: env.DB_NAME || 'zoom_enhance',
  username: env.DB_USER || 'zoom_enhance_user',
  password: env.DB_PASSWORD || 'zoom_enhance_password',
  dialect: 'postgres',
  logging: env.NODE_ENV === 'development' 
    ? (sql: string) => logger.debug('SQL Query', { context: 'DATABASE', data: { sql } })
    : false,
  pool: {
    max: parseInt(env.DB_POOL_MAX || '10'),
    min: parseInt(env.DB_POOL_MIN || '2'),
    acquire: parseInt(env.DB_POOL_ACQUIRE || '30000'),
    idle: parseInt(env.DB_POOL_IDLE || '10000'),
  },
  retry: {
    max: 3,
  },
};

// Create Sequelize instance
export const sequelize = new Sequelize(
  databaseConfig.database,
  databaseConfig.username,
  databaseConfig.password,
  {
    host: databaseConfig.host,
    port: databaseConfig.port,
    dialect: databaseConfig.dialect,
    logging: databaseConfig.logging,
    pool: databaseConfig.pool,
    retry: databaseConfig.retry,
    define: {
      timestamps: true,
      underscored: true,
      paranoid: true, // Soft deletes
    },
  }
);

// Database connection manager
export class DatabaseManager {
  private static instance: DatabaseManager;
  private isConnected = false;

  static getInstance(): DatabaseManager {
    if (!DatabaseManager.instance) {
      DatabaseManager.instance = new DatabaseManager();
    }
    return DatabaseManager.instance;
  }

  async connect(): Promise<void> {
    try {
      logger.info('Connecting to database...', { 
        context: 'DATABASE',
        data: { 
          host: databaseConfig.host,
          port: databaseConfig.port,
          database: databaseConfig.database,
          username: databaseConfig.username
        }
      });

      await sequelize.authenticate();
      this.isConnected = true;

      logger.info('Database connection established successfully', {
        context: 'DATABASE',
        data: { 
          host: databaseConfig.host,
          database: databaseConfig.database
        }
      });

    } catch (error) {
      this.isConnected = false;
      logger.error('Unable to connect to database', {
        context: 'DATABASE',
        error: error as Error,
        data: {
          host: databaseConfig.host,
          port: databaseConfig.port,
          database: databaseConfig.database
        }
      });
      throw error;
    }
  }

  async disconnect(): Promise<void> {
    try {
      await sequelize.close();
      this.isConnected = false;
      logger.info('Database connection closed', { context: 'DATABASE' });
    } catch (error) {
      logger.error('Error closing database connection', {
        context: 'DATABASE',
        error: error as Error
      });
      throw error;
    }
  }

  async syncDatabase(force = false): Promise<void> {
    try {
      logger.info('Synchronizing database models...', { 
        context: 'DATABASE',
        data: { force }
      });

      await sequelize.sync({ force });

      logger.info('Database synchronization completed', { 
        context: 'DATABASE',
        data: { force }
      });

    } catch (error) {
      logger.error('Database synchronization failed', {
        context: 'DATABASE',
        error: error as Error,
        data: { force }
      });
      throw error;
    }
  }

  async checkHealth(): Promise<{
    connected: boolean;
    responseTime: number;
    database: string;
    host: string;
  }> {
    const startTime = Date.now();
    
    try {
      await sequelize.authenticate();
      const responseTime = Date.now() - startTime;
      
      return {
        connected: true,
        responseTime,
        database: databaseConfig.database,
        host: databaseConfig.host,
      };
    } catch (error) {
      const responseTime = Date.now() - startTime;
      
      logger.warn('Database health check failed', {
        context: 'DATABASE',
        error: error as Error,
        data: { responseTime }
      });

      return {
        connected: false,
        responseTime,
        database: databaseConfig.database,
        host: databaseConfig.host,
      };
    }
  }

  isHealthy(): boolean {
    return this.isConnected;
  }

  getSequelize(): Sequelize {
    return sequelize;
  }
}

// Export singleton instance
export const databaseManager = DatabaseManager.getInstance();

// Helper function to safely execute database operations
export async function withDatabaseTransaction<T>(
  operation: (transaction: any) => Promise<T>
): Promise<T> {
  const transaction = await sequelize.transaction();
  
  try {
    const result = await operation(transaction);
    await transaction.commit();
    return result;
  } catch (error) {
    await transaction.rollback();
    logger.error('Database transaction failed', {
      context: 'DATABASE',
      error: error as Error
    });
    throw error;
  }
}

export default sequelize; 