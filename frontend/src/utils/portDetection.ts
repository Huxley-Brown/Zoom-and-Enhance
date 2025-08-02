// Utility to find an available port for development
const isPortAvailable = async (port: number): Promise<boolean> => {
  try {
    const response = await fetch(`http://localhost:${port}`, {
      method: 'HEAD',
      mode: 'no-cors',
    });
    return false; // Port is busy if we get a response
  } catch {
    return true; // Port is available if fetch fails
  }
};

export const findAvailablePort = async (startPort: number = 3000): Promise<number> => {
  let port = startPort;
  let attempts = 0;
  const maxAttempts = 10;

  while (attempts < maxAttempts) {
    if (await isPortAvailable(port)) {
      return port;
    }
    port++;
    attempts++;
  }

  // If no port found, return the last attempted port
  console.warn(`No available port found after ${maxAttempts} attempts. Using port ${port}`);
  return port;
};

export const detectPortConflict = (): boolean => {
  // Check if we're running on a different port than expected
  const currentPort = window.location.port;
  const expectedPort = process.env.PORT || '3000';
  
  return currentPort !== expectedPort;
}; 