import React from 'react';
import {
  Box,
  Button,
  ButtonGroup,
  Typography,
  Paper,
  Chip,
  IconButton,
  Tooltip,
} from '@mui/material';
import {
  CropFree as SelectIcon,
  Clear as ClearIcon,
  PanTool as PanIcon,
  Info as InfoIcon,
} from '@mui/icons-material';
import { SelectionArea } from '../../utils/fabricCanvas';

interface SelectionToolbarProps {
  selectionMode: boolean;
  onToggleSelectionMode: (enabled: boolean) => void;
  onClearSelection: () => void;
  currentSelection: SelectionArea | null;
  disabled?: boolean;
}

const SelectionToolbar: React.FC<SelectionToolbarProps> = ({
  selectionMode,
  onToggleSelectionMode,
  onClearSelection,
  currentSelection,
  disabled = false,
}) => {
  return (
    <Paper 
      elevation={1} 
      sx={{ 
        p: 1, 
        mb: 1, 
        display: 'flex', 
        alignItems: 'center', 
        gap: 2,
        flexWrap: 'wrap'
      }}
    >
      {/* Mode Toggle */}
      <ButtonGroup size="small" variant="outlined" disabled={disabled}>
        <Tooltip title="Pan Mode (Alt + Drag)">
          <Button
            onClick={() => onToggleSelectionMode(false)}
            variant={!selectionMode ? 'contained' : 'outlined'}
            startIcon={<PanIcon />}
          >
            Pan
          </Button>
        </Tooltip>
        <Tooltip title="Selection Mode (Click + Drag)">
          <Button
            onClick={() => onToggleSelectionMode(true)}
            variant={selectionMode ? 'contained' : 'outlined'}
            startIcon={<SelectIcon />}
          >
            Select
          </Button>
        </Tooltip>
      </ButtonGroup>

      {/* Clear Selection */}
      {currentSelection && (
        <Tooltip title="Clear Selection">
          <IconButton
            onClick={onClearSelection}
            color="error"
            size="small"
            disabled={disabled}
          >
            <ClearIcon />
          </IconButton>
        </Tooltip>
      )}

      {/* Selection Info */}
      {currentSelection ? (
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
          <InfoIcon color="primary" fontSize="small" />
          <Typography variant="caption" color="text.secondary">
            Selection:
          </Typography>
          <Chip
            size="small"
            label={`${Math.round(currentSelection.width)} × ${Math.round(currentSelection.height)}`}
            variant="outlined"
          />
          <Typography variant="caption" color="text.secondary">
            at ({Math.round(currentSelection.x)}, {Math.round(currentSelection.y)})
          </Typography>
        </Box>
      ) : selectionMode ? (
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
          <InfoIcon color="action" fontSize="small" />
          <Typography variant="caption" color="text.secondary">
            Click and drag to select a region
          </Typography>
        </Box>
      ) : (
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
          <InfoIcon color="action" fontSize="small" />
          <Typography variant="caption" color="text.secondary">
            Hold Alt + Drag to pan • Use mouse wheel to zoom
          </Typography>
        </Box>
      )}

      {/* Enhance Button */}
      {currentSelection && (
        <Box sx={{ ml: 'auto' }}>
          <Button
            variant="contained"
            color="primary"
            size="small"
            disabled={disabled}
            onClick={() => {
              console.log('🚀 Enhance selected region:', currentSelection);
              // TODO: Connect to actual enhancement API
            }}
          >
            Enhance Selection
          </Button>
        </Box>
      )}
    </Paper>
  );
};

export default SelectionToolbar; 