import React, { useState, useEffect } from 'react';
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
  CircularProgress,
  LinearProgress,
} from '@mui/material';
import {
  AutoFixHigh as EnhanceIcon,
  Settings as SettingsIcon,
  Psychology as AIIcon,
  HighQuality as QualityIcon,
  CheckCircle as CheckIcon,
  Error as ErrorIcon,
  Cancel as CancelIcon,
} from '@mui/icons-material';
import { apiClient } from '../../services/apiClient';

// Types for enhancement settings
export interface EnhancementSettings {
  model: string;
  enhancementType: 'super-resolution' | 'face-enhancement' | 'hybrid';
  quality: 'low' | 'medium' | 'high';
  scale: number;
  fidelity: number;
}

interface EnhancementJob {
  jobId: string;
  status: 'pending' | 'processing' | 'completed' | 'failed' | 'cancelled';
  progress?: number;
  error?: string;
  resultUrl?: string;
  predictionId?: string;
  imageId?: string;
}

interface ToolsPanelProps {
  settings: EnhancementSettings;
  onSettingsChange: (settings: EnhancementSettings) => void;
  hasSelection: boolean;
  selection?: { x: number; y: number; width: number; height: number } | null;
  selectedFileId?: string;
  isProcessing?: boolean;
  className?: string;
  onEnhancementComplete?: (result: any) => void;
  onPreviewResult?: (url: string) => void;
  faceBoxes?: Array<{ x: number; y: number; width: number; height: number }>;
}

// Updated AI models to match backend
const AI_MODELS = [
  { 
    id: 'real-esrgan', 
    name: 'Real-ESRGAN', 
    description: 'High-quality super-resolution for photos',
    type: 'super-resolution' as const,
    estimatedTime: 30
  },
  { 
    id: 'codeformer', 
    name: 'CodeFormer', 
    description: 'AI-powered face restoration and enhancement',
    type: 'face-enhancement' as const,
    estimatedTime: 45
  },
  { 
    id: 'gfpgan', 
    name: 'GFPGAN', 
    description: 'Generative face restoration',
    type: 'face-enhancement' as const,
    estimatedTime: 35
  },
];

const QUALITY_PRESETS = {
  low: { scale: 2, fidelity: 0.3 },
  medium: { scale: 2, fidelity: 0.5 },
  high: { scale: 4, fidelity: 0.8 },
};

const ToolsPanel: React.FC<ToolsPanelProps> = ({
  settings,
  onSettingsChange,
  hasSelection,
  selection,
  selectedFileId,
  isProcessing = false,
  className,
  onEnhancementComplete,
  onPreviewResult,
  faceBoxes,
}) => {
  const [showAdvanced, setShowAdvanced] = useState(false);
  const [availableModels, setAvailableModels] = useState(AI_MODELS);
  const [loadingModels, setLoadingModels] = useState(false);
  const [currentJob, setCurrentJob] = useState<EnhancementJob | null>(null);
  const [jobProgress, setJobProgress] = useState(0);
  const [history, setHistory] = useState<Array<{ id: string; url: string; completedAt?: string }>>([]); // used to populate History tab in parent via onEnhancementComplete

  // Load available models from backend
  useEffect(() => {
    const loadModels = async () => {
      try {
        setLoadingModels(true);
        const response = await apiClient.getAvailableModels();
        
        if (response.success && response.data) {
          const backendModels = response.data.data.models;
          
          // Map backend models to our UI format
          const mappedModels = backendModels.map((model: any) => ({
            id: model.id,
            name: model.name,
            description: model.description,
            type: model.type,
            estimatedTime: model.estimatedTime,
          }));
          
          setAvailableModels(mappedModels);
          console.log('📊 Available AI models loaded:', mappedModels);
        }
      } catch (error) {
        console.error('❌ Failed to load AI models:', error);
        // Keep using default models as fallback
      } finally {
        setLoadingModels(false);
      }
    };

    loadModels();
  }, []);

  // Load enhancement history for selected file
  useEffect(() => {
    let cancelled = false;
    const loadHistory = async () => {
      if (!selectedFileId) {
        setHistory([]);
        return;
      }
      try {
        const meta = await apiClient.getFileMetadata(selectedFileId);
        if (!cancelled && meta.success && (meta.data as any)?.data?.processingResults) {
          const results = (meta.data as any).data.processingResults
            .filter((r: any) => r.type === 'enhance' && r.status === 'completed' && r.resultPath)
            .map((r: any) => ({ id: r.id, url: r.resultPath as string, completedAt: r.completedAt }))
            .sort((a: any, b: any) => new Date(b.completedAt || 0).getTime() - new Date(a.completedAt || 0).getTime());
          setHistory(results);
        }
      } catch {
        // ignore history load errors
      }
    };
    loadHistory();
    return () => { cancelled = true; };
  }, [selectedFileId]);

  // Poll job status if there's an active job
  useEffect(() => {
    if (!currentJob || currentJob.status === 'completed' || currentJob.status === 'failed' || currentJob.status === 'cancelled') {
      return;
    }

    const pollInterval = setInterval(async () => {
      try {
        const response = await apiClient.getEnhancementStatus(
          currentJob.jobId,
          currentJob.imageId || selectedFileId
        );
        
        if (response.success && response.data) {
          const status = response.data.data;
          
          setCurrentJob(prev => prev ? {
            ...prev,
            status: status.status,
            progress: status.progress || 0,
            error: status.error,
            resultUrl: status.resultUrl,
          } : null);

          // Update progress
          if (status.progress) {
            setJobProgress(status.progress);
          }

                      // Job completed
             if (status.status === 'completed' || status.status === 'failed' || status.status === 'cancelled') {
              clearInterval(pollInterval);
              
              if (status.status === 'completed') {
                 console.log('✅ Enhancement completed:', status);
                onEnhancementComplete?.(status);
                if (status.resultUrl) {
                  setHistory(prev => [{ id: currentJob.jobId, url: status.resultUrl, completedAt: new Date().toISOString() }, ...prev]);
                }
              } else {
                console.log('❌ Enhancement failed:', status);
              }
            }
        }
      } catch (error) {
        console.error('❌ Failed to poll job status:', error);
        clearInterval(pollInterval);
      }
    }, 2000); // Poll every 2 seconds

    return () => clearInterval(pollInterval);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentJob]);

  const handleModelChange = (event: SelectChangeEvent) => {
    const modelId = event.target.value;
    const model = availableModels.find(m => m.id === modelId);
    
    onSettingsChange({
      ...settings,
      model: modelId,
      enhancementType: model?.type || 'super-resolution',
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

  const handleStartEnhancement = async () => {
    if (!selectedFileId) {
      console.error('❌ No file selected for enhancement');
      return;
    }

    try {
      console.log('🚀 Starting enhancement with settings:', settings, 'selection:', selection);

      // If selection exists, crop first and use cropped image id
      let imageIdForEnhancement = selectedFileId;
      if (selection && hasSelection) {
        try {
          const cropResp = await apiClient.cropImage({
            imageId: selectedFileId,
            selection: {
              x: Math.round(selection.x),
              y: Math.round(selection.y),
              width: Math.round(selection.width),
              height: Math.round(selection.height),
            }
          });
          if (cropResp.success && cropResp.data) {
            // API returns { data: { croppedImageId, ... } }
            imageIdForEnhancement = (cropResp.data as any).data.croppedImageId || imageIdForEnhancement;
            console.log('✂️ Using cropped image for enhancement:', imageIdForEnhancement);
          }
        } catch (e) {
          console.warn('Crop failed; proceeding with full image', e);
        }
      }

      const response = await apiClient.startEnhancement({
        imageId: imageIdForEnhancement,
        enhancementType: settings.enhancementType,
        model: settings.model,
        options: {
          scale: settings.scale,
          fidelity: settings.fidelity,
          quality: settings.quality,
        },
        faceBoxes: settings.enhancementType === 'hybrid' && faceBoxes ? faceBoxes : [],
      });

      if (response.success && response.data) {
        const jobData = response.data.data;
        
        setCurrentJob({
          jobId: jobData.jobId,
          status: jobData.status,
          predictionId: jobData.predictionId,
          imageId: imageIdForEnhancement,
        });

        setJobProgress(0);
        console.log('📤 Enhancement job started:', jobData);
      } else {
        throw new Error(response.error?.message || 'Failed to start enhancement');
      }
    } catch (error) {
      console.error('❌ Enhancement failed:', error);
      setCurrentJob({
        jobId: 'error',
        status: 'failed',
        error: error instanceof Error ? error.message : 'Enhancement failed',
      });
    }
  };

  const handleCancelEnhancement = async () => {
    if (!currentJob || !currentJob.jobId) return;

    try {
      await apiClient.cancelEnhancement(currentJob.jobId);
      setCurrentJob(prev => prev ? { ...prev, status: 'cancelled' } : null);
      console.log('🛑 Enhancement cancelled');
    } catch (error) {
      console.error('❌ Failed to cancel enhancement:', error);
    }
  };

  const selectedModel = availableModels.find(model => model.id === settings.model);
  const isJobActive = Boolean(currentJob && ['pending', 'processing'].includes(currentJob.status));

  return (
    <Paper elevation={1} {...(className && { className })} sx={{ p: 2, height: '100%', display: 'flex', flexDirection: 'column' }}>
      {/* Header */}
      <Box sx={{ display: 'flex', alignItems: 'center', mb: 2 }}>
        <SettingsIcon color="primary" sx={{ mr: 1 }} />
        <Typography variant="h6">AI Enhancement</Typography>
      </Box>

      {/* Job Status */}
      {currentJob && (
        <Box sx={{ mb: 2 }}>
          {currentJob.status === 'pending' && (
            <Alert severity="info" sx={{ mb: 1 }}>
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                <CircularProgress size={16} />
                Enhancement queued...
              </Box>
            </Alert>
          )}
          
          {currentJob.status === 'processing' && (
            <Alert severity="info" sx={{ mb: 1 }}>
              <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', width: '100%' }}>
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                  <CircularProgress size={16} />
                  Processing...
                </Box>
                <Button 
                  size="small" 
                  color="inherit" 
                  onClick={handleCancelEnhancement}
                  startIcon={<CancelIcon />}
                >
                  Cancel
                </Button>
              </Box>
              {jobProgress > 0 && (
                <LinearProgress 
                  variant="determinate" 
                  value={jobProgress} 
                  sx={{ mt: 1 }} 
                />
              )}
            </Alert>
          )}
          
          {currentJob.status === 'completed' && (
            <Alert severity="success" sx={{ mb: 1 }}>
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                <CheckIcon />
                Enhancement completed successfully!
              </Box>
            </Alert>
          )}
          
          {currentJob.status === 'failed' && (
            <Alert severity="error" sx={{ mb: 1 }}>
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                <ErrorIcon />
                {currentJob.error || 'Enhancement failed'}
              </Box>
            </Alert>
          )}
          
          {currentJob.status === 'cancelled' && (
            <Alert severity="warning" sx={{ mb: 1 }}>
              Enhancement was cancelled
            </Alert>
          )}
        </Box>
      )}

      {/* Status Alert */}
      {!hasSelection && !selectedFileId && (
        <Alert severity="info" sx={{ mb: 2 }}>
          Upload an image to enable AI enhancement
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
            disabled={isProcessing || loadingModels}
          >
            {availableModels.map((model) => (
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
            Estimated time: {selectedModel.estimatedTime} minutes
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
            disabled={isProcessing || loadingModels}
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
          </Select>
        </FormControl>
      </Box>

      {/* Basic Controls */}
      <Box sx={{ mb: 2 }}>
        <Typography variant="subtitle2" gutterBottom>
          Enhancement Strength
        </Typography>
        <Slider
          value={settings.fidelity}
          onChange={handleSliderChange('fidelity')}
          min={0.1}
          max={1}
          step={0.05}
          valueLabelDisplay="auto"
          valueLabelFormat={(value) => `${value * 100}%`}
          disabled={isProcessing || loadingModels}
          sx={{ mb: 2 }}
        />

        <Typography variant="subtitle2" gutterBottom>
          Upscale Factor
        </Typography>
        <Slider
          value={settings.scale}
          onChange={handleSliderChange('scale')}
          min={1}
          max={4}
          step={1}
          marks={[
            { value: 1, label: '1x' },
            { value: 2, label: '2x' },
            { value: 4, label: '4x' },
          ]}
          valueLabelDisplay="auto"
          valueLabelFormat={(value) => `${value}x`}
          disabled={isProcessing || loadingModels}
        />
      </Box>

      {/* Advanced Controls Toggle */}
      <FormControlLabel
        control={
          <Switch
            checked={showAdvanced}
            onChange={(e) => setShowAdvanced(e.target.checked)}
            disabled={isProcessing || loadingModels}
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
            value={settings.scale}
            onChange={handleSliderChange('scale')}
            min={1}
            max={4}
            step={1}
            marks={[
              { value: 1, label: '1x' },
              { value: 2, label: '2x' },
              { value: 4, label: '4x' },
            ]}
            valueLabelDisplay="auto"
            valueLabelFormat={(value) => `${value}x`}
            disabled={isProcessing || loadingModels}
            sx={{ mb: 2 }}
          />

          <Typography variant="body2" color="text.secondary">
            Advanced settings will be available in future versions
          </Typography>
        </Box>
      )}

      {/* Enhance Button */}
      <Box sx={{ mt: 'auto', pt: 2 }}>
        <Button
          variant="contained"
          color="primary"
          size="large"
          fullWidth
          onClick={handleStartEnhancement}
          disabled={!selectedFileId || isProcessing || loadingModels || isJobActive}
          startIcon={isJobActive ? <CircularProgress size={20} color="inherit" /> : <EnhanceIcon />}
        >
          {isJobActive ? 'Processing...' : selectedFileId ? 'Start AI Enhancement' : 'Select an Image'}
        </Button>

        {selectedFileId && selectedModel && !isJobActive && (
          <Typography variant="caption" color="text.secondary" sx={{ mt: 1, display: 'block', textAlign: 'center' }}>
            ⏱️ Estimated time: ~{selectedModel.estimatedTime} minutes
          </Typography>
        )}

        {currentJob && currentJob.status === 'completed' && currentJob.resultUrl && (
          <Button
            variant="outlined"
            size="small"
            fullWidth
            sx={{ mt: 1 }}
            onClick={() => window.open(currentJob.resultUrl, '_blank')}
          >
            🎉 View Enhanced Image
          </Button>
        )}

        {/* History */}
        {/* History moved to History tab next to the viewer */}
      </Box>
    </Paper>
  );
};

export default ToolsPanel; 