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

interface UploadedFile {
  file: File;
  id: string;
  preview: string;
  progress: number;
  uploaded: boolean;
  error?: string;
}

const FileUpload: React.FC = () => {
  const [files, setFiles] = useState<UploadedFile[]>([]);
  const fileIdCounter = useRef(0);

  const onDrop = useCallback((acceptedFiles: File[]) => {
    console.log('📁 Files dropped:', acceptedFiles.length);
    
    if (acceptedFiles.length === 0) {
      console.log('⚠️ No files accepted');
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

    // Simulate upload process for each file
    newFiles.forEach(newFile => {
      uploadFile(newFile);
    });
  }, []);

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
      'image/*': ['.jpeg', '.jpg', '.png', '.gif', '.bmp', '.webp']
    },
    multiple: true,
    noClick: false,
    noKeyboard: false,
    disabled: false,
  });

  const uploadFile = (uploadedFile: UploadedFile) => {
    console.log('📤 Starting upload for:', uploadedFile.file.name);
    
    const interval = setInterval(() => {
      setFiles(prev => {
        const file = prev.find(f => f.id === uploadedFile.id);
        if (!file || file.progress >= 100) {
          clearInterval(interval);
          if (file && file.progress >= 100) {
            setTimeout(() => {
              setFiles(prev => prev.map(f =>
                f.id === uploadedFile.id 
                  ? { ...f, uploaded: true }
                  : f
              ));
              console.log('✅ Upload completed for:', uploadedFile.file.name);
            }, 200);
          }
          return prev;
        }
        
        return prev.map(f => 
          f.id === uploadedFile.id 
            ? { ...f, progress: Math.min(f.progress + 20, 100) }
            : f
        );
      });
    }, 200);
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
          Supports: JPEG, PNG, GIF, BMP, WebP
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
                  <Alert severity="error" sx={{ mt: 1 }}>
                    {uploadedFile.error}
                  </Alert>
                )}
              </Box>

              {/* Actions */}
              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                {uploadedFile.uploaded && (
                  <Button
                    variant="contained"
                    size="small"
                    onClick={() => {
                      console.log('🚀 Enhance file:', uploadedFile.file.name);
                    }}
                  >
                    Enhance
                  </Button>
                )}
                <IconButton
                  onClick={() => removeFile(uploadedFile.id)}
                  color="error"
                  size="small"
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
                  console.log('🚀 Enhance all files');
                }}
              >
                Enhance All Images
              </Button>
            </Box>
          )}
        </Box>
      )}
    </Box>
  );
};

export default FileUpload; 