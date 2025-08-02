import React from 'react';
import { Container, Typography, Box, Paper } from '@mui/material';

const SettingsPage: React.FC = () => {
  return (
    <Container maxWidth="lg" sx={{ mt: 4, mb: 4 }}>
      <Box sx={{ textAlign: 'center', mb: 4 }}>
        <Typography variant="h4" component="h1" gutterBottom>
          Settings
        </Typography>
        <Typography variant="body1" color="text.secondary" paragraph>
          Configure your enhancement preferences and account settings.
        </Typography>
      </Box>
      
      <Paper sx={{ p: 4, textAlign: 'center' }}>
        <Typography variant="h6" color="text.secondary">
          Settings panel coming soon
        </Typography>
        <Typography variant="body2" color="text.secondary">
          Enhancement quality, AI model preferences, and more.
        </Typography>
      </Paper>
    </Container>
  );
};

export default SettingsPage; 