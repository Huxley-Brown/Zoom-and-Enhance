import React from 'react';
import { Container, Typography, Box, Paper } from '@mui/material';

const HistoryPage: React.FC = () => {
  return (
    <Container maxWidth="lg" sx={{ mt: 4, mb: 4 }}>
      <Box sx={{ textAlign: 'center', mb: 4 }}>
        <Typography variant="h4" component="h1" gutterBottom>
          Enhancement History
        </Typography>
        <Typography variant="body1" color="text.secondary" paragraph>
          View and manage your previously enhanced images.
        </Typography>
      </Box>
      
      <Paper sx={{ p: 4, textAlign: 'center' }}>
        <Typography variant="h6" color="text.secondary">
          No enhancement history yet
        </Typography>
        <Typography variant="body2" color="text.secondary">
          Start by uploading and enhancing some images!
        </Typography>
      </Paper>
    </Container>
  );
};

export default HistoryPage; 