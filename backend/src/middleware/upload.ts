import multer from 'multer';
import path from 'path';
import fs from 'fs';
import { Request } from 'express';
import { env, paths } from '../config/env';
import { ApiError } from './index';

// Supported image formats
const SUPPORTED_FORMATS = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp'];
const SUPPORTED_EXTENSIONS = ['.jpg', '.jpeg', '.png', '.webp'];

// File size limits
const MAX_FILE_SIZE = env.MAX_FILE_SIZE; // from env config
const MAX_FILES = 5; // Maximum files per upload

// Storage configuration
const storage = multer.diskStorage({
  destination: (req: Request, _file: Express.Multer.File, cb) => {
    const sessionId = req.session?.id || 'default';
    const uploadPath = path.join(paths.UPLOAD_DIR, sessionId);
    
    // Ensure directory exists
    if (!fs.existsSync(uploadPath)) {
      fs.mkdirSync(uploadPath, { recursive: true });
    }
    
    cb(null, uploadPath);
  },
  
  filename: (_req: Request, file: Express.Multer.File, cb) => {
    // Generate unique filename
    const timestamp = Date.now();
    const randomString = Math.random().toString(36).substring(2, 8);
    const originalName = path.parse(file.originalname).name;
    const extension = path.extname(file.originalname).toLowerCase();
    
    // Sanitize original name (remove special characters)
    const sanitizedName = originalName.replace(/[^a-zA-Z0-9_-]/g, '_');
    
    const filename = `${timestamp}_${randomString}_${sanitizedName}${extension}`;
    cb(null, filename);
  },
});

// File filter function
const fileFilter = (_req: Request, file: Express.Multer.File, cb: multer.FileFilterCallback) => {
  console.log('File filter check:', {
    fieldname: file.fieldname,
    originalname: file.originalname,
    mimetype: file.mimetype,
    size: file.size,
  });
  
  // Check file type
  if (!SUPPORTED_FORMATS.includes(file.mimetype)) {
    const error = new Error('Invalid file type. Only JPEG, PNG, and WebP images are allowed.') as ApiError;
    error.code = 'INVALID_FILE_TYPE';
    error.statusCode = 400;
    return cb(error);
  }
  
  // Check file extension
  const extension = path.extname(file.originalname).toLowerCase();
  if (!SUPPORTED_EXTENSIONS.includes(extension)) {
    const error = new Error('Invalid file extension. Only .jpg, .jpeg, .png, and .webp files are allowed.') as ApiError;
    error.code = 'INVALID_FILE_EXTENSION';
    error.statusCode = 400;
    return cb(error);
  }
  
  cb(null, true);
};

// Multer configuration
const upload = multer({
  storage,
  fileFilter,
  limits: {
    fileSize: MAX_FILE_SIZE,
    files: MAX_FILES,
    fields: 10, // Maximum number of non-file fields
    fieldNameSize: 100, // Maximum field name size
    fieldSize: 1024 * 100, // Maximum field value size (100KB)
  },
});

// Single file upload middleware
export const uploadSingle = upload.single('file');

// Multiple files upload middleware
export const uploadMultiple = upload.array('files', MAX_FILES);

// Fields upload middleware (for mixed form data)
export const uploadFields = upload.fields([
  { name: 'file', maxCount: 1 },
  { name: 'files', maxCount: MAX_FILES },
]);

// Custom upload handler with enhanced error handling
export const handleUpload = (uploadType: 'single' | 'multiple' | 'fields' = 'single') => {
  return (req: Request, res: any, next: any) => {
    const uploadHandler = uploadType === 'single' ? uploadSingle : 
                         uploadType === 'multiple' ? uploadMultiple : uploadFields;
    
    uploadHandler(req, res, (err: any) => {
      if (err) {
        console.error('Upload error:', err);
        
        let statusCode = 400;
        let errorCode = 'UPLOAD_ERROR';
        let message = err.message;
        
        if (err instanceof multer.MulterError) {
          switch (err.code) {
            case 'LIMIT_FILE_SIZE':
              statusCode = 413;
              errorCode = 'FILE_TOO_LARGE';
              message = `File too large. Maximum size is ${Math.round(MAX_FILE_SIZE / (1024 * 1024))}MB`;
              break;
            case 'LIMIT_FILE_COUNT':
              errorCode = 'TOO_MANY_FILES';
              message = `Too many files. Maximum is ${MAX_FILES} files`;
              break;
            case 'LIMIT_UNEXPECTED_FILE':
              errorCode = 'UNEXPECTED_FILE';
              message = 'Unexpected file field';
              break;
            case 'LIMIT_FIELD_COUNT':
              errorCode = 'TOO_MANY_FIELDS';
              message = 'Too many form fields';
              break;
            case 'LIMIT_FIELD_KEY':
              errorCode = 'FIELD_NAME_TOO_LONG';
              message = 'Field name too long';
              break;
            case 'LIMIT_FIELD_VALUE':
              errorCode = 'FIELD_VALUE_TOO_LONG';
              message = 'Field value too long';
              break;
            default:
              message = `Upload error: ${err.message}`;
          }
        } else if (err.code) {
          errorCode = err.code;
          statusCode = err.statusCode || 400;
        }
        
        const apiError = new Error(message) as ApiError;
        apiError.statusCode = statusCode;
        apiError.code = errorCode;
        
        return next(apiError);
      }
      
      // Validate uploaded files
      if (uploadType === 'single' && req.file) {
        const validationError = validateUploadedFile(req.file);
        if (validationError) {
          // Clean up uploaded file
          fs.unlink(req.file.path, () => {});
          return next(validationError);
        }
      } else if (uploadType === 'multiple' && req.files) {
        const files = req.files as Express.Multer.File[];
        for (const file of files) {
          const validationError = validateUploadedFile(file);
          if (validationError) {
            // Clean up all uploaded files
            files.forEach(f => fs.unlink(f.path, () => {}));
            return next(validationError);
          }
        }
      }
      
      next();
    });
  };
};

// File validation function
const validateUploadedFile = (file: Express.Multer.File): ApiError | null => {
  // Check if file exists
  if (!fs.existsSync(file.path)) {
    const error = new Error('Uploaded file not found') as ApiError;
    error.statusCode = 500;
    error.code = 'FILE_NOT_FOUND';
    return error;
  }
  
  // Additional file validation can go here
  // For example: virus scanning, image format validation, etc.
  
  return null;
};

// Utility function to get file info
export const getFileInfo = (file: Express.Multer.File) => {
  const stats = fs.statSync(file.path);
  
  return {
    id: path.parse(file.filename).name, // Use filename without extension as ID
    filename: file.filename,
    originalName: file.originalname,
    mimetype: file.mimetype,
    size: file.size,
    path: file.path,
    uploadedAt: stats.birthtime,
    extension: path.extname(file.filename),
  };
};

// Cleanup utility
export const cleanupFile = (filePath: string): Promise<void> => {
  return new Promise((resolve) => {
    fs.unlink(filePath, (err) => {
      if (err) {
        console.error('Error deleting file:', err);
      }
      resolve();
    });
  });
};

// Cleanup old files (for scheduled cleanup)
export const cleanupOldFiles = (maxAge: number = 24 * 60 * 60 * 1000): Promise<number> => {
  return new Promise((resolve) => {
    const now = Date.now();
    const uploadDir = paths.UPLOAD_DIR;
    let deletedCount = 0;
    
    const cleanupDirectory = (dir: string) => {
      if (!fs.existsSync(dir)) return;
      
      const items = fs.readdirSync(dir);
      
      for (const item of items) {
        const itemPath = path.join(dir, item);
        const stats = fs.statSync(itemPath);
        
        if (stats.isDirectory()) {
          cleanupDirectory(itemPath);
          
          // Remove empty directories
          try {
            const dirItems = fs.readdirSync(itemPath);
            if (dirItems.length === 0) {
              fs.rmdirSync(itemPath);
            }
          } catch (err) {
            // Directory not empty or other error
          }
        } else if (stats.isFile()) {
          const age = now - stats.birthtime.getTime();
          
          if (age > maxAge) {
            try {
              fs.unlinkSync(itemPath);
              deletedCount++;
            } catch (err) {
              console.error('Error deleting old file:', err);
            }
          }
        }
      }
    };
    
    try {
      cleanupDirectory(uploadDir);
    } catch (err) {
      console.error('Error during cleanup:', err);
    }
    
    resolve(deletedCount);
  });
};

// Get upload statistics
export const getUploadStats = () => {
  const uploadDir = paths.UPLOAD_DIR;
  let totalFiles = 0;
  let totalSize = 0;
  let oldestFile: Date | null = null;
  let newestFile: Date | null = null;
  
  const scanDirectory = (dir: string) => {
    if (!fs.existsSync(dir)) return;
    
    const items = fs.readdirSync(dir);
    
    for (const item of items) {
      const itemPath = path.join(dir, item);
      const stats = fs.statSync(itemPath);
      
      if (stats.isDirectory()) {
        scanDirectory(itemPath);
      } else if (stats.isFile()) {
        totalFiles++;
        totalSize += stats.size;
        
        if (!oldestFile || stats.birthtime < oldestFile) {
          oldestFile = stats.birthtime;
        }
        
        if (!newestFile || stats.birthtime > newestFile) {
          newestFile = stats.birthtime;
        }
      }
    }
  };
  
  try {
    scanDirectory(uploadDir);
  } catch (err) {
    console.error('Error scanning upload directory:', err);
  }
  
  return {
    totalFiles,
    totalSize,
    totalSizeMB: Math.round((totalSize / (1024 * 1024)) * 100) / 100,
    oldestFile,
    newestFile,
  };
};

export default {
  uploadSingle,
  uploadMultiple,
  uploadFields,
  handleUpload,
  getFileInfo,
  cleanupFile,
  cleanupOldFiles,
  getUploadStats,
}; 