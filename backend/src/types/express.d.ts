declare global {
  namespace Express {
    interface Request {
      session?: {
        id: string;
      };
    }
  }
}

export {}; 