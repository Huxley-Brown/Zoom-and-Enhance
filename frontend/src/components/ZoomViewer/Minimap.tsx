import React, { useRef, useEffect, useState } from 'react';
import { Box, Paper, Typography } from '@mui/material';

interface MinimapProps {
  imageUrl: string;
  currentZoom: number;
  canvasSize: { width: number; height: number };
  onNavigate?: (x: number, y: number) => void;
  className?: string;
}

const Minimap: React.FC<MinimapProps> = ({
  imageUrl,
  currentZoom,
  canvasSize,
  onNavigate,
  className,
}) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const [imageLoaded, setImageLoaded] = useState(false);
  const [, setImageDimensions] = useState({ width: 0, height: 0 });

  const MINIMAP_SIZE = 200;

  // Load and draw the image in the minimap
  useEffect(() => {
    if (!imageUrl || !canvasRef.current) return;

    const canvas = canvasRef.current;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const img = new Image();
    img.crossOrigin = 'anonymous';
    
    img.onload = () => {
      // Calculate scale to fit image in minimap
      const scale = Math.min(MINIMAP_SIZE / img.width, MINIMAP_SIZE / img.height);
      const scaledWidth = img.width * scale;
      const scaledHeight = img.height * scale;

      // Set canvas size
      canvas.width = scaledWidth;
      canvas.height = scaledHeight;

      // Clear and draw image
      ctx.clearRect(0, 0, scaledWidth, scaledHeight);
      ctx.drawImage(img, 0, 0, scaledWidth, scaledHeight);

      setImageDimensions({ width: scaledWidth, height: scaledHeight });
      setImageLoaded(true);
    };

    img.onerror = () => {
      console.error('Failed to load image in minimap');
      setImageLoaded(false);
    };

    img.src = imageUrl;
  }, [imageUrl]);

  // Draw viewport indicator
  useEffect(() => {
    if (!imageLoaded || !canvasRef.current) return;

    const canvas = canvasRef.current;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    // Redraw the image first
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);

      // Draw viewport indicator if zoomed in
      if (currentZoom > 1) {
        const viewportWidth = canvas.width / currentZoom;
        const viewportHeight = canvas.height / currentZoom;
        const x = (canvas.width - viewportWidth) / 2;
        const y = (canvas.height - viewportHeight) / 2;

        // Draw viewport rectangle
        ctx.strokeStyle = '#007bff';
        ctx.lineWidth = 2;
        ctx.strokeRect(x, y, viewportWidth, viewportHeight);

        // Fill with semi-transparent overlay
        ctx.fillStyle = 'rgba(0, 123, 255, 0.2)';
        ctx.fillRect(x, y, viewportWidth, viewportHeight);
      }
    };
    img.src = imageUrl || '';
  }, [imageLoaded, currentZoom, imageUrl]);

  // Handle clicks to navigate
  const handleClick = (event: React.MouseEvent<HTMLCanvasElement>) => {
    if (!onNavigate || !canvasRef.current || currentZoom <= 1) return;

    const canvas = canvasRef.current;
    const rect = canvas.getBoundingClientRect();
    const x = ((event.clientX - rect.left) / rect.width) * canvas.width;
    const y = ((event.clientY - rect.top) / rect.height) * canvas.height;

    // Convert minimap coordinates to main canvas coordinates
    const mainCanvasX = (x / canvas.width) * canvasSize.width;
    const mainCanvasY = (y / canvas.height) * canvasSize.height;

    onNavigate(mainCanvasX, mainCanvasY);
  };

  return (
    <Paper
      elevation={2}
      {...(className && { className })}
      sx={{
        position: 'absolute',
        top: 16,
        right: 16,
        p: 1,
        zIndex: 1000,
        backgroundColor: 'background.paper',
      }}
    >
      <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mb: 0.5 }}>
        Overview
      </Typography>
      
      <Box
        ref={containerRef}
        sx={{
          position: 'relative',
          cursor: currentZoom > 1 ? 'pointer' : 'default',
          border: '1px solid',
          borderColor: 'divider',
          borderRadius: 0.5,
          overflow: 'hidden',
        }}
      >
        {imageLoaded ? (
          <canvas
            ref={canvasRef}
            onClick={handleClick}
            style={{
              display: 'block',
              maxWidth: MINIMAP_SIZE,
              maxHeight: MINIMAP_SIZE,
            }}
          />
        ) : (
          <Box
            sx={{
              width: MINIMAP_SIZE,
              height: MINIMAP_SIZE,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              backgroundColor: 'grey.100',
            }}
          >
            <Typography variant="caption" color="text.secondary">
              Loading...
            </Typography>
          </Box>
        )}
      </Box>

      {currentZoom > 1 && (
        <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 0.5 }}>
          Click to navigate
        </Typography>
      )}
    </Paper>
  );
};

export default Minimap; 