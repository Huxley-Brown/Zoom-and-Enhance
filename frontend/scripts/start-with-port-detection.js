#!/usr/bin/env node

const { spawn } = require('child_process');
const net = require('net');

// Function to check if a port is available
const isPortAvailable = (port) => {
  return new Promise((resolve) => {
    const server = net.createServer();
    
    server.listen(port, () => {
      server.once('close', () => resolve(true));
      server.close();
    });
    
    server.on('error', () => resolve(false));
  });
};

// Function to find an available port starting from a given port
const findAvailablePort = async (startPort = 3000) => {
  let port = startPort;
  let attempts = 0;
  const maxAttempts = 10;
  const backendPort = 3001; // Skip backend port

  while (attempts < maxAttempts) {
    // Skip the backend port
    if (port === backendPort) {
      console.log(`Port ${port} is reserved for backend, trying ${port + 1}...`);
      port++;
      continue;
    }
    
    if (await isPortAvailable(port)) {
      return port;
    }
    console.log(`Port ${port} is busy, trying ${port + 1}...`);
    port++;
    attempts++;
  }

  throw new Error(`No available port found after ${maxAttempts} attempts`);
};

// Main function to start the React app with automatic port detection
const startReactApp = async () => {
  try {
    const preferredPort = process.env.PORT ? parseInt(process.env.PORT) : 3000;
    const availablePort = await findAvailablePort(preferredPort);
    
    if (availablePort !== preferredPort) {
      console.log(`\n🔄 Port ${preferredPort} is busy. Starting on port ${availablePort} instead.\n`);
    } else {
      console.log(`\n🚀 Starting React app on port ${availablePort}\n`);
    }

    // Set the PORT environment variable for react-scripts
    process.env.PORT = availablePort.toString();

    // Start the React development server
    const reactProcess = spawn('npm', ['run', 'start'], {
      stdio: 'inherit',
      env: { ...process.env, PORT: availablePort.toString() },
      shell: true
    });

    // Handle process termination
    process.on('SIGINT', () => {
      console.log('\n👋 Shutting down React development server...');
      reactProcess.kill('SIGINT');
      process.exit(0);
    });

    reactProcess.on('close', (code) => {
      process.exit(code);
    });

  } catch (error) {
    console.error('❌ Error starting React app:', error.message);
    process.exit(1);
  }
};

startReactApp(); 