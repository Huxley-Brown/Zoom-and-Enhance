import React, { useState } from 'react';
import {
  Box,
  Paper,
  Typography,
  FormControl,
  InputLabel,
  Select,
  MenuItem,
  Slider,
  Switch,
  FormControlLabel,
  Button,
  Chip,
  Divider,
  Alert,
  SelectChangeEvent,
} from '@mui/material';
import {
  AutoFixHigh as EnhanceIcon,
  Settings as SettingsIcon,
  Psychology as AIIcon,
  HighQuality as QualityIcon,
} from '@mui/icons-material';

// Types for enhancement settings
export interface EnhancementSettings {
  model: string;
  quality: 'low' | 'medium' | 'high' | 'ultra';
  strength: number;
  detailLevel: number;
  preserveOriginal: boolean;
  upscaleFactor: number;
  noiseReduction: boolean;
  sharpenEdges: boolean;
}

interface ToolsPanelProps {
  settings: EnhancementSettings;
  onSettingsChange: (settings: EnhancementSettings) => void;
  onEnhance: () => void;
  hasSelection: boolean;
  isProcessing?: boolean;
  className?: string;
}

const AI_MODELS = [
  { id: 'real-esrgan', name: 'Real-ESRGAN', description: 'Best for photos and realistic images' },
  { id: 'waifu2x', name: 'Waifu2x', description: 'Optimized for anime and artwork' },
  { id: 'esrgan', name: 'ESRGAN', description: 'General purpose enhancement' },
  { id: 'gfpgan', name: 'GFPGAN', description: 'Specialized for face restoration' },
];

const QUALITY_PRESETS = {
  low: { strength: 30, detailLevel: 40, upscaleFactor: 2 },
  medium: { strength: 50, detailLevel: 60, upscaleFactor: 2 },
  high: { strength: 70, detailLevel: 80, upscaleFactor: 4 },
  ultra: { strength: 90, detailLevel: 95, upscaleFactor: 4 },
};

const ToolsPanel: React.FC<ToolsPanelProps> = ({
  settings,
  onSettingsChange,
  onEnhance,
  hasSelection,
  isProcessing = false,
  className,
}) => {
  const [showAdvanced, setShowAdvanced] = useState(false);

  const handleModelChange = (event: SelectChangeEvent) => {
    onSettingsChange({
      ...settings,
      model: event.target.value,
    });
  };

  const handleQualityChange = (event: SelectChangeEvent) => {
    const quality = event.target.value as EnhancementSettings['quality'];
    const preset = QUALITY_PRESETS[quality];
    
    onSettingsChange({
      ...settings,
      quality,
      ...preset,
    });
  };

  const handleSliderChange = (property: keyof EnhancementSettings) => (
    _: Event,
    value: number | number[]
  ) => {
    onSettingsChange({
      ...settings,
      [property]: value as number,
    });
  };

  const handleSwitchChange = (property: keyof EnhancementSettings) => (
    event: React.ChangeEvent<HTMLInputElement>
  ) => {
    onSettingsChange({
      ...settings,
      [property]: event.target.checked,
    });
  };

  const selectedModel = AI_MODELS.find(model => model.id === settings.model);

  return (
    <Paper elevation={1} {...(className && { className })} sx={{ p: 2, height: '100%', display: 'flex', flexDirection: 'column' }}>
      {/* Header */}
      <Box sx={{ display: 'flex', alignItems: 'center', mb: 2 }}>
        <SettingsIcon color="primary" sx={{ mr: 1 }} />
        <Typography variant="h6">Enhancement Tools</Typography>
      </Box>

      {/* Status Alert */}
      {!hasSelection && (
        <Alert severity="info" sx={{ mb: 2 }}>
          Select a region on the image to enable enhancement
        </Alert>
      )}

      {/* AI Model Selection */}
      <Box sx={{ mb: 3 }}>
        <Box sx={{ display: 'flex', alignItems: 'center', mb: 1 }}>
          <AIIcon fontSize="small" sx={{ mr: 1 }} />
          <Typography variant="subtitle1">AI Model</Typography>
        </Box>
        
        <FormControl fullWidth size="small">
          <InputLabel>Choose AI Model</InputLabel>
          <Select
            value={settings.model}
            onChange={handleModelChange}
            disabled={isProcessing}
          >
            {AI_MODELS.map((model) => (
              <MenuItem key={model.id} value={model.id}>
                <Box>
                  <Typography variant="body2">{model.name}</Typography>
                  <Typography variant="caption" color="text.secondary">
                    {model.description}
                  </Typography>
                </Box>
              </MenuItem>
            ))}
          </Select>
        </FormControl>

        {selectedModel && (
          <Typography variant="caption" color="text.secondary" sx={{ mt: 0.5, display: 'block' }}>
            {selectedModel.description}
          </Typography>
        )}
      </Box>

      {/* Quality Presets */}
      <Box sx={{ mb: 3 }}>
        <Box sx={{ display: 'flex', alignItems: 'center', mb: 1 }}>
          <QualityIcon fontSize="small" sx={{ mr: 1 }} />
          <Typography variant="subtitle1">Quality Preset</Typography>
        </Box>
        
        <FormControl fullWidth size="small">
          <InputLabel>Quality Level</InputLabel>
          <Select
            value={settings.quality}
            onChange={handleQualityChange}
            disabled={isProcessing}
          >
            <MenuItem value="low">
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                Low Quality
                <Chip size="small" label="Fast" color="success" variant="outlined" />
              </Box>
            </MenuItem>
            <MenuItem value="medium">
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                Medium Quality
                <Chip size="small" label="Balanced" color="primary" variant="outlined" />
              </Box>
            </MenuItem>
            <MenuItem value="high">
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                High Quality
                <Chip size="small" label="Detailed" color="warning" variant="outlined" />
              </Box>
            </MenuItem>
            <MenuItem value="ultra">
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                Ultra Quality
                <Chip size="small" label="Premium" color="error" variant="outlined" />
              </Box>
            </MenuItem>
          </Select>
        </FormControl>
      </Box>

      {/* Basic Controls */}
      <Box sx={{ mb: 2 }}>
        <Typography variant="subtitle2" gutterBottom>
          Enhancement Strength
        </Typography>
        <Slider
          value={settings.strength}
          onChange={handleSliderChange('strength')}
          min={10}
          max={100}
          step={5}
          valueLabelDisplay="auto"
          valueLabelFormat={(value) => `${value}%`}
          disabled={isProcessing}
          sx={{ mb: 2 }}
        />

        <Typography variant="subtitle2" gutterBottom>
          Detail Level
        </Typography>
        <Slider
          value={settings.detailLevel}
          onChange={handleSliderChange('detailLevel')}
          min={20}
          max={100}
          step={5}
          valueLabelDisplay="auto"
          valueLabelFormat={(value) => `${value}%`}
          disabled={isProcessing}
        />
      </Box>

      {/* Advanced Controls Toggle */}
      <FormControlLabel
        control={
          <Switch
            checked={showAdvanced}
            onChange={(e) => setShowAdvanced(e.target.checked)}
            disabled={isProcessing}
          />
        }
        label="Advanced Settings"
        sx={{ mb: 1 }}
      />

      {/* Advanced Controls */}
      {showAdvanced && (
        <Box sx={{ mb: 2 }}>
          <Divider sx={{ mb: 2 }} />
          
          <Typography variant="subtitle2" gutterBottom>
            Upscale Factor
          </Typography>
          <Slider
            value={settings.upscaleFactor}
            onChange={handleSliderChange('upscaleFactor')}
            min={1}
            max={8}
            step={1}
            marks={[
              { value: 1, label: '1x' },
              { value: 2, label: '2x' },
              { value: 4, label: '4x' },
              { value: 8, label: '8x' },
            ]}
            valueLabelDisplay="auto"
            valueLabelFormat={(value) => `${value}x`}
            disabled={isProcessing}
            sx={{ mb: 2 }}
          />

          <FormControlLabel
            control={
              <Switch
                checked={settings.noiseReduction}
                onChange={handleSwitchChange('noiseReduction')}
                disabled={isProcessing}
              />
            }
            label="Noise Reduction"
            sx={{ display: 'block', mb: 1 }}
          />

          <FormControlLabel
            control={
              <Switch
                checked={settings.sharpenEdges}
                onChange={handleSwitchChange('sharpenEdges')}
                disabled={isProcessing}
              />
            }
            label="Sharpen Edges"
            sx={{ display: 'block', mb: 1 }}
          />

          <FormControlLabel
            control={
              <Switch
                checked={settings.preserveOriginal}
                onChange={handleSwitchChange('preserveOriginal')}
                disabled={isProcessing}
              />
            }
            label="Preserve Original"
            sx={{ display: 'block' }}
          />
        </Box>
      )}

      {/* Enhance Button */}
      <Box sx={{ mt: 'auto', pt: 2 }}>
        <Button
          variant="contained"
          color="primary"
          size="large"
          fullWidth
          onClick={onEnhance}
          disabled={!hasSelection || isProcessing}
          startIcon={<EnhanceIcon />}
        >
          {isProcessing ? 'Processing...' : 'Enhance Selected Region'}
        </Button>

        {hasSelection && (
          <Typography variant="caption" color="text.secondary" sx={{ mt: 1, display: 'block', textAlign: 'center' }}>
            Estimated time: {settings.quality === 'ultra' ? '2-4' : settings.quality === 'high' ? '1-2' : '30-60'} minutes
          </Typography>
        )}
      </Box>
    </Paper>
  );
};

export default ToolsPanel; 