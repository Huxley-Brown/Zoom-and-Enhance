import React, { useState, useRef, useCallback } from 'react';
import { Container, Typography, Box, Grid, Paper, Button, Tabs, Tab, List, ListItem, ListItemText, Divider } from '@mui/material';
import { apiClient } from '../services/apiClient';
import FileUpload from '../components/upload/FileUpload';
import { ToolsPanel, EnhancementSettings } from '../components/upload';
import { ImageViewer, SelectionArea, FaceDetectionPanel } from '../components/ZoomViewer';
import type { ImageViewerRef } from '../components/ZoomViewer/ImageViewer';

const EnhancePage: React.FC = () => {
  const [selectedFileId, setSelectedFileId] = useState<string>('');
  const [showViewer, setShowViewer] = useState(false);
  const [currentSelection, setCurrentSelection] = useState<SelectionArea | null>(null);
  const [enhancedResultUrl, setEnhancedResultUrl] = useState<string | undefined>(undefined);
  const [viewerImageUrl, setViewerImageUrl] = useState<string>('');
  const [detectedFaces, setDetectedFaces] = useState<Array<{ x: number; y: number; width: number; height: number }>>([]);
  const [history, setHistory] = useState<Array<{ id: string; url: string; completedAt?: string }>>([]);
  const [activeTab, setActiveTab] = useState<'viewer' | 'history'>('viewer');
  const imageViewerRef = useRef<ImageViewerRef>(null);
  const [enhancementSettings, setEnhancementSettings] = useState<EnhancementSettings>({
    model: 'real-esrgan',
    enhancementType: 'super-resolution',
    quality: 'medium',
    scale: 2,
    fidelity: 0.5,
  });

  // This will be called when user clicks "Enhance" button on an uploaded file
  const handleImageSelectedForViewing = (fileId: string) => {
    setSelectedFileId(fileId);
    setShowViewer(true);
  };

  // For now, we'll simulate this by using the first uploaded image
  // Later, this will be connected to the actual FileUpload component
  // Removed demo viewer button; we now open the viewer immediately for uploaded images

  const handleSelectionChange = (selection: SelectionArea | null) => {
    setCurrentSelection(selection);
  };

  const handleEnhancementSettingsChange = (settings: EnhancementSettings) => {
    setEnhancementSettings(settings);
  };

  // Enhancement is now handled directly by ToolsPanel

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

  // Stable callback for ImageViewer to avoid conditional hook usage inside JSX
  const handleFileMetadataLoaded = useCallback(async (meta: any) => {
    try {
      const abs = await apiClient.getFile(meta.fileId);
      setViewerImageUrl(abs);
    } catch {
      setViewerImageUrl(meta.urls.view);
    }
  }, []);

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
          <FileUpload 
            onFileUploaded={(f) => {
              if (f.fileId) {
                handleImageSelectedForViewing(f.fileId);
              }
            }}
          />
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
                   imageUrl={viewerImageUrl}
                  onFaceSelect={handleFaceSelect}
                  onAutoSelectAll={handleAutoSelectAllFaces}
                  onFaceHighlight={handleFaceHighlight}
                   enabled={true}
                   onFacesDetected={(faces) => setDetectedFaces(faces)}
                />
                
                {/* Enhancement Tools */}
                <ToolsPanel
                  settings={enhancementSettings}
                  onSettingsChange={handleEnhancementSettingsChange}
                  hasSelection={currentSelection !== null}
                  selection={currentSelection ? { x: currentSelection.x, y: currentSelection.y, width: currentSelection.width, height: currentSelection.height } : null}
                   selectedFileId={selectedFileId}
                  isProcessing={false}
                  onEnhancementComplete={(status) => {
                    if (status?.resultUrl) setEnhancedResultUrl(status.resultUrl);
                    if (status?.resultUrl) {
                      setHistory(prev => [{ id: `job_${Date.now()}`, url: status.resultUrl, completedAt: new Date().toISOString() }, ...prev]);
                      setActiveTab('history');
                    }
                  }}
                  onPreviewResult={(url) => setEnhancedResultUrl(url)}
                  faceBoxes={detectedFaces}
                />
              </Box>
            </Box>
          </Grid>
          
          {/* Right Panel - Image Viewer */}
          <Grid item xs={12} lg={9}>
            <Paper elevation={1} sx={{ height: '100%', display: 'flex', flexDirection: 'column' }}>
              <Box sx={{ borderBottom: 1, borderColor: 'divider' }}>
                <Tabs value={activeTab} onChange={(_, v) => setActiveTab(v)}>
                  <Tab label="Viewer" value="viewer" />
                  <Tab label="History" value="history" />
                </Tabs>
              </Box>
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
              {activeTab === 'viewer' && (
                <Box sx={{ flex: 1, p: 1 }}>
              <ImageViewer
                    ref={imageViewerRef}
                    fileId={selectedFileId}
                    enhancedImageUrl={enhancedResultUrl}
                    onSelectionChange={handleSelectionChange}
                      onFileMetadataLoaded={handleFileMetadataLoaded}
                    className="enhance-page-viewer"
                  />
                </Box>
              )}
              {activeTab === 'history' && (
                <Box sx={{ flex: 1, p: 2, overflowY: 'auto' }}>
                  {history.length === 0 ? (
                    <Typography variant="body2" color="text.secondary">No results yet.</Typography>
                  ) : (
                    <List dense>
                      {history.map(item => (
                        <React.Fragment key={item.id}>
                          <ListItem
                            secondaryAction={
                              <Button size="small" onClick={() => setEnhancedResultUrl(item.url)}>Preview</Button>
                            }
                          >
                            <ListItemText
                              primary={item.url}
                              secondary={new Date(item.completedAt || '').toLocaleString()}
                            />
                          </ListItem>
                          <Divider component="li" />
                        </React.Fragment>
                      ))}
                    </List>
                  )}
                </Box>
              )}
            </Paper>
          </Grid>
        </Grid>
      )}
    </Container>
  );
};

export default EnhancePage; 