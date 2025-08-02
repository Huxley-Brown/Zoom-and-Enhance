import React, { useState } from 'react';
import { Box, Grid, Paper, Typography } from '@mui/material';
import { ImageViewer } from './index';
import FileUpload from '../upload/FileUpload';

const ImageViewerExample: React.FC = () => {
  const [selectedImageUrl] = useState<string>('');
  const [currentSelection] = useState<{
    x: number;
    y: number;
    width: number;
    height: number;
  } | null>(null);

  return (
    <Box sx={{ p: 2, height: '100vh', display: 'flex', flexDirection: 'column' }}>
      <Typography variant="h4" gutterBottom>
        Image Viewer Example
      </Typography>
      
      <Grid container spacing={2} sx={{ flex: 1 }}>
        {/* Upload Panel */}
        <Grid item xs={12} md={4}>
          <Paper elevation={1} sx={{ p: 2, height: '100%' }}>
            <Typography variant="h6" gutterBottom>
              Upload Images
            </Typography>
            <FileUpload />
            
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
          <Paper elevation={1} sx={{ height: '100%', display: 'flex', flexDirection: 'column' }}>
            <Box sx={{ p: 1, borderBottom: '1px solid', borderColor: 'divider' }}>
              <Typography variant="h6">
                Image Viewer
              </Typography>
            </Box>
            <Box sx={{ flex: 1, p: 1 }}>
              <ImageViewer
                imageUrl={selectedImageUrl}
                className="image-viewer-demo"
              />
            </Box>
          </Paper>
        </Grid>
      </Grid>
    </Box>
  );
};

export default ImageViewerExample; 