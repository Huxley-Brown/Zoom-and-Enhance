# Material-UI (MUI): React Component Library

> **Comprehensive guide to Material-UI for the "Zoom and Enhance" application**
> 
> **Focus**: UI components, file upload, forms, layout, and responsive design

## 📚 Overview

Material-UI (MUI) is a comprehensive React component library that implements Google's Material Design. For our "zoom and enhance" application, MUI provides:

- **File Upload Components**: Styled file input and upload buttons
- **Form Controls**: Input fields, validation, and form handling
- **Layout Components**: Grid system, containers, and responsive design
- **Feedback Components**: Progress indicators, snackbars, and dialogs
- **Navigation**: App bars, menus, and button components

## 🚀 Installation and Setup

### Installation
```bash
npm install @mui/material @emotion/react @emotion/styled
# For icons
npm install @mui/icons-material
# For styled components (optional)
npm install @mui/styled-engine-sc styled-components
```

### Basic Setup
```jsx
import React from 'react';
import { ThemeProvider, createTheme } from '@mui/material/styles';
import CssBaseline from '@mui/material/CssBaseline';

const theme = createTheme({
  palette: {
    mode: 'light',
    primary: {
      main: '#1976d2',
    },
    secondary: {
      main: '#dc004e',
    },
  },
});

function App() {
  return (
    <ThemeProvider theme={theme}>
      <CssBaseline />
      {/* Your app components */}
    </ThemeProvider>
  );
}

export default App;
```

## 📁 File Upload Components

### Basic File Upload Button
```jsx
import React, { useState } from 'react';
import { Button, Typography, Box } from '@mui/material';
import { CloudUpload } from '@mui/icons-material';

function FileUploadButton({ onFileSelect, accept = "image/*" }) {
  const [selectedFile, setSelectedFile] = useState(null);

  const handleFileChange = (event) => {
    const file = event.target.files[0];
    if (file) {
      setSelectedFile(file);
      onFileSelect(file);
    }
  };

  return (
    <Box>
      <Button
        component="label"
        variant="contained"
        startIcon={<CloudUpload />}
        sx={{ mb: 2 }}
      >
        Upload Image
        <input
          type="file"
          hidden
          accept={accept}
          onChange={handleFileChange}
        />
      </Button>
      
      {selectedFile && (
        <Typography variant="body2" color="textSecondary">
          Selected: {selectedFile.name}
        </Typography>
      )}
    </Box>
  );
}
```

### Advanced File Upload with Progress
```jsx
import React, { useState } from 'react';
import {
  Box,
  Button,
  LinearProgress,
  Typography,
  Paper,
  Alert
} from '@mui/material';
import { CloudUpload, CheckCircle, Error } from '@mui/icons-material';

function AdvancedFileUpload({ onUploadComplete }) {
  const [file, setFile] = useState(null);
  const [uploading, setUploading] = useState(false);
  const [progress, setProgress] = useState(0);
  const [status, setStatus] = useState('idle'); // idle, uploading, success, error

  const handleFileSelect = (event) => {
    const selectedFile = event.target.files[0];
    if (selectedFile) {
      // Validate file type and size
      if (!selectedFile.type.startsWith('image/')) {
        setStatus('error');
        return;
      }
      
      if (selectedFile.size > 10 * 1024 * 1024) { // 10MB limit
        setStatus('error');
        return;
      }
      
      setFile(selectedFile);
      setStatus('idle');
    }
  };

  const handleUpload = async () => {
    if (!file) return;

    setUploading(true);
    setStatus('uploading');
    setProgress(0);

    try {
      const formData = new FormData();
      formData.append('image', file);

      // Simulate upload progress
      const xhr = new XMLHttpRequest();
      
      xhr.upload.addEventListener('progress', (event) => {
        if (event.lengthComputable) {
          const percentComplete = (event.loaded / event.total) * 100;
          setProgress(percentComplete);
        }
      });

      xhr.addEventListener('load', () => {
        if (xhr.status === 200) {
          setStatus('success');
          const response = JSON.parse(xhr.responseText);
          onUploadComplete(response);
        } else {
          setStatus('error');
        }
        setUploading(false);
      });

      xhr.addEventListener('error', () => {
        setStatus('error');
        setUploading(false);
      });

      xhr.open('POST', '/api/upload');
      xhr.send(formData);

    } catch (error) {
      console.error('Upload error:', error);
      setStatus('error');
      setUploading(false);
    }
  };

  return (
    <Paper elevation={3} sx={{ p: 3, maxWidth: 400 }}>
      <Typography variant="h6" gutterBottom>
        Upload Image
      </Typography>

      <Box sx={{ mb: 2 }}>
        <Button
          component="label"
          variant="outlined"
          startIcon={<CloudUpload />}
          fullWidth
          disabled={uploading}
        >
          Choose File
          <input
            type="file"
            hidden
            accept="image/*"
            onChange={handleFileSelect}
          />
        </Button>
      </Box>

      {file && (
        <Box sx={{ mb: 2 }}>
          <Typography variant="body2" noWrap>
            {file.name} ({(file.size / 1024 / 1024).toFixed(2)} MB)
          </Typography>
        </Box>
      )}

      {status === 'uploading' && (
        <Box sx={{ mb: 2 }}>
          <LinearProgress 
            variant="determinate" 
            value={progress} 
            sx={{ mb: 1 }}
          />
          <Typography variant="body2" color="textSecondary" align="center">
            Uploading... {Math.round(progress)}%
          </Typography>
        </Box>
      )}

      {status === 'success' && (
        <Alert severity="success" icon={<CheckCircle />} sx={{ mb: 2 }}>
          File uploaded successfully!
        </Alert>
      )}

      {status === 'error' && (
        <Alert severity="error" icon={<Error />} sx={{ mb: 2 }}>
          Upload failed. Please try again.
        </Alert>
      )}

      <Button
        variant="contained"
        onClick={handleUpload}
        disabled={!file || uploading}
        fullWidth
      >
        {uploading ? 'Uploading...' : 'Upload'}
      </Button>
    </Paper>
  );
}
```

### Drag and Drop File Upload
```jsx
import React, { useState, useCallback } from 'react';
import {
  Box,
  Typography,
  Paper,
  alpha
} from '@mui/material';
import { CloudUpload } from '@mui/icons-material';

function DragDropUpload({ onFileSelect }) {
  const [isDragOver, setIsDragOver] = useState(false);

  const handleDragOver = useCallback((event) => {
    event.preventDefault();
    setIsDragOver(true);
  }, []);

  const handleDragLeave = useCallback((event) => {
    event.preventDefault();
    setIsDragOver(false);
  }, []);

  const handleDrop = useCallback((event) => {
    event.preventDefault();
    setIsDragOver(false);
    
    const files = Array.from(event.dataTransfer.files);
    const imageFile = files.find(file => file.type.startsWith('image/'));
    
    if (imageFile) {
      onFileSelect(imageFile);
    }
  }, [onFileSelect]);

  const handleFileInput = (event) => {
    const file = event.target.files[0];
    if (file) {
      onFileSelect(file);
    }
  };

  return (
    <Paper
      elevation={3}
      sx={{
        p: 4,
        textAlign: 'center',
        cursor: 'pointer',
        border: '2px dashed',
        borderColor: isDragOver ? 'primary.main' : 'grey.300',
        bgcolor: isDragOver ? alpha('#1976d2', 0.04) : 'background.paper',
        transition: 'all 0.2s ease-in-out',
        '&:hover': {
          borderColor: 'primary.main',
          bgcolor: alpha('#1976d2', 0.02),
        }
      }}
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
      component="label"
    >
      <CloudUpload sx={{ fontSize: 48, color: 'grey.400', mb: 2 }} />
      
      <Typography variant="h6" gutterBottom>
        Drop your image here
      </Typography>
      
      <Typography variant="body2" color="textSecondary" gutterBottom>
        or click to browse files
      </Typography>
      
      <Typography variant="caption" color="textSecondary">
        Supports: JPEG, PNG, GIF (max 10MB)
      </Typography>
      
      <input
        type="file"
        hidden
        accept="image/*"
        onChange={handleFileInput}
      />
    </Paper>
  );
}
```

## 🎛️ Form Controls and Input Components

### Enhanced Text Fields
```jsx
import React, { useState } from 'react';
import {
  TextField,
  FormControl,
  FormLabel,
  FormHelperText,
  InputAdornment,
  IconButton
} from '@mui/material';
import { Visibility, VisibilityOff, Search } from '@mui/icons-material';

function EnhancedTextFields() {
  const [showPassword, setShowPassword] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2, maxWidth: 400 }}>
      {/* Basic text field with validation */}
      <TextField
        label="Image Name"
        variant="outlined"
        required
        helperText="Enter a name for your enhanced image"
        error={false}
        fullWidth
      />

      {/* Password field with toggle visibility */}
      <TextField
        label="Password"
        type={showPassword ? 'text' : 'password'}
        variant="outlined"
        InputProps={{
          endAdornment: (
            <InputAdornment position="end">
              <IconButton
                onClick={() => setShowPassword(!showPassword)}
                edge="end"
              >
                {showPassword ? <VisibilityOff /> : <Visibility />}
              </IconButton>
            </InputAdornment>
          ),
        }}
        fullWidth
      />

      {/* Search field with icon */}
      <TextField
        label="Search Images"
        variant="outlined"
        value={searchQuery}
        onChange={(e) => setSearchQuery(e.target.value)}
        InputProps={{
          startAdornment: (
            <InputAdornment position="start">
              <Search />
            </InputAdornment>
          ),
        }}
        fullWidth
      />

      {/* Multiline text area */}
      <TextField
        label="Description"
        multiline
        rows={4}
        variant="outlined"
        placeholder="Describe your image enhancement requirements..."
        fullWidth
      />
    </Box>
  );
}
```

### Form with Validation
```jsx
import React, { useState } from 'react';
import {
  Box,
  Button,
  FormControl,
  FormLabel,
  FormControlLabel,
  RadioGroup,
  Radio,
  Select,
  MenuItem,
  InputLabel,
  Chip,
  Alert
} from '@mui/material';
import { useFormik } from 'formik';
import * as yup from 'yup';

const validationSchema = yup.object({
  enhancementType: yup.string().required('Enhancement type is required'),
  quality: yup.string().required('Quality setting is required'),
  format: yup.string().required('Output format is required'),
  tags: yup.array().min(1, 'At least one tag is required'),
});

function EnhancementForm({ onSubmit }) {
  const [availableTags] = useState(['landscape', 'portrait', 'nature', 'urban', 'abstract']);

  const formik = useFormik({
    initialValues: {
      enhancementType: '',
      quality: '',
      format: 'jpeg',
      tags: [],
      preserveMetadata: true,
    },
    validationSchema,
    onSubmit: (values) => {
      onSubmit(values);
    },
  });

  const handleTagChange = (event) => {
    const value = event.target.value;
    formik.setFieldValue('tags', typeof value === 'string' ? value.split(',') : value);
  };

  return (
    <Box component="form" onSubmit={formik.handleSubmit} sx={{ maxWidth: 400 }}>
      {/* Enhancement Type Radio Group */}
      <FormControl component="fieldset" margin="normal" fullWidth>
        <FormLabel component="legend">Enhancement Type</FormLabel>
        <RadioGroup
          name="enhancementType"
          value={formik.values.enhancementType}
          onChange={formik.handleChange}
        >
          <FormControlLabel value="general" control={<Radio />} label="General Enhancement" />
          <FormControlLabel value="face" control={<Radio />} label="Face Enhancement" />
          <FormControlLabel value="artistic" control={<Radio />} label="Artistic Style" />
        </RadioGroup>
        {formik.touched.enhancementType && formik.errors.enhancementType && (
          <Alert severity="error" sx={{ mt: 1 }}>
            {formik.errors.enhancementType}
          </Alert>
        )}
      </FormControl>

      {/* Quality Select */}
      <FormControl fullWidth margin="normal">
        <InputLabel>Quality</InputLabel>
        <Select
          name="quality"
          value={formik.values.quality}
          onChange={formik.handleChange}
          label="Quality"
        >
          <MenuItem value="low">Low (Fast)</MenuItem>
          <MenuItem value="medium">Medium (Balanced)</MenuItem>
          <MenuItem value="high">High (Best Quality)</MenuItem>
        </Select>
        {formik.touched.quality && formik.errors.quality && (
          <Alert severity="error" sx={{ mt: 1 }}>
            {formik.errors.quality}
          </Alert>
        )}
      </FormControl>

      {/* Output Format Select */}
      <FormControl fullWidth margin="normal">
        <InputLabel>Output Format</InputLabel>
        <Select
          name="format"
          value={formik.values.format}
          onChange={formik.handleChange}
          label="Output Format"
        >
          <MenuItem value="jpeg">JPEG</MenuItem>
          <MenuItem value="png">PNG</MenuItem>
          <MenuItem value="webp">WebP</MenuItem>
        </Select>
      </FormControl>

      {/* Tags Multi-Select */}
      <FormControl fullWidth margin="normal">
        <InputLabel>Tags</InputLabel>
        <Select
          multiple
          name="tags"
          value={formik.values.tags}
          onChange={handleTagChange}
          label="Tags"
          renderValue={(selected) => (
            <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 0.5 }}>
              {selected.map((value) => (
                <Chip key={value} label={value} size="small" />
              ))}
            </Box>
          )}
        >
          {availableTags.map((tag) => (
            <MenuItem key={tag} value={tag}>
              {tag}
            </MenuItem>
          ))}
        </Select>
        {formik.touched.tags && formik.errors.tags && (
          <Alert severity="error" sx={{ mt: 1 }}>
            {formik.errors.tags}
          </Alert>
        )}
      </FormControl>

      {/* Submit Button */}
      <Button
        type="submit"
        variant="contained"
        fullWidth
        sx={{ mt: 3 }}
        disabled={formik.isSubmitting}
      >
        {formik.isSubmitting ? 'Processing...' : 'Enhance Image'}
      </Button>
    </Box>
  );
}
```

## 📐 Layout Components

### Responsive Grid Layout
```jsx
import React from 'react';
import {
  Container,
  Grid,
  Paper,
  Box,
  Typography,
  useTheme,
  useMediaQuery
} from '@mui/material';

function ResponsiveLayout({ children }) {
  const theme = useTheme();
  const isMobile = useMediaQuery(theme.breakpoints.down('md'));

  return (
    <Container maxWidth="xl">
      <Grid container spacing={3}>
        {/* Sidebar */}
        <Grid item xs={12} md={3}>
          <Paper elevation={2} sx={{ p: 2, height: 'fit-content' }}>
            <Typography variant="h6" gutterBottom>
              Tools
            </Typography>
            {/* Tool components */}
          </Paper>
        </Grid>

        {/* Main Content */}
        <Grid item xs={12} md={6}>
          <Paper elevation={2} sx={{ p: 2, minHeight: '60vh' }}>
            <Typography variant="h6" gutterBottom>
              Image Editor
            </Typography>
            {children}
          </Paper>
        </Grid>

        {/* Properties Panel */}
        <Grid item xs={12} md={3}>
          <Paper elevation={2} sx={{ p: 2, height: 'fit-content' }}>
            <Typography variant="h6" gutterBottom>
              Properties
            </Typography>
            {/* Property controls */}
          </Paper>
        </Grid>
      </Grid>
    </Container>
  );
}
```

### App Layout with Navigation
```jsx
import React, { useState } from 'react';
import {
  AppBar,
  Box,
  Drawer,
  IconButton,
  List,
  ListItem,
  ListItemButton,
  ListItemIcon,
  ListItemText,
  Toolbar,
  Typography,
  useTheme,
  useMediaQuery
} from '@mui/material';
import {
  Menu as MenuIcon,
  Image,
  Settings,
  History,
  Info
} from '@mui/icons-material';

const drawerWidth = 240;

function AppLayout({ children }) {
  const theme = useTheme();
  const isMobile = useMediaQuery(theme.breakpoints.down('md'));
  const [mobileOpen, setMobileOpen] = useState(false);

  const handleDrawerToggle = () => {
    setMobileOpen(!mobileOpen);
  };

  const drawer = (
    <Box>
      <Toolbar>
        <Typography variant="h6" noWrap component="div">
          Zoom & Enhance
        </Typography>
      </Toolbar>
      <List>
        {[
          { text: 'Image Editor', icon: <Image />, path: '/' },
          { text: 'History', icon: <History />, path: '/history' },
          { text: 'Settings', icon: <Settings />, path: '/settings' },
          { text: 'About', icon: <Info />, path: '/about' },
        ].map((item) => (
          <ListItem key={item.text} disablePadding>
            <ListItemButton>
              <ListItemIcon>{item.icon}</ListItemIcon>
              <ListItemText primary={item.text} />
            </ListItemButton>
          </ListItem>
        ))}
      </List>
    </Box>
  );

  return (
    <Box sx={{ display: 'flex' }}>
      <AppBar
        position="fixed"
        sx={{
          width: { md: `calc(100% - ${drawerWidth}px)` },
          ml: { md: `${drawerWidth}px` },
        }}
      >
        <Toolbar>
          <IconButton
            color="inherit"
            aria-label="open drawer"
            edge="start"
            onClick={handleDrawerToggle}
            sx={{ mr: 2, display: { md: 'none' } }}
          >
            <MenuIcon />
          </IconButton>
          <Typography variant="h6" noWrap component="div">
            Image Enhancement Studio
          </Typography>
        </Toolbar>
      </AppBar>

      <Box
        component="nav"
        sx={{ width: { md: drawerWidth }, flexShrink: { md: 0 } }}
      >
        <Drawer
          variant={isMobile ? "temporary" : "permanent"}
          open={isMobile ? mobileOpen : true}
          onClose={handleDrawerToggle}
          ModalProps={{
            keepMounted: true, // Better open performance on mobile.
          }}
          sx={{
            '& .MuiDrawer-paper': {
              boxSizing: 'border-box',
              width: drawerWidth,
            },
          }}
        >
          {drawer}
        </Drawer>
      </Box>

      <Box
        component="main"
        sx={{
          flexGrow: 1,
          p: 3,
          width: { md: `calc(100% - ${drawerWidth}px)` },
        }}
      >
        <Toolbar />
        {children}
      </Box>
    </Box>
  );
}
```

## 🔄 Progress and Feedback Components

### Processing Progress Dialog
```jsx
import React from 'react';
import {
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  Button,
  LinearProgress,
  Typography,
  Box,
  CircularProgress,
  Alert
} from '@mui/material';

function ProcessingDialog({
  open,
  onClose,
  progress = 0,
  status = 'processing', // processing, success, error
  message = 'Processing your image...'
}) {
  const getStatusColor = () => {
    switch (status) {
      case 'success': return 'success';
      case 'error': return 'error';
      default: return 'primary';
    }
  };

  const getStatusIcon = () => {
    switch (status) {
      case 'processing':
        return <CircularProgress size={24} />;
      case 'success':
        return '✓';
      case 'error':
        return '✗';
      default:
        return null;
    }
  };

  return (
    <Dialog open={open} onClose={status !== 'processing' ? onClose : null} maxWidth="sm" fullWidth>
      <DialogTitle>
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
          {getStatusIcon()}
          Image Enhancement
        </Box>
      </DialogTitle>
      
      <DialogContent>
        <Typography variant="body1" gutterBottom>
          {message}
        </Typography>
        
        {status === 'processing' && (
          <Box sx={{ mt: 2 }}>
            <LinearProgress 
              variant="determinate" 
              value={progress} 
              color={getStatusColor()}
            />
            <Typography variant="body2" color="textSecondary" sx={{ mt: 1 }}>
              {Math.round(progress)}% complete
            </Typography>
          </Box>
        )}
        
        {status === 'success' && (
          <Alert severity="success" sx={{ mt: 2 }}>
            Your image has been enhanced successfully!
          </Alert>
        )}
        
        {status === 'error' && (
          <Alert severity="error" sx={{ mt: 2 }}>
            Enhancement failed. Please try again.
          </Alert>
        )}
      </DialogContent>
      
      <DialogActions>
        {status !== 'processing' && (
          <Button onClick={onClose} variant="contained">
            Close
          </Button>
        )}
      </DialogActions>
    </Dialog>
  );
}
```

### Snackbar Notifications
```jsx
import React, { useState } from 'react';
import {
  Snackbar,
  Alert,
  AlertTitle,
  IconButton
} from '@mui/material';
import { Close } from '@mui/icons-material';

function useNotification() {
  const [notification, setNotification] = useState({
    open: false,
    message: '',
    severity: 'info',
    title: ''
  });

  const showNotification = (message, severity = 'info', title = '') => {
    setNotification({
      open: true,
      message,
      severity,
      title
    });
  };

  const hideNotification = (event, reason) => {
    if (reason === 'clickaway') {
      return;
    }
    setNotification(prev => ({ ...prev, open: false }));
  };

  const NotificationComponent = () => (
    <Snackbar
      open={notification.open}
      autoHideDuration={6000}
      onClose={hideNotification}
      anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}
    >
      <Alert
        onClose={hideNotification}
        severity={notification.severity}
        variant="filled"
        action={
          <IconButton
            size="small"
            aria-label="close"
            color="inherit"
            onClick={hideNotification}
          >
            <Close fontSize="small" />
          </IconButton>
        }
      >
        {notification.title && <AlertTitle>{notification.title}</AlertTitle>}
        {notification.message}
      </Alert>
    </Snackbar>
  );

  return {
    showNotification,
    hideNotification,
    NotificationComponent
  };
}

// Usage example
function MyComponent() {
  const { showNotification, NotificationComponent } = useNotification();

  const handleSuccess = () => {
    showNotification('Image uploaded successfully!', 'success', 'Upload Complete');
  };

  const handleError = () => {
    showNotification('Failed to upload image. Please try again.', 'error', 'Upload Failed');
  };

  return (
    <Box>
      <Button onClick={handleSuccess}>Show Success</Button>
      <Button onClick={handleError}>Show Error</Button>
      <NotificationComponent />
    </Box>
  );
}
```

## 🎨 Theming and Customization

### Custom Theme
```jsx
import { createTheme, alpha } from '@mui/material/styles';

const customTheme = createTheme({
  palette: {
    primary: {
      main: '#2563eb', // Blue
      light: '#3b82f6',
      dark: '#1d4ed8',
    },
    secondary: {
      main: '#10b981', // Green
      light: '#34d399',
      dark: '#059669',
    },
    background: {
      default: '#f8fafc',
      paper: '#ffffff',
    },
    text: {
      primary: '#1e293b',
      secondary: '#64748b',
    },
  },
  typography: {
    fontFamily: '"Inter", "Roboto", "Helvetica", "Arial", sans-serif',
    h1: {
      fontSize: '2.5rem',
      fontWeight: 700,
    },
    h2: {
      fontSize: '2rem',
      fontWeight: 600,
    },
    button: {
      textTransform: 'none',
      fontWeight: 500,
    },
  },
  shape: {
    borderRadius: 8,
  },
  components: {
    MuiButton: {
      styleOverrides: {
        root: {
          borderRadius: 8,
          padding: '8px 16px',
        },
        contained: {
          boxShadow: 'none',
          '&:hover': {
            boxShadow: '0 4px 8px rgba(0, 0, 0, 0.12)',
          },
        },
      },
    },
    MuiPaper: {
      styleOverrides: {
        root: {
          boxShadow: '0 1px 3px rgba(0, 0, 0, 0.1)',
        },
      },
    },
    MuiTextField: {
      styleOverrides: {
        root: {
          '& .MuiOutlinedInput-root': {
            borderRadius: 8,
          },
        },
      },
    },
  },
});
```

### Dark Mode Toggle
```jsx
import React, { useState, createContext, useContext } from 'react';
import {
  ThemeProvider,
  createTheme,
  CssBaseline,
  IconButton,
  Tooltip
} from '@mui/material';
import { Brightness4, Brightness7 } from '@mui/icons-material';

const ColorModeContext = createContext({ toggleColorMode: () => {} });

function ColorModeProvider({ children }) {
  const [mode, setMode] = useState('light');
  
  const colorMode = React.useMemo(
    () => ({
      toggleColorMode: () => {
        setMode((prevMode) => (prevMode === 'light' ? 'dark' : 'light'));
      },
    }),
    [],
  );

  const theme = React.useMemo(
    () =>
      createTheme({
        palette: {
          mode,
          ...(mode === 'light'
            ? {
                primary: { main: '#1976d2' },
                background: { default: '#f5f5f5', paper: '#ffffff' },
              }
            : {
                primary: { main: '#90caf9' },
                background: { default: '#121212', paper: '#1e1e1e' },
              }),
        },
      }),
    [mode],
  );

  return (
    <ColorModeContext.Provider value={colorMode}>
      <ThemeProvider theme={theme}>
        <CssBaseline />
        {children}
      </ThemeProvider>
    </ColorModeContext.Provider>
  );
}

function DarkModeToggle() {
  const theme = useTheme();
  const colorMode = useContext(ColorModeContext);
  
  return (
    <Tooltip title="Toggle light/dark mode">
      <IconButton onClick={colorMode.toggleColorMode} color="inherit">
        {theme.palette.mode === 'dark' ? <Brightness7 /> : <Brightness4 />}
      </IconButton>
    </Tooltip>
  );
}
```

## 📱 Responsive Design Patterns

### Responsive Image Gallery
```jsx
import React from 'react';
import {
  Grid,
  Card,
  CardMedia,
  CardActions,
  CardContent,
  Typography,
  Button,
  useTheme,
  useMediaQuery
} from '@mui/material';

function ResponsiveImageGallery({ images }) {
  const theme = useTheme();
  const isMobile = useMediaQuery(theme.breakpoints.down('sm'));
  const isTablet = useMediaQuery(theme.breakpoints.down('md'));

  const getGridCols = () => {
    if (isMobile) return 12; // 1 column on mobile
    if (isTablet) return 6;  // 2 columns on tablet
    return 4; // 3 columns on desktop
  };

  return (
    <Grid container spacing={2}>
      {images.map((image, index) => (
        <Grid item xs={getGridCols()} key={index}>
          <Card
            sx={{
              height: '100%',
              display: 'flex',
              flexDirection: 'column',
            }}
          >
            <CardMedia
              component="img"
              height={isMobile ? 200 : 240}
              image={image.url}
              alt={image.title}
              sx={{ objectFit: 'cover' }}
            />
            <CardContent sx={{ flexGrow: 1 }}>
              <Typography gutterBottom variant="h6" component="div">
                {image.title}
              </Typography>
              <Typography variant="body2" color="text.secondary">
                {image.description}
              </Typography>
            </CardContent>
            <CardActions>
              <Button size="small">Enhance</Button>
              <Button size="small">Download</Button>
            </CardActions>
          </Card>
        </Grid>
      ))}
    </Grid>
  );
}
```

## 🔧 Advanced Patterns

### Custom Hook for File Upload
```jsx
import { useState, useCallback } from 'react';

function useFileUpload(options = {}) {
  const {
    maxSize = 10 * 1024 * 1024, // 10MB
    acceptedTypes = ['image/jpeg', 'image/png', 'image/gif'],
    onSuccess,
    onError
  } = options;

  const [uploading, setUploading] = useState(false);
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState(null);

  const validateFile = useCallback((file) => {
    if (file.size > maxSize) {
      throw new Error(`File size exceeds ${maxSize / 1024 / 1024}MB limit`);
    }
    
    if (!acceptedTypes.includes(file.type)) {
      throw new Error(`File type ${file.type} not supported`);
    }
    
    return true;
  }, [maxSize, acceptedTypes]);

  const uploadFile = useCallback(async (file, endpoint = '/api/upload') => {
    try {
      setError(null);
      setUploading(true);
      setProgress(0);

      // Validate file
      validateFile(file);

      const formData = new FormData();
      formData.append('file', file);

      const xhr = new XMLHttpRequest();

      // Upload progress
      xhr.upload.addEventListener('progress', (event) => {
        if (event.lengthComputable) {
          const percent = (event.loaded / event.total) * 100;
          setProgress(percent);
        }
      });

      // Success
      xhr.addEventListener('load', () => {
        if (xhr.status >= 200 && xhr.status < 300) {
          const response = JSON.parse(xhr.responseText);
          setUploading(false);
          onSuccess?.(response);
        } else {
          throw new Error(`Upload failed with status ${xhr.status}`);
        }
      });

      // Error
      xhr.addEventListener('error', () => {
        throw new Error('Upload failed');
      });

      xhr.open('POST', endpoint);
      xhr.send(formData);

    } catch (err) {
      setError(err.message);
      setUploading(false);
      onError?.(err);
    }
  }, [validateFile, onSuccess, onError]);

  return {
    uploadFile,
    uploading,
    progress,
    error,
    reset: () => {
      setUploading(false);
      setProgress(0);
      setError(null);
    }
  };
}
```

### Reusable Image Preview Component
```jsx
import React, { useState } from 'react';
import {
  Box,
  Card,
  CardMedia,
  CardActions,
  Button,
  Dialog,
  DialogContent,
  IconButton,
  Zoom
} from '@mui/material';
import { Close, ZoomIn } from '@mui/icons-material';

function ImagePreview({ 
  src, 
  alt, 
  width = 300, 
  height = 200,
  onEnhance,
  onDelete 
}) {
  const [fullscreenOpen, setFullscreenOpen] = useState(false);

  return (
    <>
      <Card sx={{ maxWidth: width }}>
        <Box sx={{ position: 'relative' }}>
          <CardMedia
            component="img"
            height={height}
            image={src}
            alt={alt}
            sx={{ cursor: 'zoom-in' }}
            onClick={() => setFullscreenOpen(true)}
          />
          <IconButton
            sx={{
              position: 'absolute',
              top: 8,
              right: 8,
              bgcolor: 'rgba(0, 0, 0, 0.5)',
              color: 'white',
              '&:hover': { bgcolor: 'rgba(0, 0, 0, 0.7)' }
            }}
            size="small"
            onClick={() => setFullscreenOpen(true)}
          >
            <ZoomIn />
          </IconButton>
        </Box>
        
        <CardActions>
          <Button size="small" onClick={onEnhance}>
            Enhance
          </Button>
          <Button size="small" color="error" onClick={onDelete}>
            Delete
          </Button>
        </CardActions>
      </Card>

      {/* Fullscreen Dialog */}
      <Dialog
        open={fullscreenOpen}
        onClose={() => setFullscreenOpen(false)}
        maxWidth="lg"
        fullWidth
      >
        <DialogContent sx={{ p: 0, position: 'relative' }}>
          <IconButton
            sx={{
              position: 'absolute',
              top: 8,
              right: 8,
              zIndex: 1,
              bgcolor: 'rgba(0, 0, 0, 0.5)',
              color: 'white'
            }}
            onClick={() => setFullscreenOpen(false)}
          >
            <Close />
          </IconButton>
          <img
            src={src}
            alt={alt}
            style={{
              width: '100%',
              height: 'auto',
              display: 'block'
            }}
          />
        </DialogContent>
      </Dialog>
    </>
  );
}
```

## 📚 Integration with Project

### Complete Upload Component for Zoom & Enhance
```jsx
import React, { useState } from 'react';
import {
  Box,
  Typography,
  Button,
  Alert,
  LinearProgress,
  Paper
} from '@mui/material';
import { CloudUpload, CheckCircle } from '@mui/icons-material';

function ZoomEnhanceUploader({ onImageLoaded }) {
  const [file, setFile] = useState(null);
  const [uploading, setUploading] = useState(false);
  const [progress, setProgress] = useState(0);
  const [success, setSuccess] = useState(false);

  const { uploadFile, error, reset } = useFileUpload({
    onSuccess: (response) => {
      setSuccess(true);
      onImageLoaded(response.imageUrl, file);
    },
    onError: (error) => {
      console.error('Upload failed:', error);
    }
  });

  const handleFileSelect = (event) => {
    const selectedFile = event.target.files[0];
    if (selectedFile) {
      setFile(selectedFile);
      setSuccess(false);
      reset();
    }
  };

  const handleUpload = async () => {
    if (file) {
      setUploading(true);
      await uploadFile(file);
      setUploading(false);
    }
  };

  return (
    <Paper elevation={3} sx={{ p: 4, textAlign: 'center', maxWidth: 500, mx: 'auto' }}>
      <Typography variant="h5" gutterBottom>
        Upload Image for Enhancement
      </Typography>

      <Box sx={{ mb: 3 }}>
        <Button
          component="label"
          variant="outlined"
          startIcon={<CloudUpload />}
          size="large"
          disabled={uploading}
        >
          Choose Image
          <input
            type="file"
            hidden
            accept="image/*"
            onChange={handleFileSelect}
          />
        </Button>
      </Box>

      {file && (
        <Box sx={{ mb: 2 }}>
          <Typography variant="body2">
            Selected: {file.name}
          </Typography>
          <Typography variant="caption" color="textSecondary">
            Size: {(file.size / 1024 / 1024).toFixed(2)} MB
          </Typography>
        </Box>
      )}

      {uploading && (
        <Box sx={{ mb: 2 }}>
          <LinearProgress variant="determinate" value={progress} />
          <Typography variant="body2" sx={{ mt: 1 }}>
            Uploading... {Math.round(progress)}%
          </Typography>
        </Box>
      )}

      {error && (
        <Alert severity="error" sx={{ mb: 2 }}>
          {error}
        </Alert>
      )}

      {success && (
        <Alert severity="success" icon={<CheckCircle />} sx={{ mb: 2 }}>
          Image uploaded successfully! You can now zoom and select regions for enhancement.
        </Alert>
      )}

      <Button
        variant="contained"
        onClick={handleUpload}
        disabled={!file || uploading || success}
        size="large"
        fullWidth
      >
        {uploading ? 'Uploading...' : 'Upload & Start Editing'}
      </Button>
    </Paper>
  );
}
```

## 📚 Additional Resources

- **Official Documentation**: [mui.com](https://mui.com/)
- **Component Demos**: Interactive examples and API documentation
- **Material Design Guidelines**: Google's Material Design specifications
- **Community Themes**: Pre-built themes and customizations
- **Migration Guides**: Upgrading from older versions

This comprehensive Material-UI documentation provides all the UI components and patterns needed for the "zoom and enhance" application frontend. 