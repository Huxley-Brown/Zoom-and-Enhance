import { useRef, useEffect, useState, useCallback, forwardRef, useImperativeHandle } from 'react';
import { Box, Button, ButtonGroup, Typography, Paper } from '@mui/material';
import { FabricCanvasManager, SelectionArea } from '../../utils/fabricCanvas';

interface ImageViewerProps {
  imageUrl?: string;
  onSelectionChange?: (selection: SelectionArea | null) => void;
  className?: string;
}

export interface ImageViewerRef {
  selectFaceRegion: (faceIndex: number, bbox: { x: number; y: number; width: number; height: number }) => void;
  highlightFaceRegions: (faces: Array<{ x: number; y: number; width: number; height: number; confidence?: number }>) => void;
  clearFaceHighlights: () => void;
  getCanvasManager: () => FabricCanvasManager | null;
}

const ImageViewer = forwardRef<ImageViewerRef, ImageViewerProps>(
  ({ imageUrl, onSelectionChange, className }, ref) => {
    const canvasRef = useRef<HTMLCanvasElement>(null);
    const containerRef = useRef<HTMLDivElement>(null);
    const canvasManagerRef = useRef<FabricCanvasManager | null>(null);
    
    const [imageLoaded, setImageLoaded] = useState(false);
    const [selectionMode, setSelectionMode] = useState(false);

    // Handle selection changes from canvas
    const handleSelectionChange = useCallback((selection: SelectionArea | null) => {
      if (onSelectionChange) {
        onSelectionChange(selection);
      }
    }, [onSelectionChange]);

    // Initialize canvas manager ONCE
    useEffect(() => {
      if (canvasRef.current && containerRef.current && !canvasManagerRef.current) {
        console.log('🎨 Initializing canvas manager (one time only)');
        canvasManagerRef.current = new FabricCanvasManager();
        canvasManagerRef.current.initializeCanvas(
          canvasRef.current,
          containerRef.current,
          {
            onSelectionChange: handleSelectionChange,
          }
        );
      }
    }, []); // No dependencies to prevent reinitialization

    // Load image when imageUrl changes
    useEffect(() => {
      if (imageUrl && canvasManagerRef.current) {
        console.log('🖼️ Loading new image:', imageUrl);
        setImageLoaded(false);
        canvasManagerRef.current
          .loadImage(imageUrl)
          .then(() => {
            setImageLoaded(true);
            console.log('✅ Image loaded successfully');
          })
          .catch((error) => {
            console.error('❌ Failed to load image:', error);
          });
      }
    }, [imageUrl]);

    // Selection tools
    const handleToggleSelection = () => {
      const newMode = !selectionMode;
      setSelectionMode(newMode);
      if (canvasManagerRef.current) {
        canvasManagerRef.current.setSelectionMode(newMode);
      }
      console.log('🎯 Selection mode:', newMode ? 'ON' : 'OFF');
    };

    const handleClearSelection = () => {
      if (canvasManagerRef.current) {
        console.log('🧹 Clearing selection (user clicked clear)');
        canvasManagerRef.current.clearSelection();
      }
    };

    // Expose methods via ref
    useImperativeHandle(ref, () => ({
      selectFaceRegion: (faceIndex: number, bbox: { x: number; y: number; width: number; height: number }) => {
        if (canvasManagerRef.current) {
          canvasManagerRef.current.selectFaceRegion(faceIndex, bbox);
        }
      },
      highlightFaceRegions: (faces: Array<{ x: number; y: number; width: number; height: number; confidence?: number }>) => {
        if (canvasManagerRef.current) {
          canvasManagerRef.current.highlightFaceRegions(faces);
        }
      },
      clearFaceHighlights: () => {
        if (canvasManagerRef.current) {
          canvasManagerRef.current.clearFaceHighlights();
        }
      },
      getCanvasManager: () => canvasManagerRef.current,
    }), []);

    return (
      <Box className={className} sx={{ width: '100%', height: '100%' }}>
        {/* Controls */}
        <Paper sx={{ p: 2, mb: 2 }}>
          <Typography variant="h6" gutterBottom>
            Image Viewer - Debug Mode
          </Typography>
          
          <ButtonGroup variant="outlined" sx={{ mb: 2 }}>
            <Button 
              onClick={handleToggleSelection}
              color={selectionMode ? "primary" : "inherit"}
              variant={selectionMode ? "contained" : "outlined"}
            >
              {selectionMode ? "Selection ON" : "Select"}
            </Button>
            <Button onClick={handleClearSelection}>
              Clear
            </Button>
          </ButtonGroup>

          <Typography variant="body2" color="text.secondary">
            • Hold Alt + Drag to pan
            • Click "Select" then draw rectangles  
            • Watch console for debugging info
          </Typography>
        </Paper>

        {/* Canvas Container */}
        <Box
          ref={containerRef}
          sx={{
            width: '100%',
            height: 600,
            border: '1px solid #ccc',
            borderRadius: 1,
            overflow: 'hidden',
            position: 'relative',
            backgroundColor: '#f8f9fa'
          }}
        >
          <canvas
            ref={canvasRef}
            style={{
              display: 'block',
              width: '100%',
              height: '100%'
            }}
          />
          
          {!imageLoaded && imageUrl && (
            <Box
              sx={{
                position: 'absolute',
                top: '50%',
                left: '50%',
                transform: 'translate(-50%, -50%)',
                textAlign: 'center'
              }}
            >
              <Typography>Loading image...</Typography>
            </Box>
          )}
        </Box>
      </Box>
    );
  }
);

ImageViewer.displayName = 'ImageViewer';

export default ImageViewer; 