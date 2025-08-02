// Port detection utility
const isPortAvailable = async (port: number): Promise<boolean> => {
  try {
    await fetch(`http://localhost:${port}`, {
      method: 'HEAD',
      mode: 'no-cors',
    });
    return true;
  } catch {
    return false;
  }
};

export const detectAvailablePorts = async (ports: number[]): Promise<number[]> => {
  const results = await Promise.all(
    ports.map(async (port) => ({
      port,
      available: await isPortAvailable(port),
    }))
  );
  
  return results
    .filter(result => result.available)
    .map(result => result.port);
};

export default {
  isPortAvailable,
  detectAvailablePorts,
}; 