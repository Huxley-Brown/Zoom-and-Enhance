import { useRef, useEffect, useState, useCallback, forwardRef, useImperativeHandle } from 'react';
import { Box, Button, ButtonGroup, Typography, Paper, Alert, CircularProgress, Chip } from '@mui/material';
import { FabricCanvasManager, SelectionArea } from '../../utils/fabricCanvas';
import { apiClient } from '../../services/apiClient';

interface FileMetadata {
  fileId: string;
  filename: string;
  originalName: string;
  size: number;
  dimensions?: {
    width: number;
    height: number;
  };
  format?: string;
  uploadedAt: string;
  urls: {
    view: string;
    thumbnail: string;
    download: string;
  };
}

interface ImageViewerProps {
  imageUrl?: string; // Direct URL (legacy support)
  fileId?: string; // Backend file ID (preferred)
  fileMetadata?: FileMetadata; // Pre-loaded metadata
  enhancedImageUrl?: string | undefined; // Enhanced result URL for inline preview
  onSelectionChange?: (selection: SelectionArea | null) => void;
  onFileMetadataLoaded?: (metadata: FileMetadata) => void;
  className?: string;
  showThumbnail?: boolean; // Use thumbnail instead of full image
  showMetadata?: boolean; // Show file information panel
}

export interface ImageViewerRef {
  selectFaceRegion: (faceIndex: number, bbox: { x: number; y: number; width: number; height: number }) => void;
  highlightFaceRegions: (faces: Array<{ x: number; y: number; width: number; height: number; confidence?: number }>) => void;
  clearFaceHighlights: () => void;
  getCanvasManager: () => FabricCanvasManager | null;
  getCurrentFileId: () => string | null;
  refreshImage: () => void;
}

const ImageViewer = forwardRef<ImageViewerRef, ImageViewerProps>(
  ({ 
    imageUrl, 
    fileId, 
    fileMetadata: initialMetadata,
    onSelectionChange, 
    onFileMetadataLoaded,
    className,
    showThumbnail = false,
    showMetadata = true,
    enhancedImageUrl,
  }, ref) => {
    const canvasRef = useRef<HTMLCanvasElement>(null);
    const containerRef = useRef<HTMLDivElement>(null);
    const canvasManagerRef = useRef<FabricCanvasManager | null>(null);
    
    const [imageLoaded, setImageLoaded] = useState(false);
    const [selectionMode, setSelectionMode] = useState(false);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [fileMetadata, setFileMetadata] = useState<FileMetadata | null>(initialMetadata || null);
    const [currentImageUrl, setCurrentImageUrl] = useState<string | null>(null);
    const [originalImageUrl, setOriginalImageUrl] = useState<string | null>(null);
    const lastMetaLoadIdRef = useRef<string | null>(null);
    const isMetaLoadingRef = useRef<boolean>(false);
    const lastMetaLoadTsRef = useRef<number>(0);
    const [showEnhanced, setShowEnhanced] = useState(false);
    const [hasSelection, setHasSelection] = useState(false);

    // Handle selection changes from canvas
    const handleSelectionChange = useCallback((selection: SelectionArea | null) => {
      setHasSelection(!!selection);
      onSelectionChange?.(selection);
    }, [onSelectionChange]);

    // Load file metadata from backend
    const loadFileMetadata = useCallback(async (id: string) => {
      if (!id) return;
      if (isMetaLoadingRef.current && lastMetaLoadIdRef.current === id) {
        return;
      }
      // Cooldown to prevent rapid successive calls for same id
      if (lastMetaLoadIdRef.current === id) {
        // If we just loaded this id very recently, skip
        // Attach a timestamp to the ref using a simple tuple
        const stampRef = (loadFileMetadata as any)._lastStamp as { id: string; ts: number } | undefined;
        const now = Date.now();
        if (stampRef && stampRef.id === id && now - stampRef.ts < 1000) {
          return;
        }
        (loadFileMetadata as any)._lastStamp = { id, ts: now };
      } else {
        (loadFileMetadata as any)._lastStamp = { id, ts: Date.now() };
      }
      
      try {
        isMetaLoadingRef.current = true;
        lastMetaLoadIdRef.current = id;
        setLoading(true);
        setError(null);
        
        const response = await apiClient.getFileMetadata(id);
        
        if (response.success && response.data) {
          const metadata = response.data.data as FileMetadata;
          setFileMetadata(metadata);
          onFileMetadataLoaded?.(metadata);
          
          // Set the appropriate image URL
          const imageUrlToUse = showThumbnail 
            ? await apiClient.getFileThumbnail(id)
            : await apiClient.getFile(id);
          
          setOriginalImageUrl(imageUrlToUse);
          setCurrentImageUrl(imageUrlToUse);
          
          console.log('📊 File metadata loaded:', metadata);
        } else {
          throw new Error(response.error?.message || 'Failed to load file metadata');
        }
      } catch (err) {
        const errorMessage = err instanceof Error ? err.message : 'Failed to load file';
        setError(errorMessage);
        console.error('❌ Failed to load file metadata:', err);
      } finally {
        setLoading(false);
        isMetaLoadingRef.current = false;
      }
    }, [showThumbnail, onFileMetadataLoaded]);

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
    // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []); // No dependencies to prevent reinitialization

    // Load file when fileId changes
    useEffect(() => {
      if (fileId) {
        // Only load when fileId changes and respect a short cooldown
        const now = Date.now();
        if (lastMetaLoadIdRef.current !== fileId || now - lastMetaLoadTsRef.current > 2000) {
          lastMetaLoadIdRef.current = fileId;
          lastMetaLoadTsRef.current = now;
          loadFileMetadata(fileId);
        }
      } else if (imageUrl) {
        // Fallback to direct URL (legacy support)
        setCurrentImageUrl(imageUrl);
        setFileMetadata(null);
      } else {
        setCurrentImageUrl(null);
        setFileMetadata(null);
      }
    }, [fileId, imageUrl, loadFileMetadata]);

    // Toggle between original and enhanced without re-fetching metadata
    useEffect(() => {
      if (showEnhanced && enhancedImageUrl) {
        setCurrentImageUrl(enhancedImageUrl);
      } else if (!showEnhanced && originalImageUrl) {
        setCurrentImageUrl(originalImageUrl);
      } else if (!showEnhanced && imageUrl && !fileId) {
        setCurrentImageUrl(imageUrl);
      }
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [showEnhanced, enhancedImageUrl, originalImageUrl]);

    // Load image when currentImageUrl changes
    useEffect(() => {
      if (currentImageUrl && canvasManagerRef.current) {
        console.log('🖼️ Loading new image:', currentImageUrl);
        setImageLoaded(false);
        setError(null);
        
        canvasManagerRef.current
          .loadImage(currentImageUrl)
          .then(() => {
            setImageLoaded(true);
            console.log('✅ Image loaded successfully');
          })
          .catch((error) => {
            const errorMessage = 'Failed to load image';
            setError(errorMessage);
            console.error('❌ Failed to load image:', error);
          });
      }
    }, [currentImageUrl]);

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

    const refreshImage = useCallback(() => {
      if (fileId) {
        loadFileMetadata(fileId);
      }
    }, [fileId, loadFileMetadata]);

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
      getCurrentFileId: () => fileId || null,
      refreshImage,
    }), [fileId, refreshImage]);

    return (
      <Box className={className} sx={{ width: '100%', height: '100%' }}>
        {/* File Metadata Panel */}
        {showMetadata && fileMetadata && (
          <Paper sx={{ p: 2, mb: 2 }}>
            <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', mb: 2 }}>
              <Typography variant="h6" noWrap>
                {fileMetadata.originalName}
              </Typography>
              <Box sx={{ display: 'flex', gap: 1 }}>
                <Chip 
                  label={`${(fileMetadata.size / 1024 / 1024).toFixed(1)} MB`} 
                  size="small" 
                  variant="outlined" 
                />
                {fileMetadata.format && (
                  <Chip 
                    label={fileMetadata.format.toUpperCase()} 
                    size="small" 
                    color="primary" 
                    variant="outlined" 
                  />
                )}
                {fileMetadata.dimensions && (
                  <Chip 
                    label={`${fileMetadata.dimensions.width}×${fileMetadata.dimensions.height}`} 
                    size="small" 
                    variant="outlined" 
                  />
                )}
              </Box>
            </Box>
          </Paper>
        )}

        {/* Controls */}
        <Paper sx={{ p: 2, mb: 2 }}>
          <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', mb: 2 }}>
            <Typography variant="h6">
              Image Viewer
            </Typography>
            <Box sx={{ display: 'flex', gap: 1, alignItems: 'center' }}>
              <Button
                size="small"
                variant={showEnhanced ? 'outlined' : 'contained'}
                onClick={() => setShowEnhanced(false)}
                disabled={!currentImageUrl}
              >
                Original
              </Button>
              <Button
                size="small"
                variant={showEnhanced ? 'contained' : 'outlined'}
                onClick={() => setShowEnhanced(true)}
                disabled={!enhancedImageUrl}
              >
                Enhanced
              </Button>
            </Box>
            {fileId && (
              <Button 
                size="small" 
                onClick={refreshImage}
                disabled={loading}
              >
                Refresh
              </Button>
            )}
          </Box>
          
          <ButtonGroup variant="outlined" sx={{ mb: 2 }}>
            <Button 
              onClick={handleToggleSelection}
              color={selectionMode ? "primary" : "inherit"}
              variant={selectionMode ? "contained" : "outlined"}
              disabled={!imageLoaded}
            >
              {selectionMode ? "Selection ON" : "Select"}
            </Button>
            <Button 
              onClick={handleClearSelection}
              disabled={!imageLoaded}
            >
              Clear
            </Button>
            <Button
              onClick={() => canvasManagerRef.current?.zoomToCurrentSelection(0.15)}
              disabled={!imageLoaded || !hasSelection}
            >
              Zoom to Selection
            </Button>
          </ButtonGroup>

          <Typography variant="body2" color="text.secondary">
            • Hold Alt + Drag to pan • Click "Select" then draw rectangles
          </Typography>
        </Paper>

        {/* Error Display */}
        {error && (
          <Alert severity="error" sx={{ mb: 2 }}>
            {error}
            {fileId && (
              <Button 
                color="inherit" 
                size="small" 
                onClick={refreshImage}
                sx={{ ml: 1 }}
              >
                Retry
              </Button>
            )}
          </Alert>
        )}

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
          
          {/* Loading State */}
          {(loading || (!imageLoaded && currentImageUrl)) && (
            <Box
              sx={{
                position: 'absolute',
                top: '50%',
                left: '50%',
                transform: 'translate(-50%, -50%)',
                textAlign: 'center'
              }}
            >
              <CircularProgress size={40} sx={{ mb: 2 }} />
              <Typography variant="body2">
                {loading ? 'Loading file metadata...' : 'Loading image...'}
              </Typography>
            </Box>
          )}

          {/* No Image State */}
          {!currentImageUrl && !loading && !error && (
            <Box
              sx={{
                position: 'absolute',
                top: '50%',
                left: '50%',
                transform: 'translate(-50%, -50%)',
                textAlign: 'center',
                color: 'text.secondary'
              }}
            >
              <Typography variant="h6" gutterBottom>
                No Image Selected
              </Typography>
              <Typography variant="body2">
                Upload an image to get started
              </Typography>
            </Box>
          )}
        </Box>

        {/* Image Actions */}
        {imageLoaded && fileMetadata && (
          <Box sx={{ mt: 2, display: 'flex', gap: 1, justifyContent: 'center' }}>
            <Button 
              variant="outlined" 
              size="small"
              onClick={() => {
                window.open(fileMetadata.urls.view, '_blank');
              }}
            >
              View Full Size
            </Button>
            <Button 
              variant="outlined" 
              size="small"
              onClick={async () => {
                try {
                  await apiClient.downloadFileById(fileMetadata.fileId, fileMetadata.originalName);
                } catch (error) {
                  console.error('Download failed:', error);
                }
              }}
            >
              Download
            </Button>
          </Box>
        )}
      </Box>
    );
  }
);

ImageViewer.displayName = 'ImageViewer';

export default ImageViewer; 