import React, { useState, useRef } from 'react';
import { Container, Typography, Box, Grid, Paper, Button } from '@mui/material';
import FileUpload from '../components/upload/FileUpload';
import { ToolsPanel, EnhancementSettings } from '../components/upload';
import { ImageViewer, SelectionArea, FaceDetectionPanel } from '../components/ZoomViewer';
import type { ImageViewerRef } from '../components/ZoomViewer/ImageViewer';

const EnhancePage: React.FC = () => {
  const [selectedImageUrl, setSelectedImageUrl] = useState<string>('');
  const [showViewer, setShowViewer] = useState(false);
  const [currentSelection, setCurrentSelection] = useState<SelectionArea | null>(null);
  const imageViewerRef = useRef<ImageViewerRef>(null);
  const [enhancementSettings, setEnhancementSettings] = useState<EnhancementSettings>({
    model: 'real-esrgan',
    quality: 'medium',
    strength: 50,
    detailLevel: 60,
    preserveOriginal: true,
    upscaleFactor: 2,
    noiseReduction: true,
    sharpenEdges: false,
  });

  // This will be called when user clicks "Enhance" button on an uploaded file
  const handleImageSelect = (imageUrl: string) => {
    setSelectedImageUrl(imageUrl);
    setShowViewer(true);
  };

  // For now, we'll simulate this by using the first uploaded image
  // Later, this will be connected to the actual FileUpload component
  const handleStartViewing = () => {
    // Using a demo image with faces for testing face detection
    // This is a public domain test image that contains multiple faces
    const demoImageUrl = 'https://images.unsplash.com/photo-1539571696357-5a69c17a67c6?w=800&h=600&fit=crop&crop=faces';
    handleImageSelect(demoImageUrl);
  };

  const handleSelectionChange = (selection: SelectionArea | null) => {
    setCurrentSelection(selection);
  };

  const handleEnhancementSettingsChange = (settings: EnhancementSettings) => {
    setEnhancementSettings(settings);
  };

  const handleEnhance = () => {
    if (currentSelection && selectedImageUrl) {
      console.log('🚀 Enhancing with settings:', {
        selection: currentSelection,
        settings: enhancementSettings,
        imageUrl: selectedImageUrl,
      });
      // TODO: Connect to actual enhancement API
    }
  };

  const handleFaceSelect = (faceIndex: number, bbox: { x: number; y: number; width: number; height: number }) => {
    if (imageViewerRef.current) {
      imageViewerRef.current.selectFaceRegion(faceIndex, bbox);
    }
  };

  const handleAutoSelectAllFaces = () => {
    // TODO: Implement auto-select all faces functionality
    console.log('🎯 Auto-selecting all detected faces');
  };

  const handleFaceHighlight = (faces: Array<{ x: number; y: number; width: number; height: number; confidence?: number }>) => {
    if (imageViewerRef.current) {
      console.log('🎨 Highlighting faces on canvas:', faces);
      imageViewerRef.current.highlightFaceRegions(faces);
    }
  };

  return (
    <Container maxWidth="xl" sx={{ mt: 2, mb: 4, height: 'calc(100vh - 100px)' }}>
      <Box sx={{ textAlign: 'center', mb: 3 }}>
        <Typography variant="h4" component="h1" gutterBottom>
          Enhance Your Images
        </Typography>
        <Typography variant="body1" color="text.secondary" paragraph>
          Upload images and apply AI-powered enhancements to improve quality, resolution, and detail.
        </Typography>
      </Box>
      
      {!showViewer ? (
        // Upload Phase
        <Box>
          <FileUpload />
          
          {/* Temporary button to test ImageViewer */}
          <Box sx={{ mt: 3, textAlign: 'center' }}>
            <Button 
              variant="contained" 
              color="primary" 
              onClick={handleStartViewing}
              size="large"
            >
              Try Image Viewer (Demo)
            </Button>
            <Typography variant="caption" display="block" sx={{ mt: 1 }}>
              Click this button to test the image viewer with a demo image
            </Typography>
          </Box>
        </Box>
      ) : (
        // Image Viewing & Enhancement Phase
        <Grid container spacing={2} sx={{ height: '100%' }}>
          {/* Left Panel - Tools & Controls */}
          <Grid item xs={12} lg={3}>
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2, height: '100%' }}>
              {/* Back Button */}
              <Paper elevation={1} sx={{ p: 2 }}>
                <Button 
                  variant="outlined" 
                  onClick={() => setShowViewer(false)}
                  fullWidth
                >
                  ← Back to Upload
                </Button>
              </Paper>
              
              {/* Enhancement Tools Panel */}
              <Box sx={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 2 }}>
                {/* Face Detection Panel */}
                <FaceDetectionPanel
                  imageUrl={selectedImageUrl}
                  onFaceSelect={handleFaceSelect}
                  onAutoSelectAll={handleAutoSelectAllFaces}
                  onFaceHighlight={handleFaceHighlight}
                  enabled={!!selectedImageUrl}
                />
                
                {/* Enhancement Tools */}
                <ToolsPanel
                  settings={enhancementSettings}
                  onSettingsChange={handleEnhancementSettingsChange}
                  onEnhance={handleEnhance}
                  hasSelection={currentSelection !== null}
                  isProcessing={false}
                />
              </Box>
            </Box>
          </Grid>
          
          {/* Right Panel - Image Viewer */}
          <Grid item xs={12} lg={9}>
            <Paper elevation={1} sx={{ height: '100%', display: 'flex', flexDirection: 'column' }}>
              <Box sx={{ p: 1, borderBottom: '1px solid', borderColor: 'divider' }}>
                <Typography variant="h6">
                  Image Viewer
                  {currentSelection && (
                    <Typography component="span" variant="body2" color="text.secondary" sx={{ ml: 2 }}>
                      • Selection: {Math.round(currentSelection.width)} × {Math.round(currentSelection.height)}px
                    </Typography>
                  )}
                </Typography>
              </Box>
              <Box sx={{ flex: 1, p: 1 }}>
                <ImageViewer
                  ref={imageViewerRef}
                  imageUrl={selectedImageUrl}
                  onSelectionChange={handleSelectionChange}
                  className="enhance-page-viewer"
                />
              </Box>
            </Paper>
          </Grid>
        </Grid>
      )}
    </Container>
  );
};

export default EnhancePage; 