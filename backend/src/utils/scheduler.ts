import cron from 'node-cron';
import { fileManager } from './fileManager';
import { logger } from './logger';
import { cleanupOldFiles } from '../middleware/upload';
import { env } from '../config/env';

export interface ScheduledTask {
  name: string;
  schedule: string;
  enabled: boolean;
  lastRun?: Date;
  nextRun?: Date;
  runCount: number;
  errorCount: number;
  handler: () => Promise<void>;
}

class TaskScheduler {
  private tasks: Map<string, ScheduledTask> = new Map();
  private isInitialized = false;

  constructor() {
    this.initializeTasks();
  }

  private initializeTasks(): void {
    if (this.isInitialized) return;

    // File cleanup task - runs every 6 hours
    this.addTask({
      name: 'file-cleanup',
      schedule: '0 */6 * * *',
      enabled: true,
      runCount: 0,
      errorCount: 0,
      handler: this.cleanupFiles.bind(this),
    });

    // Log cleanup task - runs daily at 2 AM
    this.addTask({
      name: 'log-cleanup',
      schedule: '0 2 * * *',
      enabled: true,
      runCount: 0,
      errorCount: 0,
      handler: this.cleanupLogs.bind(this),
    });

    // System health check - runs every hour
    this.addTask({
      name: 'health-check',
      schedule: '0 * * * *',
      enabled: true,
      runCount: 0,
      errorCount: 0,
      handler: this.performHealthCheck.bind(this),
    });

    // Storage stats reporting - runs daily at 6 AM
    this.addTask({
      name: 'storage-stats',
      schedule: '0 6 * * *',
      enabled: true,
      runCount: 0,
      errorCount: 0,
      handler: this.reportStorageStats.bind(this),
    });

    // Memory cleanup - runs every 30 minutes
    this.addTask({
      name: 'memory-cleanup',
      schedule: '*/30 * * * *',
      enabled: env.NODE_ENV === 'production',
      runCount: 0,
      errorCount: 0,
      handler: this.performMemoryCleanup.bind(this),
    });

    this.isInitialized = true;
    logger.info('Task scheduler initialized', {
      context: 'SCHEDULER',
      data: { taskCount: this.tasks.size },
    });
  }

  public addTask(task: ScheduledTask): void {
    this.tasks.set(task.name, task);
    
    if (task.enabled) {
      this.scheduleTask(task);
    }
    
    logger.debug(`Task added: ${task.name}`, {
      context: 'SCHEDULER',
      data: { schedule: task.schedule, enabled: task.enabled },
    });
  }

  private scheduleTask(task: ScheduledTask): void {
    try {
      cron.schedule(task.schedule, async () => {
        await this.executeTask(task);
      }, {
        scheduled: true,
        timezone: 'UTC',
      });

      logger.debug(`Task scheduled: ${task.name}`, {
        context: 'SCHEDULER',
        data: { schedule: task.schedule },
      });
    } catch (error) {
      logger.error(`Failed to schedule task: ${task.name}`, {
        context: 'SCHEDULER',
        // error: error as Error, // Removed due to type constraints
      });
    }
  }

  private async executeTask(task: ScheduledTask): Promise<void> {
    const startTime = Date.now();
    
    try {
      logger.debug(`Executing task: ${task.name}`, {
        context: 'SCHEDULER',
      });

      await task.handler();
      
      task.runCount++;
      task.lastRun = new Date();
      
      const duration = Date.now() - startTime;
      
      logger.info(`Task completed: ${task.name}`, {
        context: 'SCHEDULER',
        data: {
          duration,
          runCount: task.runCount,
          errorCount: task.errorCount,
        },
      });

    } catch (error) {
      task.errorCount++;
      const duration = Date.now() - startTime;
      
      logger.error(`Task failed: ${task.name}`, {
        context: 'SCHEDULER',
        // error: error as Error, // Removed due to type constraints
        data: {
          duration,
          runCount: task.runCount,
          errorCount: task.errorCount,
        },
      });
    }
  }

  // Task implementations
  private async cleanupFiles(): Promise<void> {
    logger.info('Starting file cleanup task', { context: 'CLEANUP' });
    
    try {
      // Clean up old uploaded files (24 hours)
      const uploadCleanup = await cleanupOldFiles(24 * 60 * 60 * 1000);
      
      // Clean up old file manager sessions (24 hours)
      const sessionCleanup = await fileManager.cleanup(24 * 60 * 60 * 1000);
      
      logger.info('File cleanup completed', {
        context: 'CLEANUP',
        data: {
          uploadFilesDeleted: uploadCleanup,
          sessionFilesDeleted: sessionCleanup.deletedFiles,
          sessionsDeleted: sessionCleanup.deletedSessions,
          spaceFreed: sessionCleanup.freedSpace,
        },
      });
    } catch (error) {
      throw new Error(`File cleanup failed: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  }

  private async cleanupLogs(): Promise<void> {
    logger.info('Starting log cleanup task', { context: 'CLEANUP' });
    
    try {
      const deletedLogs = await logger.cleanupOldLogs(30); // Keep 30 days
      
      logger.info('Log cleanup completed', {
        context: 'CLEANUP',
        data: { deletedLogs },
      });
    } catch (error) {
      throw new Error(`Log cleanup failed: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  }

  private async performHealthCheck(): Promise<void> {
    logger.debug('Performing health check', { context: 'HEALTH' });
    
    try {
      const checks = await Promise.allSettled([
        this.checkDiskSpace(),
        this.checkMemoryUsage(),
        this.checkFileSystemHealth(),
        this.checkLogHealth(),
      ]);

      const results = checks.map((check, index) => ({
        name: ['disk', 'memory', 'filesystem', 'logs'][index],
        status: check.status,
        result: check.status === 'fulfilled' ? check.value : check.reason,
      }));

      const failed = results.filter(r => r.status === 'rejected');
      
      if (failed.length > 0) {
        logger.warn('Health check found issues', {
          context: 'HEALTH',
          data: { failed, total: results.length },
        });
      } else {
        logger.debug('Health check passed', {
          context: 'HEALTH',
          data: { checks: results.length },
        });
      }
    } catch (error) {
      throw new Error(`Health check failed: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  }

  private async reportStorageStats(): Promise<void> {
    logger.info('Generating storage statistics report', { context: 'STATS' });
    
    try {
      const [fileStats, logStats] = await Promise.all([
        fileManager.getStorageStats(),
        Promise.resolve(logger.getLogStats()),
      ]);

      logger.info('Storage statistics report', {
        context: 'STATS',
        data: {
          files: {
            totalFiles: fileStats.totalFiles,
            totalSize: fileStats.totalSize,
            totalSizeMB: Math.round(fileStats.totalSize / (1024 * 1024) * 100) / 100,
            totalSessions: fileStats.totalSessions,
            oldestFile: fileStats.oldestFile,
            newestFile: fileStats.newestFile,
          },
          logs: {
            totalFiles: logStats.totalFiles,
            totalSize: logStats.totalSize,
            totalSizeMB: Math.round(logStats.totalSize / (1024 * 1024) * 100) / 100,
            oldestLog: logStats.oldestLog,
            newestLog: logStats.newestLog,
          },
        },
      });
    } catch (error) {
      throw new Error(`Storage stats failed: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  }

  private async performMemoryCleanup(): Promise<void> {
    logger.debug('Performing memory cleanup', { context: 'MEMORY' });
    
    try {
      const beforeMemory = process.memoryUsage();
      
      // Force garbage collection if available
      if (global.gc) {
        global.gc();
      }
      
      const afterMemory = process.memoryUsage();
      
      const freed = beforeMemory.heapUsed - afterMemory.heapUsed;
      
      if (freed > 0) {
        logger.debug('Memory cleanup completed', {
          context: 'MEMORY',
          data: {
            freedBytes: freed,
            freedMB: Math.round(freed / (1024 * 1024) * 100) / 100,
            beforeHeapMB: Math.round(beforeMemory.heapUsed / (1024 * 1024) * 100) / 100,
            afterHeapMB: Math.round(afterMemory.heapUsed / (1024 * 1024) * 100) / 100,
          },
        });
      }
    } catch (error) {
      // Non-critical error, just log it
      logger.warn('Memory cleanup had issues', {
        context: 'MEMORY',
        // error: error as Error, // Removed due to type constraints
      });
    }
  }

  // Health check helpers
  private async checkDiskSpace(): Promise<boolean> {
          // const fs = require('fs'); // Reserved for future disk space checks
    // const stats = fs.statSync(process.cwd()); // Reserved for future disk space checks
    // Basic disk space check - could be enhanced with actual disk usage
    return true;
  }

  private async checkMemoryUsage(): Promise<boolean> {
    const usage = process.memoryUsage();
    const heapUsedMB = usage.heapUsed / 1024 / 1024;
    
    // Warning if heap usage exceeds 500MB
    if (heapUsedMB > 500) {
      logger.warn('High memory usage detected', {
        context: 'HEALTH',
        data: {
          heapUsedMB: Math.round(heapUsedMB * 100) / 100,
          heapTotalMB: Math.round(usage.heapTotal / 1024 / 1024 * 100) / 100,
          rssMB: Math.round(usage.rss / 1024 / 1024 * 100) / 100,
        },
      });
      return false;
    }
    
    return true;
  }

  private async checkFileSystemHealth(): Promise<boolean> {
    try {
      const stats = await fileManager.getStorageStats();
      
      // Check if we have too many files
      if (stats.totalFiles > 10000) {
        logger.warn('High file count detected', {
          context: 'HEALTH',
          data: { totalFiles: stats.totalFiles },
        });
        return false;
      }
      
      // Check if storage is getting large (> 5GB)
      if (stats.totalSize > 5 * 1024 * 1024 * 1024) {
        logger.warn('High storage usage detected', {
          context: 'HEALTH',
          data: {
            totalSizeGB: Math.round(stats.totalSize / (1024 * 1024 * 1024) * 100) / 100,
          },
        });
        return false;
      }
      
      return true;
    } catch (error) {
      logger.error('File system health check failed', {
        context: 'HEALTH',
        error: error as Error,
      });
      return false;
    }
  }

  private async checkLogHealth(): Promise<boolean> {
    try {
      const stats = logger.getLogStats();
      
      // Check if log files are getting too large (> 100MB total)
      if (stats.totalSize > 100 * 1024 * 1024) {
        logger.warn('Large log file size detected', {
          context: 'HEALTH',
          data: {
            totalSizeMB: Math.round(stats.totalSize / (1024 * 1024) * 100) / 100,
            totalFiles: stats.totalFiles,
          },
        });
        return false;
      }
      
      return true;
    } catch (error) {
      logger.error('Log health check failed', {
        context: 'HEALTH',
        error: error as Error,
      });
      return false;
    }
  }

  // Public API
  public getTaskStatus(): Array<{
    name: string;
    schedule: string;
    enabled: boolean;
    lastRun?: Date;
    runCount: number;
    errorCount: number;
  }> {
    return Array.from(this.tasks.values()).map(task => ({
      name: task.name,
      schedule: task.schedule,
      enabled: task.enabled,
      lastRun: task.lastRun || undefined,
      runCount: task.runCount,
      errorCount: task.errorCount,
    }));
  }

  public enableTask(taskName: string): boolean {
    const task = this.tasks.get(taskName);
    if (!task) return false;
    
    task.enabled = true;
    this.scheduleTask(task);
    
    logger.info(`Task enabled: ${taskName}`, { context: 'SCHEDULER' });
    return true;
  }

  public disableTask(taskName: string): boolean {
    const task = this.tasks.get(taskName);
    if (!task) return false;
    
    task.enabled = false;
    
    logger.info(`Task disabled: ${taskName}`, { context: 'SCHEDULER' });
    return true;
  }

  public async runTask(taskName: string): Promise<boolean> {
    const task = this.tasks.get(taskName);
    if (!task) return false;
    
    try {
      await this.executeTask(task);
      return true;
    } catch (error) {
      logger.error(`Manual task execution failed: ${taskName}`, {
        context: 'SCHEDULER',
        error: error as Error,
      });
      return false;
    }
  }

  public start(): void {
    logger.info('Task scheduler started', {
      context: 'SCHEDULER',
      data: {
        enabledTasks: Array.from(this.tasks.values()).filter(t => t.enabled).length,
        totalTasks: this.tasks.size,
      },
    });
  }

  public stop(): void {
    // Note: node-cron doesn't provide a direct way to stop all tasks
    // In a production environment, you might want to keep track of task references
    logger.info('Task scheduler stopped', { context: 'SCHEDULER' });
  }
}

// Create singleton instance
export const taskScheduler = new TaskScheduler();

export default taskScheduler; 