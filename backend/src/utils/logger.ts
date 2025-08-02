import fs from 'fs';
import path from 'path';
import { env } from '../config/env';

export enum LogLevel {
  ERROR = 0,
  WARN = 1,
  INFO = 2,
  DEBUG = 3,
}

export interface LogEntry {
  timestamp: string;
  level: LogLevel;
  message: string;
  context?: string;
  data?: any;
  requestId?: string;
  userId?: string;
  error?: {
    name: string;
    message: string;
    stack?: string;
  };
}

class Logger {
  private logLevel: LogLevel;
  private logDirectory: string;
  private enableConsole: boolean;
  private enableFile: boolean;

  constructor() {
    // Get log level from environment
    this.logLevel = this.parseLogLevel(env.LOG_LEVEL || 'info');
    this.logDirectory = path.join(process.cwd(), 'logs');
    this.enableConsole = env.NODE_ENV !== 'production';
    this.enableFile = true;

    // Ensure log directory exists
    this.ensureLogDirectory();
  }

  private parseLogLevel(level: string): LogLevel {
    switch (level.toLowerCase()) {
      case 'error':
        return LogLevel.ERROR;
      case 'warn':
        return LogLevel.WARN;
      case 'info':
        return LogLevel.INFO;
      case 'debug':
        return LogLevel.DEBUG;
      default:
        return LogLevel.INFO;
    }
  }

  private ensureLogDirectory(): void {
    try {
      if (!fs.existsSync(this.logDirectory)) {
        fs.mkdirSync(this.logDirectory, { recursive: true });
      }
    } catch (error) {
      console.error('Failed to create log directory:', error);
    }
  }

  private shouldLog(level: LogLevel): boolean {
    return level <= this.logLevel;
  }

  private formatLogEntry(entry: LogEntry): string {
    const timestamp = entry.timestamp;
    const level = LogLevel[entry.level].padEnd(5);
    const context = entry.context ? `[${entry.context}]` : '';
    const requestId = entry.requestId ? `[${entry.requestId}]` : '';
    
    let message = `${timestamp} ${level} ${context}${requestId} ${entry.message}`;
    
    if (entry.data) {
      message += ` | Data: ${JSON.stringify(entry.data)}`;
    }
    
    if (entry.error) {
      message += ` | Error: ${entry.error.name}: ${entry.error.message}`;
      if (entry.error.stack && this.logLevel >= LogLevel.DEBUG) {
        message += `\nStack: ${entry.error.stack}`;
      }
    }
    
    return message;
  }

  private getColoredMessage(entry: LogEntry): string {
    const colors = {
      [LogLevel.ERROR]: '\x1b[31m', // Red
      [LogLevel.WARN]: '\x1b[33m',  // Yellow
      [LogLevel.INFO]: '\x1b[36m',  // Cyan
      [LogLevel.DEBUG]: '\x1b[35m', // Magenta
    };
    
    const reset = '\x1b[0m';
    const color = colors[entry.level] || '';
    
    return `${color}${this.formatLogEntry(entry)}${reset}`;
  }

  private writeToFile(entry: LogEntry): void {
    if (!this.enableFile) return;

    try {
      const date = new Date().toISOString().split('T')[0];
      const filename = `app-${date}.log`;
      const filepath = path.join(this.logDirectory, filename);
      const logLine = this.formatLogEntry(entry) + '\n';

      fs.appendFileSync(filepath, logLine);
    } catch (error) {
      console.error('Failed to write to log file:', error);
    }
  }

  private writeToConsole(entry: LogEntry): void {
    if (!this.enableConsole) return;

    const message = this.getColoredMessage(entry);
    
    switch (entry.level) {
      case LogLevel.ERROR:
        console.error(message);
        break;
      case LogLevel.WARN:
        console.warn(message);
        break;
      case LogLevel.INFO:
        console.info(message);
        break;
      case LogLevel.DEBUG:
        console.debug(message);
        break;
    }
  }

  private log(level: LogLevel, message: string, options: {
    context?: string;
    data?: any;
    requestId?: string;
    userId?: string;
    error?: Error;
  } = {}): void {
    if (!this.shouldLog(level)) return;

    const entry: LogEntry = {
      timestamp: new Date().toISOString(),
      level,
      message,
      context: options.context,
      data: options.data,
      requestId: options.requestId,
      userId: options.userId,
    };

    if (options.error) {
      entry.error = {
        name: options.error.name,
        message: options.error.message,
        stack: options.error.stack,
      };
    }

    this.writeToConsole(entry);
    this.writeToFile(entry);
  }

  // Public logging methods
  public error(message: string, options: {
    context?: string;
    data?: any;
    requestId?: string;
    userId?: string;
    error?: Error;
  } = {}): void {
    this.log(LogLevel.ERROR, message, options);
  }

  public warn(message: string, options: {
    context?: string;
    data?: any;
    requestId?: string;
    userId?: string;
  } = {}): void {
    this.log(LogLevel.WARN, message, options);
  }

  public info(message: string, options: {
    context?: string;
    data?: any;
    requestId?: string;
    userId?: string;
  } = {}): void {
    this.log(LogLevel.INFO, message, options);
  }

  public debug(message: string, options: {
    context?: string;
    data?: any;
    requestId?: string;
    userId?: string;
  } = {}): void {
    this.log(LogLevel.DEBUG, message, options);
  }

  // Specialized logging methods
  public request(method: string, url: string, statusCode: number, duration: number, options: {
    requestId?: string;
    userId?: string;
    userAgent?: string;
    ip?: string;
  } = {}): void {
    this.info(`${method} ${url} - ${statusCode} - ${duration}ms`, {
      context: 'HTTP',
      requestId: options.requestId,
      userId: options.userId,
      data: {
        method,
        url,
        statusCode,
        duration,
        userAgent: options.userAgent,
        ip: options.ip,
      },
    });
  }

  public upload(filename: string, size: number, sessionId: string, options: {
    success: boolean;
    error?: Error;
    processingTime?: number;
  }): void {
    const message = options.success 
      ? `File uploaded successfully: ${filename} (${this.formatBytes(size)})`
      : `File upload failed: ${filename}`;

    this.log(options.success ? LogLevel.INFO : LogLevel.ERROR, message, {
      context: 'UPLOAD',
      requestId: sessionId,
      data: {
        filename,
        size,
        sizeFormatted: this.formatBytes(size),
        processingTime: options.processingTime,
      },
      error: options.error,
    });
  }

  public aiProcess(model: string, imageUrl: string, success: boolean, options: {
    predictionId?: string;
    processingTime?: number;
    error?: Error;
    requestId?: string;
  }): void {
    const message = success 
      ? `AI processing completed: ${model} for ${imageUrl}`
      : `AI processing failed: ${model} for ${imageUrl}`;

    this.log(success ? LogLevel.INFO : LogLevel.ERROR, message, {
      context: 'AI_PROCESS',
      requestId: options.requestId,
      data: {
        model,
        imageUrl,
        predictionId: options.predictionId,
        processingTime: options.processingTime,
      },
      error: options.error,
    });
  }

  public security(event: string, details: any, options: {
    requestId?: string;
    userId?: string;
    ip?: string;
    userAgent?: string;
  } = {}): void {
    this.warn(`Security event: ${event}`, {
      context: 'SECURITY',
      requestId: options.requestId,
      userId: options.userId,
      data: {
        event,
        details,
        ip: options.ip,
        userAgent: options.userAgent,
      },
    });
  }

  public performance(operation: string, duration: number, options: {
    requestId?: string;
    success?: boolean;
    data?: any;
  } = {}): void {
    const level = duration > 5000 ? LogLevel.WARN : LogLevel.DEBUG;
    const message = `Performance: ${operation} took ${duration}ms`;

    this.log(level, message, {
      context: 'PERFORMANCE',
      requestId: options.requestId,
      data: {
        operation,
        duration,
        success: options.success,
        ...options.data,
      },
    });
  }

  // Utility methods
  public createRequestLogger(requestId: string, userId?: string) {
    return {
      error: (message: string, options: any = {}) => 
        this.error(message, { ...options, requestId, userId }),
      warn: (message: string, options: any = {}) => 
        this.warn(message, { ...options, requestId, userId }),
      info: (message: string, options: any = {}) => 
        this.info(message, { ...options, requestId, userId }),
      debug: (message: string, options: any = {}) => 
        this.debug(message, { ...options, requestId, userId }),
    };
  }

  private formatBytes(bytes: number): string {
    if (bytes === 0) return '0 Bytes';
    
    const k = 1024;
    const sizes = ['Bytes', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
  }

  // Configuration methods
  public setLogLevel(level: LogLevel): void {
    this.logLevel = level;
  }

  public enableConsoleLogging(enable: boolean): void {
    this.enableConsole = enable;
  }

  public enableFileLogging(enable: boolean): void {
    this.enableFile = enable;
  }

  // Log file management
  public cleanupOldLogs(daysToKeep: number = 30): Promise<number> {
    return new Promise((resolve) => {
      try {
        const files = fs.readdirSync(this.logDirectory);
        const cutoffDate = new Date();
        cutoffDate.setDate(cutoffDate.getDate() - daysToKeep);
        
        let deletedCount = 0;

        for (const file of files) {
          if (!file.endsWith('.log')) continue;

          const filePath = path.join(this.logDirectory, file);
          const stats = fs.statSync(filePath);

          if (stats.birthtime < cutoffDate) {
            try {
              fs.unlinkSync(filePath);
              deletedCount++;
            } catch (error) {
              this.error('Failed to delete old log file', {
                context: 'LOG_CLEANUP',
                data: { file },
                error: error as Error,
              });
            }
          }
        }

        this.info(`Log cleanup completed: ${deletedCount} files deleted`, {
          context: 'LOG_CLEANUP',
          data: { deletedCount, daysToKeep },
        });

        resolve(deletedCount);
      } catch (error) {
        this.error('Log cleanup failed', {
          context: 'LOG_CLEANUP',
          error: error as Error,
        });
        resolve(0);
      }
    });
  }

  public getLogStats(): {
    totalFiles: number;
    totalSize: number;
    oldestLog: Date | null;
    newestLog: Date | null;
  } {
    try {
      const files = fs.readdirSync(this.logDirectory);
      const logFiles = files.filter(file => file.endsWith('.log'));
      
      let totalSize = 0;
      let oldestLog: Date | null = null;
      let newestLog: Date | null = null;

      for (const file of logFiles) {
        const filePath = path.join(this.logDirectory, file);
        const stats = fs.statSync(filePath);
        
        totalSize += stats.size;

        if (!oldestLog || stats.birthtime < oldestLog) {
          oldestLog = stats.birthtime;
        }

        if (!newestLog || stats.birthtime > newestLog) {
          newestLog = stats.birthtime;
        }
      }

      return {
        totalFiles: logFiles.length,
        totalSize,
        oldestLog,
        newestLog,
      };
    } catch (error) {
      this.error('Failed to get log stats', {
        context: 'LOG_STATS',
        error: error as Error,
      });
      
      return {
        totalFiles: 0,
        totalSize: 0,
        oldestLog: null,
        newestLog: null,
      };
    }
  }
}

// Create singleton instance
export const logger = new Logger();

export default logger; 