import React, { useState, useEffect } from 'react';
import {
  Box,
  Paper,
  Typography,
  Button,
  Chip,
  List,
  ListItem,
  ListItemText,
  ListItemButton,
  Switch,
  FormControlLabel,
  Alert,
  CircularProgress,
  Slider,
  Accordion,
  AccordionSummary,
  AccordionDetails,
} from '@mui/material';
import {
  Face as FaceIcon,
  Visibility as VisibilityIcon,
  ExpandMore as ExpandMoreIcon,
  AutoAwesome as AutoIcon,
  Tune as TuneIcon,
} from '@mui/icons-material';
import { useFaceDetection } from '../../hooks/useFaceDetection';
import { FaceDetectionResult } from '../../utils/faceDetection';

interface FaceDetectionPanelProps {
  imageUrl?: string;
  onFaceSelect?: (faceIndex: number, bbox: { x: number; y: number; width: number; height: number }) => void;
  onAutoSelectAll?: () => void;
  onFaceHighlight?: (faces: Array<{ x: number; y: number; width: number; height: number; confidence?: number }>) => void;
  enabled?: boolean;
  className?: string;
}

const FaceDetectionPanel: React.FC<FaceDetectionPanelProps> = ({
  imageUrl,
  onFaceSelect,
  onAutoSelectAll,
  onFaceHighlight,
  enabled = true,
  className,
}) => {
  const [autoDetect, setAutoDetect] = useState(true);
  const [showLowConfidence, setShowLowConfidence] = useState(false);
  const [minConfidence, setMinConfidence] = useState(50);
  const [detectionResult, setDetectionResult] = useState<FaceDetectionResult | null>(null);
  const [imageElement, setImageElement] = useState<HTMLImageElement | null>(null);

  const {
    isInitialized,
    isLoading,
    error,
    detectFaces,
    analyzeFaceContent,
    updateConfig,
  } = useFaceDetection({
    autoInitialize: false, // Disabled due to MediaPipe WASM compatibility issues
    config: {
      model: 'short',
      minDetectionConfidence: minConfidence / 100,
      maxNumFaces: 10,
    },
  });

  // Load image and run face detection
  useEffect(() => {
    if (!imageUrl || !autoDetect || !isInitialized || !enabled) {
      console.log('🚫 Face detection skipped:', { 
        imageUrl: !!imageUrl, 
        autoDetect, 
        isInitialized, 
        enabled 
      });
      return;
    }

    console.log('🎯 Starting face detection for image:', imageUrl);
    
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = async () => {
      console.log('📸 Image loaded, running face detection...');
      setImageElement(img);
      try {
        const result = await detectFaces(img);
        console.log('🔍 Face detection result:', result);
        setDetectionResult(result);
        
        // If faces are detected, highlight them on the canvas
        if (result.facesDetected && result.faces.length > 0 && onFaceHighlight) {
          console.log(`✨ Found ${result.faces.length} faces, highlighting them`);
          const faceBoxes = result.faces.map(face => ({
            x: face.bbox.originX,
            y: face.bbox.originY,
            width: face.bbox.width,
            height: face.bbox.height,
            confidence: face.confidence,
          }));
          onFaceHighlight(faceBoxes);
        }
      } catch (err) {
        console.error('❌ Face detection failed:', err);
      }
    };
    img.onerror = () => {
      console.error('❌ Failed to load image for face detection');
    };
    img.src = imageUrl;
  }, [imageUrl, autoDetect, isInitialized, enabled, detectFaces, onFaceHighlight]);

  // Update detection config when confidence changes
  useEffect(() => {
    updateConfig({
      minDetectionConfidence: minConfidence / 100,
    });
  }, [minConfidence, updateConfig]);

  const handleFaceClick = (faceIndex: number) => {
    if (!detectionResult || !onFaceSelect) return;
    
    const face = detectionResult.faces[faceIndex];
    if (face) {
      onFaceSelect(faceIndex, {
        x: face.bbox.originX,
        y: face.bbox.originY,
        width: face.bbox.width,
        height: face.bbox.height,
      });
    }
  };

  const handleRunDetection = async () => {
    if (!imageElement || !enabled) return;
    
    try {
      const result = await detectFaces(imageElement);
      setDetectionResult(result);
    } catch (err) {
      console.error('Manual face detection failed:', err);
    }
  };

  const getFilteredFaces = () => {
    if (!detectionResult) return [];
    
    return detectionResult.faces.filter(face => 
      showLowConfidence || face.confidence >= (minConfidence / 100)
    );
  };

  const faceAnalysis = detectionResult && imageElement 
    ? analyzeFaceContent(detectionResult, imageElement.width, imageElement.height)
    : null;

  const filteredFaces = getFilteredFaces();

  if (!enabled) {
    return (
      <Paper elevation={1} {...(className && { className })} sx={{ p: 2 }}>
        <Box sx={{ display: 'flex', alignItems: 'center', mb: 1 }}>
          <FaceIcon color="disabled" sx={{ mr: 1 }} />
          <Typography variant="subtitle1" color="text.secondary">
            Face Detection
          </Typography>
        </Box>
        <Alert severity="info">
          Load an image to enable face detection
        </Alert>
      </Paper>
    );
  }

  console.log('🎛️ Face Detection Panel render state:', { 
    isInitialized, 
    isLoading, 
    error: !!error, 
    detectionResult: detectionResult ? `${detectionResult.faces.length} faces` : null,
    autoDetect,
    enabled,
    imageUrl: !!imageUrl,
    timestamp: new Date().toLocaleTimeString()
  });

  return (
    <Paper elevation={1} {...(className && { className })} sx={{ p: 2 }}>
      {/* Header */}
      <Box sx={{ display: 'flex', alignItems: 'center', mb: 2 }}>
        <FaceIcon color="disabled" sx={{ mr: 1 }} />
        <Typography variant="subtitle1">Face Detection</Typography>
        <Typography variant="caption" color="text.secondary" sx={{ ml: 1 }}>
          (Temporarily Disabled)
        </Typography>
      </Box>

      {/* Status Notice */}
      <Alert severity="info" sx={{ mb: 2 }}>
        <Typography variant="body2">
          <strong>Face detection is temporarily disabled</strong> due to MediaPipe WASM compatibility issues.
          <br />All other features are fully functional:
          <br />• ✅ Image viewer with zoom and pan (Hold Alt + Drag)
          <br />• ✅ Selection tools (Click "Select" then draw rectangles)
          <br />• ✅ Clear selection functionality
          <br />• ✅ Enhancement controls
        </Typography>
      </Alert>

      {/* Error State */}
      {error && (
        <Box sx={{ mb: 2 }}>
          <Alert severity="error" sx={{ mb: 1 }}>
            {error}
          </Alert>
          <Alert severity="info">
            <Typography variant="body2">
              Face detection is temporarily unavailable, but you can still use:
              <br />• Image viewer with zoom and pan
              <br />• Selection tools to mark regions
              <br />• Enhancement controls
            </Typography>
          </Alert>
        </Box>
      )}

      {/* Initialization State */}
      {isLoading && (
        <Alert severity="info" sx={{ mb: 2 }}>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
            <CircularProgress size={16} />
            Initializing face detection...
          </Box>
        </Alert>
      )}
      
      {!isInitialized && !isLoading && !error && (
        <Alert severity="warning" sx={{ mb: 2 }}>
          Face detection not initialized
        </Alert>
      )}

      {/* Controls */}
      <Box sx={{ mb: 2 }}>
        <FormControlLabel
          control={
            <Switch
              checked={autoDetect}
              onChange={(e) => setAutoDetect(e.target.checked)}
              disabled={!isInitialized}
            />
          }
          label="Auto-detect faces"
        />

        {!autoDetect && (
          <Button
            variant="outlined"
            size="small"
            onClick={handleRunDetection}
            disabled={!isInitialized || isLoading}
            sx={{ ml: 1 }}
          >
            Detect Faces
          </Button>
        )}
      </Box>

      {/* Settings Accordion */}
      <Accordion sx={{ mb: 2 }}>
        <AccordionSummary expandIcon={<ExpandMoreIcon />}>
          <TuneIcon fontSize="small" sx={{ mr: 1 }} />
          <Typography variant="body2">Detection Settings</Typography>
        </AccordionSummary>
        <AccordionDetails>
          <Box>
            <Typography variant="caption" gutterBottom>
              Minimum Confidence: {minConfidence}%
            </Typography>
            <Slider
              value={minConfidence}
              onChange={(_, value) => setMinConfidence(value as number)}
              min={10}
              max={95}
              step={5}
              size="small"
              disabled={isLoading}
            />
            
            <FormControlLabel
              control={
                <Switch
                  checked={showLowConfidence}
                  onChange={(e) => setShowLowConfidence(e.target.checked)}
                  size="small"
                />
              }
              label="Show low confidence faces"
              sx={{ mt: 1 }}
            />
          </Box>
        </AccordionDetails>
      </Accordion>

      {/* Face Analysis Summary */}
      {faceAnalysis && (
        <Box sx={{ mb: 2 }}>
          <Typography variant="body2" color="text.secondary" gutterBottom>
            Analysis Results:
          </Typography>
          <Box sx={{ display: 'flex', gap: 1, flexWrap: 'wrap' }}>
            <Chip 
              size="small" 
              label={`${faceAnalysis.faceCount} faces`} 
              color={faceAnalysis.faceCount > 0 ? 'success' : 'default'}
            />
            <Chip 
              size="small" 
              label={`${faceAnalysis.averageConfidence.toFixed(1)}% confidence`}
              color={faceAnalysis.averageConfidence > 70 ? 'success' : 'warning'}
            />
            <Chip 
              size="small" 
              label={`${faceAnalysis.faceAreaPercentage.toFixed(1)}% coverage`}
              variant="outlined"
            />
          </Box>
        </Box>
      )}

      {/* Detected Faces List */}
      {detectionResult && (
        <Box>
          <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', mb: 1 }}>
            <Typography variant="body2" color="text.secondary">
              Detected Faces ({filteredFaces.length})
            </Typography>
            
            {filteredFaces.length > 1 && onAutoSelectAll && (
              <Button
                size="small"
                variant="outlined"
                startIcon={<AutoIcon />}
                onClick={onAutoSelectAll}
              >
                Select All
              </Button>
            )}
          </Box>

          {filteredFaces.length === 0 ? (
            <Alert severity="info">
              {detectionResult.faces.length === 0 
                ? 'No faces detected in this image'
                : 'No faces match current confidence threshold'
              }
            </Alert>
          ) : (
            <List dense sx={{ maxHeight: 200, overflow: 'auto' }}>
              {filteredFaces.map((face, index) => (
                <ListItem key={index} disablePadding>
                  <ListItemButton
                    onClick={() => handleFaceClick(index)}
                    disabled={!onFaceSelect}
                  >
                    <VisibilityIcon fontSize="small" sx={{ mr: 1 }} />
                    <ListItemText
                      primary={`Face ${index + 1}`}
                      secondary={
                        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                          <Typography variant="caption">
                            {Math.round(face.bbox.width)}×{Math.round(face.bbox.height)}px
                          </Typography>
                          <Chip
                            size="small"
                            label={`${Math.round(face.confidence * 100)}%`}
                            color={face.confidence > 0.7 ? 'success' : face.confidence > 0.5 ? 'warning' : 'error'}
                            variant="outlined"
                          />
                        </Box>
                      }
                    />
                  </ListItemButton>
                </ListItem>
              ))}
            </List>
          )}
        </Box>
      )}
    </Paper>
  );
};

export default FaceDetectionPanel; 