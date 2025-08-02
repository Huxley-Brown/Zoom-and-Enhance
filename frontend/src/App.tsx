
import { ThemeProvider } from '@mui/material/styles';
import CssBaseline from '@mui/material/CssBaseline';
import Box from '@mui/material/Box';
import Typography from '@mui/material/Typography';
import Container from '@mui/material/Container';
import { muiTheme } from './theme/muiTheme';
import './App.css';

function App() {
  return (
    <ThemeProvider theme={muiTheme}>
      <CssBaseline />
      <Box className="App min-h-screen bg-gradient-to-br from-primary-50 to-secondary-50">
        <Container maxWidth="xl" className="py-8">
          <Box className="text-center mb-12">
            <Typography 
              variant="h1" 
              className="mb-4 bg-gradient-to-r from-primary-600 to-secondary-600 bg-clip-text text-transparent"
            >
              Zoom & Enhance
            </Typography>
            <Typography 
              variant="h5" 
              className="text-gray-600 mb-2"
            >
              AI-Powered Image Enhancement with Smart Face Detection
            </Typography>
            <Typography 
              variant="body1" 
              className="text-gray-500 max-w-2xl mx-auto"
            >
              Upload an image to get started with intelligent enhancement using Real-ESRGAN and CodeFormer
            </Typography>
          </Box>
          
          <Box className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {/* Upload Area */}
            <Box className="lg:col-span-1">
              <Box className="bg-white rounded-xl shadow-soft p-6 h-full">
                <Typography variant="h6" className="mb-4 text-gray-700">
                  📤 Upload Image
                </Typography>
                <Box className="border-2 border-dashed border-gray-300 rounded-lg p-8 text-center hover:border-primary-400 transition-colors">
                  <Typography variant="body2" className="text-gray-500">
                    Drag & drop or click to upload
                  </Typography>
                </Box>
              </Box>
            </Box>
            
            {/* Viewer Area */}
            <Box className="lg:col-span-2">
              <Box className="bg-white rounded-xl shadow-soft p-6 h-full min-h-[400px]">
                <Typography variant="h6" className="mb-4 text-gray-700">
                  🔍 Image Viewer & Enhancement
                </Typography>
                <Box className="bg-gray-50 rounded-lg h-80 flex items-center justify-center">
                  <Typography variant="body2" className="text-gray-400">
                    Upload an image to start enhancing
                  </Typography>
                </Box>
              </Box>
            </Box>
          </Box>
          
          {/* Results Section */}
          <Box className="mt-6">
            <Box className="bg-white rounded-xl shadow-soft p-6">
              <Typography variant="h6" className="mb-4 text-gray-700">
                ✨ Enhancement Results
              </Typography>
              <Box className="bg-gray-50 rounded-lg h-40 flex items-center justify-center">
                <Typography variant="body2" className="text-gray-400">
                  Enhanced images will appear here
                </Typography>
              </Box>
            </Box>
          </Box>
        </Container>
      </Box>
    </ThemeProvider>
  );
}

export default App; 