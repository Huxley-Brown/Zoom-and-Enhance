import React, { useState, useCallback, useRef } from 'react';
import {
  Box,
  Button,
  Typography,
  LinearProgress,
  IconButton,
  Alert,
  Chip,
} from '@mui/material';
import {
  CloudUpload as CloudUploadIcon,
  Delete as DeleteIcon,
  Image as ImageIcon,
} from '@mui/icons-material';
import { useDropzone } from 'react-dropzone';
import { apiClient } from '../../services/apiClient';

interface UploadedFile {
  file: File;
  id: string;
  preview: string;
  progress: number;
  uploaded: boolean;
  error?: string;
  // Backend response data
  fileId?: string;
  fileUrl?: string;
  thumbnailUrl?: string;
  metadata?: any;
}

interface FileUploadProps {
  onFileUploaded?: (file: UploadedFile) => void;
  onAllFilesUploaded?: (files: UploadedFile[]) => void;
  onOpenViewer?: (fileId: string) => void;
  maxFiles?: number;
}

const FileUpload: React.FC<FileUploadProps> = ({ 
  onFileUploaded, 
  onAllFilesUploaded,
  onOpenViewer,
  maxFiles = 10 
}) => {
  const [files, setFiles] = useState<UploadedFile[]>([]);
  const [isUploading, setIsUploading] = useState(false);
  const fileIdCounter = useRef(0);

  const onDrop = useCallback((acceptedFiles: File[]) => {
    console.log('📁 Files dropped:', acceptedFiles.length);
    
    if (acceptedFiles.length === 0) {
      console.log('⚠️ No files accepted');
      return;
    }

    // Check file limit
    if (files.length + acceptedFiles.length > maxFiles) {
      console.log(`⚠️ Too many files. Maximum ${maxFiles} allowed.`);
      return;
    }
    
    const newFiles = acceptedFiles.map(file => {
      console.log('📄 Processing file:', file.name, file.type, file.size);
      return {
        file,
        id: `file-${++fileIdCounter.current}`,
        preview: URL.createObjectURL(file),
        progress: 0,
        uploaded: false,
      };
    });

    console.log('🆕 New files created:', newFiles);
    
    setFiles(prev => [...prev, ...newFiles]);

    // Start upload process for each file
    newFiles.forEach(newFile => {
      uploadFile(newFile);
    });
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [files.length, maxFiles]);

  const onDropAccepted = useCallback((acceptedFiles: File[]) => {
    console.log('✅ onDropAccepted:', acceptedFiles.length, 'files');
  }, []);

  const onDropRejected = useCallback((rejectedFiles: any[]) => {
    console.log('❌ onDropRejected:', rejectedFiles.length, 'files');
    rejectedFiles.forEach(rejected => {
      console.log('❌ Rejected file:', rejected.file?.name, 'Errors:', rejected.errors);
    });
  }, []);

  const {
    getRootProps,
    getInputProps,
    isDragActive,
    open,
  } = useDropzone({
    onDrop,
    onDropAccepted,
    onDropRejected,
    accept: {
      'image/*': ['.jpeg', '.jpg', '.png', '.webp'] // Match backend supported formats
    },
    multiple: true,
    noClick: false,
    noKeyboard: false,
    disabled: isUploading,
    maxSize: 10 * 1024 * 1024, // 10MB max file size
  });

  const uploadFile = async (uploadedFile: UploadedFile) => {
    console.log('📤 Starting upload for:', uploadedFile.file.name);
    setIsUploading(true);
    
    try {
      // Upload file with progress tracking
      const response = await apiClient.uploadSingleFile(
        uploadedFile.file,
        (progressEvent) => {
          const progress = Math.round((progressEvent.loaded * 100) / progressEvent.total!);
          setFiles(prev => prev.map(f =>
            f.id === uploadedFile.id 
              ? { ...f, progress }
              : f
          ));
        }
      );

      if (response.success && response.data) {
        // Update file with backend response
        const updatedFile: UploadedFile = {
          ...uploadedFile,
          progress: 100,
          uploaded: true,
          fileId: response.data.data.fileId,
          fileUrl: response.data.data.url,
          thumbnailUrl: response.data.data.thumbnailUrl,
          metadata: response.data.data,
        };

        setFiles(prev => prev.map(f =>
          f.id === uploadedFile.id ? updatedFile : f
        ));

        console.log('✅ Upload completed for:', uploadedFile.file.name);
        console.log('📊 Backend response:', response.data);

        // Notify parent component
        onFileUploaded?.(updatedFile);
        if (updatedFile.fileId) {
          onOpenViewer?.(updatedFile.fileId);
        }

        // Check if all files are uploaded
        const currentFiles = files.map(f => 
          f.id === uploadedFile.id ? updatedFile : f
        );
        
        if (currentFiles.every(f => f.uploaded || f.error)) {
          onAllFilesUploaded?.(currentFiles.filter(f => f.uploaded));
        }

      } else {
        throw new Error(response.error?.message || 'Upload failed');
      }

    } catch (error) {
      console.error('❌ Upload failed for:', uploadedFile.file.name, error);
      
      const errorMessage = error instanceof Error ? error.message : 'Upload failed';
      
      setFiles(prev => prev.map(f =>
        f.id === uploadedFile.id 
          ? { ...f, progress: 0, error: errorMessage }
          : f
      ));
    } finally {
      setIsUploading(false);
    }
  };

  const removeFile = (fileId: string) => {
    console.log('🗑️ Removing file:', fileId);
    setFiles(prev => {
      const file = prev.find(f => f.id === fileId);
      if (file) {
        URL.revokeObjectURL(file.preview);
      }
      return prev.filter(f => f.id !== fileId);
    });
  };

  const retryUpload = (uploadedFile: UploadedFile) => {
    console.log('🔄 Retrying upload for:', uploadedFile.file.name);
    setFiles(prev => prev.map(f => {
      if (f.id === uploadedFile.id) {
        const { error, ...restFile } = f;
        return { ...restFile, progress: 0 };
      }
      return f;
    }));
    uploadFile(uploadedFile);
  };

  const handleUploadClick = () => {
    console.log('📤 Upload zone clicked - opening file dialog');
    open();
  };

  return (
    <Box>
      {/* Debug Panel */}
      <Box 
        sx={{ 
          mb: 2, 
          p: 2, 
          backgroundColor: 'grey.100', 
          borderRadius: 1,
          fontFamily: 'monospace',
          fontSize: '0.875rem'
        }}
      >
        DEBUG: isDragActive: {isDragActive ? 'Yes' : 'No'} | Files: {files.length} | Component: Working
      </Box>

      {/* Upload Zone */}
      <Box
        {...getRootProps()}
        onClick={handleUploadClick}
        sx={{
          border: '2px dashed',
          borderColor: isDragActive ? 'primary.main' : 'grey.400',
          borderRadius: 2,
          p: 6,
          textAlign: 'center',
          cursor: 'pointer',
          transition: 'all 0.3s ease',
          backgroundColor: isDragActive ? 'primary.50' : 'background.default',
          '&:hover': {
            borderColor: 'primary.main',
            backgroundColor: 'primary.50',
          },
        }}
      >
        <input {...getInputProps()} />
        
        <CloudUploadIcon 
          sx={{ 
            fontSize: 64, 
            color: isDragActive ? 'primary.main' : 'grey.500',
            mb: 2 
          }} 
        />
        
        <Typography variant="h5" gutterBottom color={isDragActive ? 'primary' : 'textPrimary'}>
          {isDragActive ? 'Drop your images here!' : 'Upload Your Images'}
        </Typography>
        
        <Typography variant="body1" color="textSecondary" paragraph>
          Drag and drop your images here, or click to browse
        </Typography>
        
        <Typography variant="caption" color="textSecondary">
          Supports: JPEG, PNG, WebP (Max 10MB each)
        </Typography>
        
        <Box sx={{ mt: 3 }}>
          <Button 
            variant="contained" 
            size="large"
            onClick={(e) => {
              e.stopPropagation();
              console.log('📂 Choose Files button clicked');
              open();
            }}
          >
            Choose Files
          </Button>
        </Box>
      </Box>

      {/* File List */}
      {files.length > 0 && (
        <Box sx={{ mt: 4 }}>
          <Typography variant="h6" gutterBottom>
            Uploaded Files ({files.length})
          </Typography>
          
          {files.map((uploadedFile) => (
            <Box
              key={uploadedFile.id}
              sx={{
                p: 2,
                mb: 2,
                display: 'flex',
                alignItems: 'center',
                gap: 2,
                border: '1px solid',
                borderColor: 'grey.300',
                borderRadius: 1,
                backgroundColor: 'background.paper',
              }}
            >
              {/* Preview */}
              <Box
                component="img"
                src={uploadedFile.preview}
                alt={uploadedFile.file.name}
                sx={{
                  width: 60,
                  height: 60,
                  objectFit: 'cover',
                  borderRadius: 1,
                  border: '1px solid',
                  borderColor: 'grey.300',
                }}
              />

              {/* File Info */}
              <Box sx={{ flex: 1, minWidth: 0 }}>
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 1 }}>
                  <ImageIcon fontSize="small" color="primary" />
                  <Typography variant="body2" noWrap>
                    {uploadedFile.file.name}
                  </Typography>
                  <Chip
                    label={`${(uploadedFile.file.size / 1024 / 1024).toFixed(1)} MB`}
                    size="small"
                    variant="outlined"
                  />
                </Box>

                {/* Progress */}
                {!uploadedFile.uploaded && !uploadedFile.error && (
                  <Box>
                    <LinearProgress 
                      variant="determinate" 
                      value={uploadedFile.progress} 
                      sx={{ mb: 1 }}
                    />
                    <Typography variant="caption" color="text.secondary">
                      {uploadedFile.progress}% uploaded
                    </Typography>
                  </Box>
                )}

                {/* Status */}
                {uploadedFile.uploaded && (
                  <Chip label="Ready for enhancement" color="success" size="small" />
                )}

                {uploadedFile.error && (
                  <Alert 
                    severity="error" 
                    sx={{ mt: 1 }}
                    action={
                      <Button
                        color="inherit"
                        size="small"
                        onClick={() => retryUpload(uploadedFile)}
                      >
                        Retry
                      </Button>
                    }
                  >
                    {uploadedFile.error}
                  </Alert>
                )}
              </Box>

              {/* Actions */}
              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                {uploadedFile.uploaded && uploadedFile.fileId && (
                  <Button
                    variant="contained"
                    size="small"
                    onClick={() => {
                      console.log('🚀 Enhance file:', uploadedFile.file.name, 'ID:', uploadedFile.fileId);
                      // TODO: Navigate to enhancement page or trigger enhancement
                    }}
                  >
                    Enhance
                  </Button>
                )}
                <IconButton
                  onClick={() => removeFile(uploadedFile.id)}
                  color="error"
                  size="small"
                  disabled={uploadedFile.progress > 0 && uploadedFile.progress < 100 && !uploadedFile.error}
                >
                  <DeleteIcon />
                </IconButton>
              </Box>
            </Box>
          ))}

          {/* Global Actions */}
          {files.some(f => f.uploaded) && (
            <Box sx={{ mt: 3, textAlign: 'center' }}>
              <Button
                variant="contained"
                size="large"
                onClick={() => {
                  const uploadedFiles = files.filter(f => f.uploaded);
                  console.log('🚀 Enhance all files:', uploadedFiles.map(f => f.fileId));
                  // TODO: Navigate to enhancement page with multiple files
                }}
              >
                Enhance All Images ({files.filter(f => f.uploaded).length})
              </Button>
            </Box>
          )}

          {/* Upload Status Summary */}
          {files.length > 0 && (
            <Box sx={{ mt: 2, p: 2, backgroundColor: 'grey.50', borderRadius: 1 }}>
              <Typography variant="body2" color="text.secondary">
                📊 Upload Summary: {files.filter(f => f.uploaded).length} completed, {' '}
                {files.filter(f => f.error).length} failed, {' '}
                {files.filter(f => !f.uploaded && !f.error).length} uploading
              </Typography>
            </Box>
          )}
        </Box>
      )}
    </Box>
  );
};

export default FileUpload; 