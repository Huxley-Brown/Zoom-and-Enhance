import fs from 'fs/promises';
import fsSync from 'fs';
import path from 'path';
import { v4 as uuidv4 } from 'uuid';
import { paths } from '../config/env';

export interface FileMetadata {
  id: string;
  filename: string;
  originalName: string;
  mimetype: string;
  size: number;
  path: string;
  sessionId: string;
  uploadedAt: Date;
  lastAccessed: Date;
  isProcessed?: boolean;
  processingResults?: ProcessingResult[];
}

export interface ProcessingResult {
  id: string;
  type: 'crop' | 'enhance';
  status: 'pending' | 'processing' | 'completed' | 'failed';
  model?: string;
  parameters?: any;
  resultPath?: string;
  processingTime?: number;
  createdAt: Date;
  completedAt?: Date;
  error?: string;
}

export interface SessionInfo {
  id: string;
  createdAt: Date;
  lastActivity: Date;
  files: FileMetadata[];
  totalFiles: number;
  totalSize: number;
}

class FileManager {
  private metadataCache = new Map<string, FileMetadata>();
  // private sessionCache = new Map<string, SessionInfo>(); // Reserved for future use

  constructor() {
    this.initializeDirectories();
  }

  // Initialize required directories
  private async initializeDirectories(): Promise<void> {
    const directories = [
      paths.UPLOAD_DIR,
      paths.PROCESSED_DIR || path.join(paths.UPLOAD_DIR, 'processed'),
      paths.TEMP_DIR || path.join(paths.UPLOAD_DIR, 'temp'),
    ];

    for (const dir of directories) {
      try {
        await fs.access(dir);
      } catch {
        await fs.mkdir(dir, { recursive: true });
        console.log(`Created directory: ${dir}`);
      }
    }
  }

  // Save file metadata
  public async saveFileMetadata(metadata: FileMetadata): Promise<void> {
    const metadataPath = this.getMetadataPath(metadata.id);
    await fs.writeFile(metadataPath, JSON.stringify(metadata, null, 2));
    this.metadataCache.set(metadata.id, metadata);
  }

  // Load file metadata
  public async loadFileMetadata(fileId: string): Promise<FileMetadata | null> {
    // Check cache first
    if (this.metadataCache.has(fileId)) {
      return this.metadataCache.get(fileId)!;
    }

    try {
      const metadataPath = this.getMetadataPath(fileId);
      const data = await fs.readFile(metadataPath, 'utf-8');
      const metadata: FileMetadata = JSON.parse(data);
      
      // Convert date strings back to Date objects
      metadata.uploadedAt = new Date(metadata.uploadedAt);
      metadata.lastAccessed = new Date(metadata.lastAccessed);
      if (metadata.processingResults) {
        metadata.processingResults.forEach(result => {
          result.createdAt = new Date(result.createdAt);
          if (result.completedAt) {
            result.completedAt = new Date(result.completedAt);
          }
        });
      }

      this.metadataCache.set(fileId, metadata);
      return metadata;
    } catch (error) {
      console.error(`Error loading metadata for file ${fileId}:`, error);
      return null;
    }
  }

  // Create file entry from uploaded file
  public async createFileEntry(
    file: Express.Multer.File,
    sessionId: string
  ): Promise<FileMetadata> {
    const fileId = uuidv4();
    const now = new Date();

    const metadata: FileMetadata = {
      id: fileId,
      filename: file.filename,
      originalName: file.originalname,
      mimetype: file.mimetype,
      size: file.size,
      path: file.path,
      sessionId,
      uploadedAt: now,
      lastAccessed: now,
      isProcessed: false,
      processingResults: [],
    };

    await this.saveFileMetadata(metadata);
    await this.updateSessionInfo(sessionId, metadata);

    return metadata;
  }

  // Update file access time
  public async updateFileAccess(fileId: string): Promise<void> {
    const metadata = await this.loadFileMetadata(fileId);
    if (metadata) {
      metadata.lastAccessed = new Date();
      await this.saveFileMetadata(metadata);
    }
  }

  // Add processing result to file
  public async addProcessingResult(
    fileId: string,
    result: Omit<ProcessingResult, 'id' | 'createdAt'>
  ): Promise<string> {
    const metadata = await this.loadFileMetadata(fileId);
    if (!metadata) {
      throw new Error(`File not found: ${fileId}`);
    }

    const processingResult: ProcessingResult = {
      ...result,
      id: uuidv4(),
      createdAt: new Date(),
    };

    if (!metadata.processingResults) {
      metadata.processingResults = [];
    }

    metadata.processingResults.push(processingResult);
    await this.saveFileMetadata(metadata);

    return processingResult.id;
  }

  // Update processing result
  public async updateProcessingResult(
    fileId: string,
    resultId: string,
    updates: Partial<ProcessingResult>
  ): Promise<void> {
    const metadata = await this.loadFileMetadata(fileId);
    if (!metadata || !metadata.processingResults) {
      throw new Error(`File or processing result not found: ${fileId}/${resultId}`);
    }

    const resultIndex = metadata.processingResults.findIndex(r => r.id === resultId);
    if (resultIndex === -1) {
      throw new Error(`Processing result not found: ${resultId}`);
    }

    Object.assign(metadata.processingResults[resultIndex], updates);

    if (updates.status === 'completed') {
      metadata.processingResults[resultIndex].completedAt = new Date();
    }

    await this.saveFileMetadata(metadata);
  }

  // Get session information
  public async getSessionInfo(sessionId: string): Promise<SessionInfo | null> {
    try {
      const sessionDir = path.join(paths.UPLOAD_DIR, sessionId);
      await fs.access(sessionDir);

      const files = await this.getSessionFiles(sessionId);
      const totalSize = files.reduce((sum, file) => sum + file.size, 0);

      // Get session creation time from directory stats
      const stats = await fs.stat(sessionDir);

      const sessionInfo: SessionInfo = {
        id: sessionId,
        createdAt: stats.birthtime,
        lastActivity: new Date(Math.max(...files.map(f => f.lastAccessed.getTime()))),
        files,
        totalFiles: files.length,
        totalSize,
      };

      return sessionInfo;
    } catch (error) {
      return null;
    }
  }

  // Get all files for a session
  public async getSessionFiles(sessionId: string): Promise<FileMetadata[]> {
    try {
      const sessionDir = path.join(paths.UPLOAD_DIR, sessionId);
      const files = await fs.readdir(sessionDir);
      
      const metadataFiles = files.filter(file => file.endsWith('.metadata.json'));
      const filePromises = metadataFiles.map(async metaFile => {
        const fileId = metaFile.replace('.metadata.json', '');
        return this.loadFileMetadata(fileId);
      });

      const results = await Promise.all(filePromises);
      return results.filter((metadata): metadata is FileMetadata => metadata !== null);
    } catch (error) {
      return [];
    }
  }

  // Delete file and its metadata
  public async deleteFile(fileId: string): Promise<void> {
    const metadata = await this.loadFileMetadata(fileId);
    if (!metadata) {
      throw new Error(`File not found: ${fileId}`);
    }

    // Delete the actual file
    try {
      await fs.unlink(metadata.path);
    } catch (error) {
      console.error(`Error deleting file ${metadata.path}:`, error);
    }

    // Delete processing results
    if (metadata.processingResults) {
      for (const result of metadata.processingResults) {
        if (result.resultPath) {
          try {
            await fs.unlink(result.resultPath);
          } catch (error) {
            console.error(`Error deleting result file ${result.resultPath}:`, error);
          }
        }
      }
    }

    // Delete metadata file
    try {
      const metadataPath = this.getMetadataPath(fileId);
      await fs.unlink(metadataPath);
    } catch (error) {
      console.error(`Error deleting metadata file:`, error);
    }

    // Remove from cache
    this.metadataCache.delete(fileId);
  }

  // Clean up old files and sessions
  public async cleanup(maxAge: number = 24 * 60 * 60 * 1000): Promise<{
    deletedFiles: number;
    deletedSessions: number;
    freedSpace: number;
  }> {
    const now = Date.now();
    let deletedFiles = 0;
    let deletedSessions = 0;
    let freedSpace = 0;

    try {
      const sessionDirs = await fs.readdir(paths.UPLOAD_DIR);
      
      for (const sessionDir of sessionDirs) {
        const sessionPath = path.join(paths.UPLOAD_DIR, sessionDir);
        const stats = await fs.stat(sessionPath);

        if (!stats.isDirectory()) continue;

        // Check if session is old
        const sessionAge = now - stats.birthtime.getTime();
        if (sessionAge > maxAge) {
          const sessionFiles = await this.getSessionFiles(sessionDir);
          
          for (const file of sessionFiles) {
            freedSpace += file.size;
            await this.deleteFile(file.id);
            deletedFiles++;
          }

          // Remove empty session directory
          try {
            await fs.rmdir(sessionPath);
            deletedSessions++;
          } catch (error) {
            console.error(`Error removing session directory ${sessionPath}:`, error);
          }
        }
      }
    } catch (error) {
      console.error('Error during cleanup:', error);
    }

    return { deletedFiles, deletedSessions, freedSpace };
  }

  // Get storage statistics
  public async getStorageStats(): Promise<{
    totalFiles: number;
    totalSize: number;
    totalSessions: number;
    oldestFile: Date | null;
    newestFile: Date | null;
  }> {
    let totalFiles = 0;
    let totalSize = 0;
    let totalSessions = 0;
    let oldestFile: Date | null = null;
    let newestFile: Date | null = null;

    try {
      const sessionDirs = await fs.readdir(paths.UPLOAD_DIR);
      
      for (const sessionDir of sessionDirs) {
        const sessionPath = path.join(paths.UPLOAD_DIR, sessionDir);
        const stats = await fs.stat(sessionPath);

        if (!stats.isDirectory()) continue;

        totalSessions++;
        const sessionFiles = await this.getSessionFiles(sessionDir);
        
        for (const file of sessionFiles) {
          totalFiles++;
          totalSize += file.size;

          if (!oldestFile || file.uploadedAt < oldestFile) {
            oldestFile = file.uploadedAt;
          }

          if (!newestFile || file.uploadedAt > newestFile) {
            newestFile = file.uploadedAt;
          }
        }
      }
    } catch (error) {
      console.error('Error getting storage stats:', error);
    }

    return {
      totalFiles,
      totalSize,
      totalSessions,
      oldestFile,
      newestFile,
    };
  }

  // Private helper methods
  private getMetadataPath(fileId: string): string {
    return path.join(paths.UPLOAD_DIR, `${fileId}.metadata.json`);
  }

  private async updateSessionInfo(_sessionId: string, _file: FileMetadata): Promise<void> {
    // This could be expanded to maintain session-level metadata
    // For now, we rely on directory structure and file metadata
  }

  // Validate file exists and is accessible
  public async validateFile(fileId: string): Promise<boolean> {
    const metadata = await this.loadFileMetadata(fileId);
    if (!metadata) return false;

    try {
      await fs.access(metadata.path);
      return true;
    } catch {
      return false;
    }
  }

  // Get file stream for reading
  public getFileStream(filePath: string): NodeJS.ReadableStream {
    return fsSync.createReadStream(filePath);
  }

  // Copy file to processed directory
  public async moveToProcessed(fileId: string, newFilename?: string): Promise<string> {
    const metadata = await this.loadFileMetadata(fileId);
    if (!metadata) {
      throw new Error(`File not found: ${fileId}`);
    }

    const processedDir = paths.PROCESSED_DIR || path.join(paths.UPLOAD_DIR, 'processed');
    const filename = newFilename || metadata.filename;
    const newPath = path.join(processedDir, filename);

    await fs.copyFile(metadata.path, newPath);
    return newPath;
  }

  // Create a new file entry from a Buffer
  public async createFileFromBuffer(
    buffer: Buffer,
    originalName: string,
    mimetype: string,
    sessionId: string
  ): Promise<FileMetadata> {
    const fileId = uuidv4();
    const now = new Date();
    const extension = originalName.includes('.') ? originalName.split('.').pop() : 'png';
    const filename = `${fileId}.${extension}`;
    const sessionDir = path.join(paths.UPLOAD_DIR, sessionId);
    try {
      await fs.access(sessionDir);
    } catch {
      await fs.mkdir(sessionDir, { recursive: true });
    }
    const filePath = path.join(sessionDir, filename);
    await fs.writeFile(filePath, buffer);
    const stats = await fs.stat(filePath);

    const metadata: FileMetadata = {
      id: fileId,
      filename,
      originalName,
      mimetype,
      size: stats.size,
      path: filePath,
      sessionId,
      uploadedAt: now,
      lastAccessed: now,
      isProcessed: true,
      processingResults: [],
    };

    await this.saveFileMetadata(metadata);
    return metadata;
  }
}

// Create singleton instance
export const fileManager = new FileManager();

export default fileManager; 