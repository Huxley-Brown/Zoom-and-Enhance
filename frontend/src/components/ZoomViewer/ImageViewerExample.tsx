import React, { useState } from 'react';
import { Box, Grid, Paper, Typography } from '@mui/material';
import { ImageViewer } from './index';
import FileUpload from '../upload/FileUpload';
import { SelectionArea } from '../../utils/fabricCanvas';

interface UploadedFile {
  fileId: string;
  filename: string;
  originalName: string;
  size: number;
  fileUrl: string;
  thumbnailUrl: string;
  metadata: any;
}

const ImageViewerExample: React.FC = () => {
  const [selectedFileId, setSelectedFileId] = useState<string>('');
  const [uploadedFiles, setUploadedFiles] = useState<UploadedFile[]>([]);
  const [currentSelection, setCurrentSelection] = useState<SelectionArea | null>(null);

  const handleFileUploaded = (file: any) => {
    console.log('📁 File uploaded:', file);
    if (file.fileId) {
      const uploadedFile: UploadedFile = {
        fileId: file.fileId,
        filename: file.metadata?.filename || file.file.name,
        originalName: file.metadata?.originalName || file.file.name,
        size: file.metadata?.size || file.file.size,
        fileUrl: file.fileUrl,
        thumbnailUrl: file.thumbnailUrl,
        metadata: file.metadata,
      };
      
      setUploadedFiles(prev => [...prev, uploadedFile]);
      
      // Auto-select the first uploaded file
      if (!selectedFileId) {
        setSelectedFileId(file.fileId);
      }
    }
  };

  const handleAllFilesUploaded = (files: any[]) => {
    console.log('📁 All files uploaded:', files);
  };

  const handleSelectionChange = (selection: SelectionArea | null) => {
    setCurrentSelection(selection);
    console.log('🎯 Selection changed:', selection);
  };

  const handleFileMetadataLoaded = (metadata: any) => {
    console.log('📊 File metadata loaded:', metadata);
  };

  return (
    <Box sx={{ p: 2, height: '100vh', display: 'flex', flexDirection: 'column' }}>
      <Typography variant="h4" gutterBottom>
        Image Viewer Integration Example
      </Typography>
      <Typography variant="body1" color="text.secondary" sx={{ mb: 3 }}>
        Upload images and view them with the integrated backend system
      </Typography>
      
      <Grid container spacing={2} sx={{ flex: 1 }}>
        {/* Upload Panel */}
        <Grid item xs={12} md={4}>
          <Paper elevation={1} sx={{ p: 2, height: '100%', display: 'flex', flexDirection: 'column' }}>
            <Typography variant="h6" gutterBottom>
              Upload Images
            </Typography>
            
            <FileUpload 
              onFileUploaded={handleFileUploaded}
              onAllFilesUploaded={handleAllFilesUploaded}
              maxFiles={5}
            />
            
            {/* Uploaded Files List */}
            {uploadedFiles.length > 0 && (
              <Box sx={{ mt: 2 }}>
                <Typography variant="subtitle2" gutterBottom>
                  Uploaded Files ({uploadedFiles.length}):
                </Typography>
                {uploadedFiles.map((file) => (
                  <Box
                    key={file.fileId}
                    sx={{
                      p: 1,
                      mb: 1,
                      border: '1px solid',
                      borderColor: selectedFileId === file.fileId ? 'primary.main' : 'grey.300',
                      borderRadius: 1,
                      cursor: 'pointer',
                      backgroundColor: selectedFileId === file.fileId ? 'primary.50' : 'background.paper',
                      '&:hover': {
                        backgroundColor: 'grey.50',
                      },
                    }}
                    onClick={() => setSelectedFileId(file.fileId)}
                  >
                    <Typography variant="body2" noWrap>
                      {file.originalName}
                    </Typography>
                    <Typography variant="caption" color="text.secondary">
                      {(file.size / 1024 / 1024).toFixed(1)} MB
                    </Typography>
                  </Box>
                ))}
              </Box>
            )}
            
            {/* Selection Info */}
            {currentSelection && (
              <Box sx={{ mt: 2, p: 2, backgroundColor: 'grey.50', borderRadius: 1 }}>
                <Typography variant="subtitle2" gutterBottom>
                  Current Selection:
                </Typography>
                <Typography variant="body2" component="div">
                  X: {Math.round(currentSelection.x)}<br/>
                  Y: {Math.round(currentSelection.y)}<br/>
                  Width: {Math.round(currentSelection.width)}<br/>
                  Height: {Math.round(currentSelection.height)}
                </Typography>
              </Box>
            )}
          </Paper>
        </Grid>
        
        {/* Image Viewer Panel */}
        <Grid item xs={12} md={8}>
          <Paper elevation={1} sx={{ p: 2, height: '100%' }}>
            <ImageViewer
              fileId={selectedFileId}
              onSelectionChange={handleSelectionChange}
              onFileMetadataLoaded={handleFileMetadataLoaded}
              showMetadata={true}
              showThumbnail={false}
            />
          </Paper>
        </Grid>
      </Grid>
    </Box>
  );
};

export default ImageViewerExample; 